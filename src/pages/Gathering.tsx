import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { herbValue, type HerbUse, type HerbValue } from '../calc/herbValue';
import { HERB_FOUND_WITH, HERBALISM_SKILL } from '../data/herbalism';
import { isHerb, items as allItems, recipes as allRecipes } from '../data/recipes';
import type { ItemInfo, Recipe } from '../data/types';
import { formatCopper } from '../money/format';
import { isKnown } from '../settings/known';
import { ItemIcon } from '../ui/ItemIcon';
import { useMarket } from '../ui/market';
import { Money } from '../ui/Money';
import { Page } from '../ui/Page';
import { usePersistentState } from '../ui/usePersistentState';
import { daysClass, formatDays, SortHeader } from './RecipeList';

type SortKey = 'name' | 'herbalism' | 'price' | 'raw' | 'perHerb' | 'gain' | 'profit' | 'worth' | 'sold' | 'listed' | 'days';

interface Row extends HerbValue {
  name: string;
  /** Best craft per herb minus raw value per herb. */
  gain: number | null;
  herbalism: number | null;
}

const COLUMNS: { key: SortKey; label: string; title?: string }[] = [
  { key: 'herbalism', label: 'Herbalism', title: 'Herbalism skill needed to pick it' },
  { key: 'price', label: 'AH price' },
  { key: 'raw', label: 'Raw/herb', title: 'What one herb nets on the AH after cut and deposit, or from a vendor if it pays more' },
  { key: 'perHerb', label: 'Craft/herb', title: 'What one herb earns in its best recipe: profit per craft ÷ herbs used, herb gathered, the rest bought' },
  { key: 'gain', label: 'Craft vs raw', title: 'Craft/herb minus Raw/herb: what crafting adds (or loses) per herb' },
  { key: 'worth', label: 'Worth/herb', title: 'The better of selling raw and the best craft' },
  { key: 'profit', label: 'Profit/craft', title: 'Profit from one craft of the best recipe, with the herb gathered and everything else bought' },
  { key: 'sold', label: 'Sold/day' },
  { key: 'listed', label: 'Listed' },
  { key: 'days', label: 'Days to sell' },
];

function sortValue(r: Row, key: SortKey): number | string | null {
  switch (key) {
    case 'name': return r.name;
    case 'herbalism': return r.herbalism;
    case 'price': return r.price;
    case 'raw': return r.raw;
    case 'perHerb': return r.best?.perHerb ?? null;
    case 'gain': return r.gain;
    case 'profit': return r.best?.profit ?? null;
    case 'worth': return r.worth;
    case 'sold': return r.sold;
    case 'listed': return r.listed;
    case 'days': return r.days;
  }
}

function sortRows(rows: Row[], key: SortKey, desc: boolean): Row[] {
  return [...rows].sort((a, b) => {
    const va = sortValue(a, key);
    const vb = sortValue(b, key);
    if (va === null && vb === null) return a.name.localeCompare(b.name);
    if (va === null) return 1;
    if (vb === null) return -1;
    const cmp = typeof va === 'string' ? va.localeCompare(vb as string) : va - (vb as number);
    return (desc ? -cmp : cmp) || a.name.localeCompare(b.name);
  });
}

