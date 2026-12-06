// Looks up where each recipe item comes from on warcraft.wiki.gg (CC BY-SA) and
// writes src/data/recipe-sources.json, keyed by recipe item id.
import { readFileSync, writeFileSync } from 'node:fs';
import type { ItemInfo, Recipe } from '../src/data/types';
import { parseWikiSource, wikiUrl, type RecipeSource } from '../src/data/wikiSource';

const API = 'https://warcraft.wiki.gg/api.php';
const UA = 'wow-professions-recipe-sync/0.1 (static profit calculator)';
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

const recipes = JSON.parse(readFileSync('src/data/alchemy-recipes.json', 'utf8')) as Recipe[];
const items = JSON.parse(readFileSync('src/data/items.json', 'utf8')) as Record<string, ItemInfo>;

async function wikitext(title: string): Promise<{ text: string; title: string } | null> {
  const url = `${API}?action=parse&page=${encodeURIComponent(title)}&prop=wikitext&format=json&formatversion=2&redirects=1`;
  const res = await fetch(url, { headers: { 'User-Agent': UA } });
  if (!res.ok) throw new Error(`${res.status} ${title}`);
  const j = (await res.json()) as { parse?: { title: string; wikitext: string } };
  return j.parse ? { text: j.parse.wikitext, title: j.parse.title } : null;
}

async function main() {
  const ids = [...new Set(recipes.flatMap((r) => r.recipeItems))].sort((a, b) => a - b);
  const out: Record<string, RecipeSource> = {};
  const counts: Record<string, number> = {};
  for (const id of ids) {
    const name = items[id]?.name;
    let src: RecipeSource = { kind: 'unknown', text: '', url: name ? wikiUrl(name) : '', forever: false };
    if (name && !name.startsWith('Item ')) {
      try {
        const page = await wikitext(name);
        if (page) src = parseWikiSource(page.text, id, page.title);
      } catch (e) {
        console.warn(`${id} ${name}: ${(e as Error).message}`);
      }
      await sleep(400);
    }
    out[String(id)] = src;
    counts[src.kind] = (counts[src.kind] ?? 0) + 1;
  }
  writeFileSync('src/data/recipe-sources.json', JSON.stringify(out, null, 2) + '\n');
  console.log(`wrote ${ids.length} sources`, counts);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
