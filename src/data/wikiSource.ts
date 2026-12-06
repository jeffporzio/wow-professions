// Turns a warcraft.wiki.gg recipe-item page into a short "how to get it" line.
// Pages are often about the Retail item with a Classic variant; only text that is
// about Classic/Forever may be used for those, never the Retail paragraphs.

export type SourceKind = 'trainer' | 'vendor' | 'drop' | 'quest' | 'unknown';

export interface RecipeSource {
  kind: SourceKind;
  /** Plain-text description from the wiki; empty when nothing reliable was found. */
  text: string;
  url: string;
  /** The text explicitly mentions Forever. */
  forever: boolean;
}

export const WIKI_BASE = 'https://warcraft.wiki.gg/wiki/';

export function wikiUrl(title: string): string {
  return WIKI_BASE + encodeURIComponent(title.replace(/ /g, '_')).replace(/%3A/g, ':');
}

interface DataBlock {
  variant: string;
  itemId: number | null;
}

/** A {{#data:…}} block; it may close on its own line or at the end of the last field. */
const DATA_BLOCK = /\{\{#data:([^\n|]*)\n([\s\S]*?)\}\}[ \t]*(?=\n|$|\{\{)/gi;

function dataBlocks(wikitext: string): DataBlock[] {
  return [...wikitext.matchAll(DATA_BLOCK)].map((m) => {
    const id = /\|itemid=(\d+)/.exec(m[2]);
    return { variant: m[1].trim(), itemId: id ? Number(id[1]) : null };
  });
}

function formatCost(params: string[]): string {
  const [g, s, c] = params.map((p) => Number(p.trim() || 0));
  const parts = [g ? `${g}g` : '', s ? `${s}s` : '', c ? `${c}c` : ''].filter(Boolean);
  return parts.join(' ') || '0c';
}

/** Expand the handful of templates recipe pages use, then strip the rest. */
export function cleanWikitext(text: string): string {
  let t = text;
  for (let i = 0; i < 3; i++) {
    t = t.replace(/\{\{([^{}]*)\}\}/g, (_m, inner: string) => {
      const [name, ...params] = inner.split('|');
      const n = name.trim().toLowerCase();
      if (n === 'cost') return formatCost(params);
      if (n === 'npc') return (params[1] ?? '').trim();
      if (n === 'c' || n === 'rep' || n === 'expac' || n === 'faction' || n === 'zone') return (params[0] ?? '').trim();
      return '';
    });
  }
  return t
    .replace(/:[ \t]*\n\s*\*\s*/g, ': ')
    .replace(/\n\s*\*\s*/g, '; ')
    .replace(/\[\[:?(?:[^\]|]*\|)?([^\]]*)\]\]/g, '$1')
    .replace(/'''?/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function classify(text: string): SourceKind {
  const patterns: [SourceKind, RegExp][] = [
    ['drop', /\b(drops?|dropped|world drop|looted)\b/i],
    ['vendor', /\b(sold|purchased?|vendor|buy|bought)\b/i],
    ['quest', /\b(quest|reward from|rewarded)\b/i],
    ['trainer', /\btrainers?\b/i],
  ];
  let best: { kind: SourceKind; at: number } = { kind: 'unknown', at: Infinity };
  for (const [kind, re] of patterns) {
    const m = re.exec(text);
    if (m && m.index < best.at) best = { kind, at: m.index };
  }
  return best.kind;
}

export function parseWikiSource(wikitext: string, itemId: number, title: string): RecipeSource {
  const url = wikiUrl(title);
  const blocks = dataBlocks(wikitext);
  const aboutThisItem = blocks.some((b) => !b.variant.startsWith('#') && b.itemId === itemId);

  let body = wikitext.replace(DATA_BLOCK, '');
  // A "Classic only" section below this marker is about the old game, not this variant's source.
  body = body.replace(/\{\{Classic only-section[\s\S]*?(?=^==|$(?![\s\S]))/im, '');
  const cut = body.search(/^==\s*(External links|Patch changes|Other versions|Notes|Gallery)\s*==/m);
  if (cut >= 0) body = body.slice(0, cut);

  const worldDrop = /\{\{world drop\|([^}]*)\}\}/i.exec(body);
  const paragraphs = body
    // A list introduced by "…from the following:" belongs to that sentence even after a blank line.
    .replace(/:[ \t]*\n\s*\n(?=[ \t]*\*)/g, ':\n')
    .split(/\n\s*\n/)
    .map((p) => p.replace(/^==[^=\n]+==[ \t]*\n?/, '').trim())
    .filter((p) => p && !p.startsWith('[[Category') && !/^\{\{world drop/i.test(p) && cleanWikitext(p) !== '');

  const forever = paragraphs.find((p) => /forever/i.test(p));
  const classic = paragraphs.find((p) => /classic/i.test(p));
  const chosen = forever ?? classic ?? (aboutThisItem
      ? paragraphs.find((p) => classify(cleanWikitext(p)) !== 'unknown') ?? paragraphs[0]
      : undefined);

  if (chosen) {
    const text = cleanWikitext(chosen);
    return { kind: classify(text), text, url, forever: !!forever };
  }
  if (worldDrop && aboutThisItem) {
    const lv1 = /level1=(\d+)/.exec(worldDrop[1])?.[1];
    const lv2 = /level2=(\d+)/.exec(worldDrop[1])?.[1];
    const range = lv1 && lv2 ? ` (levels ${lv1}–${lv2})` : '';
    return { kind: 'drop', text: `World drop${range}.`, url, forever: false };
  }
  return { kind: 'unknown', text: '', url, forever: false };
}

/** The item's vendor sell price in copper, preferring its Forever, then Classic, data block. */
export function parseSellPrice(wikitext: string, itemId: number): number | null {
  const found: { variant: string; price: number }[] = [];
  for (const m of wikitext.matchAll(DATA_BLOCK)) {
    if (Number(/\|itemid=(\d+)/.exec(m[2])?.[1]) !== itemId) continue;
    const p = /\|sellprice=(\d+)/.exec(m[2]);
    if (p) found.push({ variant: m[1].trim().toLowerCase(), price: Number(p[1]) });
  }
  const pick = found.find((f) => f.variant === '#forever') ?? found.find((f) => f.variant === '#classic') ?? found[0];
  return pick ? pick.price : null;
}