export function Gathering({ recipes = allRecipes, items = allItems }: {
  recipes?: Recipe[]; items?: Record<number, ItemInfo>;
}) {
  const { ctx, loading, settings } = useMarket();
  const [sort, setSort] = usePersistentState<{ key: SortKey; desc: boolean }>('herbSort', { key: 'worth', desc: true });
  const [query, setQuery] = usePersistentState('herbQuery', '');
  const [mineOnly, setMineOnly] = usePersistentState('herbMineOnly', false);

  const rows = useMemo<Row[]>(() => {
    if (!ctx) return [];
    const usable = mineOnly ? recipes.filter((r) => isKnown(r, settings)) : recipes;
    return Object.keys(items).map(Number)
      .filter((id) => isHerb(id, items))
      .map((id) => {
        const v = herbValue(id, usable, ctx);
        const gain = v.best?.perHerb != null && v.raw !== null ? v.best.perHerb - v.raw : null;
        return { ...v, name: items[id].name, herbalism: HERBALISM_SKILL[id] ?? null, gain };
      });
  }, [ctx, items, recipes, mineOnly, settings]);

  const skill = settings.herbalismSkill;
  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    return sortRows(rows.filter((r) => {
      if (q && !r.name.toLowerCase().includes(q)) return false;
      if (skill !== null && r.herbalism !== null && r.herbalism > skill) return false;
      return true;
    }), sort.key, sort.desc);
  }, [rows, query, skill, sort]);

  const clickSort = (key: SortKey) =>
    setSort((s) => (s.key === key ? { key, desc: !s.desc } : { key, desc: key !== 'name' && key !== 'herbalism' }));

  return (
    <Page>
      <p className="muted intro">
        What each herb is worth if you pick it: sold raw, or crafted with the herb free and the other reagents bought.
      </p>
      <div className="filters">
        <input type="search" placeholder="Search herbs…" value={query} onChange={(e) => setQuery(e.target.value)} />
        <span className="muted">{visible.length} of {rows.length} herbs</span>
        <Link to="/settings" className="skill-link" title="Herbs above your herbalism skill are hidden; set it in Settings">
          Herbalism {skill ?? 'not set'}
        </Link>
        <label title="Best craft uses only recipes you know (set in Settings or by ticking them on the Crafting tab)">
          <input type="checkbox" checked={mineOnly} onChange={(e) => setMineOnly(e.target.checked)} /> Only my recipes
        </label>
      </div>
      {ctx ? (
        <div className="table-wrap">
          <table className="recipes herbs">
            <thead>
              <tr>
                <SortHeader col={{ key: 'name', label: 'Herb' }} sort={sort} onClick={clickSort} />
                {COLUMNS.slice(0, 6).map((c) => <SortHeader key={c.key} col={c} sort={sort} onClick={clickSort} />)}
                <th>Best use</th>
                <th title="The recipe that earns most per herb: gather this herb, buy the rest">Best craft</th>
                <th title="Gold spent on the other reagents for one craft">Buy</th>
                {COLUMNS.slice(6).map((c) => <SortHeader key={c.key} col={c} sort={sort} onClick={clickSort} />)}
                <th>Used in</th>
              </tr>
            </thead>
            <tbody>
              {visible.map((r) => (
                <tr key={r.itemId} data-testid="herb-row">
                  <td className="name"><ItemIcon itemId={r.itemId} />{r.name}</td>
                  <td data-testid="herbalism" title={HERB_FOUND_WITH[r.itemId]}>
                    {r.herbalism ?? (HERB_FOUND_WITH[r.itemId] ? <span className="muted">bonus</span> : '—')}
                  </td>
                  <td><Money c={r.price} /></td>
                  <td data-testid="raw" className={r.verdict === 'sell' ? 'best' : undefined}><Money c={r.raw} /></td>
                  <td data-testid="per-herb" className={r.verdict === 'craft' ? 'best' : undefined}>
                    <Money c={r.best?.perHerb == null ? null : Math.round(r.best.perHerb)} />
                  </td>
                  <td data-testid="gain"><Money c={r.gain === null ? null : Math.round(r.gain)} signed /></td>
                  <td data-testid="worth" className="strong"><Money c={r.worth === null ? null : Math.round(r.worth)} /></td>
                  <td data-testid="verdict"><Verdict r={r} /></td>
                  <td data-testid="best-craft"><BestCraft herb={r.itemId} use={r.best} /></td>
                  <td data-testid="buy"><Money c={r.best?.buyCost ?? null} /></td>
                  <td data-testid="craft-profit"><Money c={r.best?.profit ?? null} signed /></td>
                  <td>{r.sold === null ? '—' : Math.round(r.sold).toLocaleString()}</td>
                  <td>{r.listed === null ? '—' : r.listed.toLocaleString()}</td>
                  <td className={daysClass(r.days)}>{formatDays(r.days)}</td>
                  <td data-testid="uses" title={usesTitle(r.uses)}>{r.uses.length}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        !loading && <p className="muted">No prices available for this auction house.</p>
      )}
    </Page>
  );
}

function BestCraft({ herb, use }: { herb: number; use: HerbUse | null }) {
  if (!use) return <span className="muted">—</span>;
  const others = use.recipe.reagents.filter((x) => x.itemId !== herb);
  return (
    <span className="best-craft">
      <ItemIcon itemId={herb} count={use.count} />
      {others.length > 0 && <span className="muted">+</span>}
      {others.map((x) => <ItemIcon key={x.itemId} itemId={x.itemId} count={x.count} />)}
      <span className="muted">→</span>
      <Link to={`/recipe/${use.recipe.id}`}>{use.recipe.name}</Link>
      {use.recipe.qty > 1 && <span className="muted"> ×{use.recipe.qty}</span>}
    </span>
  );
}

function Verdict({ r }: { r: HerbValue }) {
  if (r.verdict === null) return <span className="muted">—</span>;
  if (r.verdict === 'sell') return <span className="verdict verdict-sell">Sell raw</span>;
  const gain = r.raw === null ? null : Math.round(r.best!.perHerb! - r.raw);
  return (
    <span className="verdict verdict-craft" title={gain === null ? 'No raw price to compare' : `+${formatCopper(gain)} per herb over selling raw`}>
      Craft
    </span>
  );
}

function usesTitle(uses: HerbUse[]): string {
  return uses
    .slice(0, 8)
    .map((u) => `${u.recipe.name}: ${u.perHerb === null ? 'no price' : formatCopper(Math.round(u.perHerb)) + ' per herb'}`)
    .join('\n');
}
