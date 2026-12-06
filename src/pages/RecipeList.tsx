import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { calculate } from '../calc/calculate';
import type { CalcResult } from '../calc/types';
import { items as allItems, recipes as allRecipes } from '../data/recipes';
import type { ItemInfo, Recipe } from '../data/types';
import { ItemIcon, ThinIcon } from '../ui/ItemIcon';
import { useMarket } from '../ui/market';
import { Money } from '../ui/Money';
import { Page } from '../ui/Page';

type SortKey = 'name' | 'sell' | 'cost' | 'profit' | 'sold' | 'skill';

interface Row {
  recipe: Recipe;
  result: CalcResult;
  /** Cost per craft minus leftover credit: what the product effectively costs. */
  netCost: number | null;
  sell: number | null;
  sold: number | null;
  skill: number | null;
  thin: boolean;
}

const COLUMNS: { key: SortKey; label: string }[] = [
  { key: 'name', label: 'Recipe' },
  { key: 'sell', label: 'Sell' },
  { key: 'cost', label: 'Cost' },
  { key: 'profit', label: 'Profit/craft' },
  { key: 'sold', label: 'Sold/day' },
  { key: 'skill', label: 'Skill' },
];

function sortValue(r: Row, key: SortKey): number | string | null {
  switch (key) {
    case 'name': return r.recipe.name;
    case 'sell': return r.sell;
    case 'cost': return r.netCost;
    case 'profit': return r.result.profitPerCraft;
    case 'sold': return r.sold;
    case 'skill': return r.skill;
  }
}

/** Sort with nulls last regardless of direction. */
export function sortRows(rows: Row[], key: SortKey, desc: boolean): Row[] {
  return [...rows].sort((a, b) => {
    const va = sortValue(a, key);
    const vb = sortValue(b, key);
    if (va === null && vb === null) return a.recipe.name.localeCompare(b.recipe.name);
    if (va === null) return 1;
    if (vb === null) return -1;
    const cmp = typeof va === 'string' ? va.localeCompare(vb as string) : va - (vb as number);
    return (desc ? -cmp : cmp) || a.recipe.name.localeCompare(b.recipe.name);
  });
}

export function RecipeList({ recipes = allRecipes, items = allItems }: { recipes?: Recipe[]; items?: Record<number, ItemInfo> }) {
  const { ctx, loading } = useMarket();
  const [sort, setSort] = useState<{ key: SortKey; desc: boolean }>({ key: 'profit', desc: true });
  const [query, setQuery] = useState('');
  const [minSkill, setMinSkill] = useState('');
  const [maxSkill, setMaxSkill] = useState('');

  const rows = useMemo<Row[]>(() => {
    if (!ctx) return [];
    return recipes.map((recipe) => {
      const result = calculate(recipe, {}, ctx);
      const product = result.outputs[0];
      const all = [...result.reagents, ...result.reagents.flatMap((l) => l.sub?.lines ?? []), product];
      const credit = result.outputs.filter((o) => o.kind === 'leftover').reduce((a, o) => a + (o.total ?? 0), 0);
      return {
        recipe,
        result,
        netCost: result.cost === null ? null : Math.round((result.cost - credit) / result.crafts),
        sell: product.unitPrice,
        sold: ctx.snapshot.prices.get(recipe.product)?.soldPerDay ?? null,
        skill: recipe.skill ?? recipe.yellow,
        thin: all.some((l) => l.thin),
      };
    });
  }, [recipes, ctx]);

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    const min = minSkill === '' ? -Infinity : Number(minSkill);
    const max = maxSkill === '' ? Infinity : Number(maxSkill);
    const filtered = rows.filter((r) => {
      if (q) {
        const names = [r.recipe.name, ...r.recipe.reagents.map((x) => items[x.itemId]?.name ?? '')];
        if (!names.some((n) => n.toLowerCase().includes(q))) return false;
      }
      if (r.skill !== null && (r.skill < min || r.skill > max)) return false;
      if (r.skill === null && (minSkill !== '' || maxSkill !== '')) return false;
      return true;
    });
    return sortRows(filtered, sort.key, sort.desc);
  }, [rows, query, minSkill, maxSkill, sort, items]);

  const clickSort = (key: SortKey) =>
    setSort((s) => (s.key === key ? { key, desc: !s.desc } : { key, desc: key !== 'name' }));

  return (
    <Page>
      <div className="filters">
        <input type="search" placeholder="Search recipes or reagents…" value={query} onChange={(e) => setQuery(e.target.value)} />
        <label>Min skill <input type="number" min={0} value={minSkill} onChange={(e) => setMinSkill(e.target.value)} /></label>
        <label>Max skill <input type="number" min={0} value={maxSkill} onChange={(e) => setMaxSkill(e.target.value)} /></label>
        <span className="muted">{visible.length} of {rows.length} recipes</span>
      </div>
      {ctx ? (
        <table className="recipes">
          <thead>
            <tr>
              {COLUMNS.slice(0, 1).map((c) => <SortHeader key={c.key} col={c} sort={sort} onClick={clickSort} />)}
              <th>Reagents</th>
              {COLUMNS.slice(1).map((c) => <SortHeader key={c.key} col={c} sort={sort} onClick={clickSort} />)}
            </tr>
          </thead>
          <tbody>
            {visible.map((r) => (
              <tr key={r.recipe.id} data-testid="recipe-row">
                <td className="name">
                  <ItemIcon itemId={r.recipe.product} />
                  <Link to={`/recipe/${r.recipe.id}`}>{r.recipe.name}</Link>
                  {r.recipe.qty > 1 && <span className="muted"> ×{r.recipe.qty}</span>}
                  {r.thin && <ThinIcon />}
                </td>
                <td className="reagents">
                  {r.recipe.reagents.map((x) => <ItemIcon key={x.itemId} itemId={x.itemId} count={x.count} />)}
                </td>
                <td><Money c={r.sell} /></td>
                <td data-testid="cost"><Money c={r.netCost} /></td>
                <td data-testid="profit"><Money c={r.result.profitPerCraft} signed /></td>
                <td>{r.sold === null ? '—' : Math.round(r.sold).toLocaleString()}</td>
                <td data-testid="skill" className={r.recipe.skill === null ? 'muted' : undefined}
                  title={r.recipe.skill === null ? 'Trainer recipe: showing the level it turns yellow' : undefined}>
                  {r.skill ?? '—'}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      ) : (
        !loading && <p className="muted">No prices available for this auction house.</p>
      )}
    </Page>
  );
}

function SortHeader({ col, sort, onClick }: {
  col: { key: SortKey; label: string };
  sort: { key: SortKey; desc: boolean };
  onClick: (k: SortKey) => void;
}) {
  const active = sort.key === col.key;
  return (
    <th aria-sort={active ? (sort.desc ? 'descending' : 'ascending') : 'none'}>
      <button type="button" className="sort" onClick={() => onClick(col.key)}>
        {col.label}{active ? (sort.desc ? ' ▼' : ' ▲') : ''}
      </button>
    </th>
  );
}
