import { useMemo, useState } from 'react';
import { usePersistentState } from '../ui/usePersistentState';
import { Link } from 'react-router-dom';
import { calculate } from '../calc/calculate';
import { greenAt, skillColor, skillUpChance, type SkillColor } from '../calc/skillup';
import type { CalcResult } from '../calc/types';
import { items as allItems, recipes as allRecipes } from '../data/recipes';
import { recipeSource, recipeSources, type LearnedFrom } from '../data/sources';
import type { ItemInfo, Recipe } from '../data/types';
import type { RecipeSource } from '../data/wikiSource';
import { ItemIcon, ThinIcon } from '../ui/ItemIcon';
import { useMarket } from '../ui/market';
import { formatCopper, parseCopper } from '../money/format';
import { Money } from '../ui/Money';
import { Page } from '../ui/Page';
import { StepInput } from '../ui/StepInput';
import { isKnown, withKnown } from '../settings/known';

type SortKey = 'name' | 'sell' | 'vendor' | 'invest' | 'profit' | 'roi' | 'sold' | 'listed' | 'days' | 'skill' | 'perSkill' | 'cost' | 'payback';

interface Row {
  recipe: Recipe;
  result: CalcResult;
  /** Gold one craft costs if every reagent is bought (craft-vs-buy as the model picks). */
  invest: number | null;
  /** Profit per craft ÷ invest. */
  roi: number | null;
  sell: number | null;
  /** What a vendor pays for one product. */
  vendor: number | null;
  /** The vendor pays more than the AH would net. */
  vendorBest: boolean;
  sold: number | null;
  /** Units of the product currently listed on this auction house. */
  listed: number | null;
  /** listed ÷ sold per day: how long the current supply takes to sell. */
  days: number | null;
  skill: number | null;
  /** Colour at your skill; null when you haven't entered it. */
  color: SkillColor | null;
  /** Chance a craft gives a skill point at your skill. */
  chance: number | null;
  /** Profit per craft ÷ chance: gold made (or lost) per skill point. */
  perSkill: number | null;
  thin: boolean;
  learned: LearnedFrom;
  /** Price of the recipe item on this house, when any are listed. */
  recipeOnAh: { price: number | null; qty: number } | null;
  known: boolean;
  /** What learning it costs: the recipe item's AH price; null for trainer recipes or when none are listed. */
  cost: number | null;
  /** Crafts until the recipe pays for itself; null when it never does or has no price. */
  payback: number | null;
}

type KnownFilter = '' | 'known' | 'unknown';
type SourceFilter = '' | 'trainer' | 'vendor' | 'drop' | 'quest' | 'unknown' | 'ah';
const SOURCE_LABEL: Record<LearnedFrom['kind'], string> = {
  trainer: 'Trainer', vendor: 'Vendor', drop: 'Drop', quest: 'Quest', unknown: 'Unknown',
};

type FilterKey = Exclude<SortKey, 'name'>;
type FilterKind = 'money' | 'percent' | 'number';

const FILTERS: { key: FilterKey; label: string; kind: FilterKind; step: number; bigStep: number; min?: number }[] = [
  { key: 'profit', label: 'profit per craft', kind: 'money', step: 1000, bigStep: 10000 },
  { key: 'roi', label: 'ROI %', kind: 'percent', step: 5, bigStep: 25 },
  { key: 'invest', label: 'invest', kind: 'money', step: 1000, bigStep: 10000, min: 0 },
  { key: 'sell', label: 'sell', kind: 'money', step: 1000, bigStep: 10000, min: 0 },
  { key: 'sold', label: 'sold per day', kind: 'number', step: 10, bigStep: 100, min: 0 },
  { key: 'listed', label: 'listed', kind: 'number', step: 10, bigStep: 100, min: 0 },
  { key: 'days', label: 'days to sell', kind: 'number', step: 1, bigStep: 7, min: 0 },
  { key: 'skill', label: 'skill', kind: 'number', step: 1, bigStep: 10, min: 0 },
];

type Range = { min: string; max: string };
const EMPTY_FILTERS = Object.fromEntries(FILTERS.map((f) => [f.key, { min: '', max: '' }])) as Record<FilterKey, Range>;

/** Parse a filter bound into the column's own units; undefined = blank, null = invalid. */
export function parseBound(text: string, kind: FilterKind): number | null | undefined {
  const t = text.trim();
  if (!t) return undefined;
  if (kind === 'money') {
    const neg = t.startsWith('-');
    const c = parseCopper(neg ? t.slice(1) : t);
    return c === null ? null : neg ? -c : c;
  }
  const n = Number(t);
  if (!Number.isFinite(n)) return null;
  return kind === 'percent' ? n / 100 : n;
}

const COLUMNS: { key: SortKey; label: string }[] = [
  { key: 'name', label: 'Recipe' },
  { key: 'sell', label: 'Sell' },
  { key: 'vendor', label: 'Vendor' },
  { key: 'invest', label: 'Invest/craft' },
  { key: 'profit', label: 'Profit/craft' },
  { key: 'roi', label: 'ROI' },
  { key: 'sold', label: 'Sold/day' },
  { key: 'listed', label: 'Listed' },
  { key: 'days', label: 'Days to sell' },
  { key: 'skill', label: 'Skill' },
  { key: 'perSkill', label: 'Profit/skill-up' },
  { key: 'cost', label: 'Recipe cost' },
  { key: 'payback', label: 'Payback' },
];
const col = (key: SortKey) => COLUMNS.find((c) => c.key === key)!;

function sortValue(r: Row, key: SortKey): number | string | null {
  switch (key) {
    case 'name': return r.recipe.name;
    case 'sell': return r.sell;
    case 'vendor': return r.vendor;
    case 'invest': return r.invest;
    case 'roi': return r.roi;
    case 'profit': return r.result.profitPerCraft;
    case 'sold': return r.sold;
    case 'listed': return r.listed;
    case 'days': return r.days;
    case 'skill': return r.skill;
    case 'perSkill': return r.perSkill;
    case 'cost': return r.cost;
    case 'payback': return r.payback;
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

export function RecipeList({ recipes = allRecipes, items = allItems, sources = recipeSources }: {
  recipes?: Recipe[]; items?: Record<number, ItemInfo>; sources?: Record<number, RecipeSource>;
}) {
  const { ctx, loading, settings, setSettings } = useMarket();
  const mySkill = settings.alchemySkill;
  const [skillUpsOnly, setSkillUpsOnly] = usePersistentState('skillUpsOnly', false);
  const [sort, setSort] = usePersistentState<{ key: SortKey; desc: boolean }>('sort', { key: 'profit', desc: true });
  const [query, setQuery] = usePersistentState('query', '');
  const [filters, setFilters] = usePersistentState('filters', EMPTY_FILTERS);
  const [hideThin, setHideThin] = usePersistentState('hideThin', false);
  const [source, setSource] = usePersistentState<SourceFilter>('source', '');
  const [knownFilter, setKnownFilter] = usePersistentState<KnownFilter>('known', '');

  const rows = useMemo<Row[]>(() => {
    if (!ctx) return [];
    return recipes.map((recipe) => {
      const result = calculate(recipe, {}, ctx);
      const product = result.outputs[0];
      const all = [...result.reagents, ...result.reagents.flatMap((l) => l.sub?.lines ?? []), product];
      const rec = ctx.snapshot.prices.get(recipe.product);
      const sold = rec?.soldPerDay ?? null;
      const listed = rec ? rec.qty : null;
      const color = mySkill === null ? null : skillColor(recipe, mySkill);
      const chance = mySkill === null ? null : skillUpChance(recipe, mySkill);
      const learned = recipeSource(recipe, sources, items);
      const recipeRec = learned.itemId === null ? undefined : ctx.snapshot.prices.get(learned.itemId);
      const invest = result.cost === null ? null : Math.round(result.cost / result.crafts);
      const recipeOnAh = recipeRec && recipeRec.qty > 0 ? { price: recipeRec[ctx.basis] ?? recipeRec.minp, qty: recipeRec.qty } : null;
      const cost = recipeOnAh?.price ?? null;
      const profit = result.profitPerCraft;
      return {
        recipe,
        result,
        invest,
        roi: invest && invest > 0 && result.profitPerCraft !== null ? result.profitPerCraft / invest : null,
        sell: product.unitPrice,
        vendor: product.vendorPrice,
        vendorBest: product.soldTo === 'vendor',
        sold,
        listed,
        days: listed !== null && sold !== null && sold > 0 ? listed / sold : null,
        skill: recipe.skill ?? recipe.yellow,
        color,
        chance,
        perSkill: chance && result.profitPerCraft !== null ? Math.round(result.profitPerCraft / chance) : null,
        thin: all.some((l) => l.thin),
        learned,
        recipeOnAh,
        known: isKnown(recipe, settings),
        cost,
        payback: cost !== null && profit !== null && profit > 0 ? Math.ceil(cost / profit) : null,
      };
    });
  }, [recipes, ctx, sources, items, mySkill, settings]);

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    const bounds = FILTERS.map((f) => ({
      key: f.key,
      min: parseBound(filters[f.key].min, f.kind),
      max: parseBound(filters[f.key].max, f.kind),
    })).filter((x) => typeof x.min === 'number' || typeof x.max === 'number');
    const filtered = rows.filter((r) => {
      if (q) {
        const names = [r.recipe.name, ...r.recipe.reagents.map((x) => items[x.itemId]?.name ?? '')];
        if (!names.some((n) => n.toLowerCase().includes(q))) return false;
      }
      if (hideThin && r.thin) return false;
      if (skillUpsOnly && !r.chance) return false;
      if (knownFilter === 'known' && !r.known) return false;
      if (knownFilter === 'unknown' && r.known) return false;
      if (source === 'ah' ? !r.recipeOnAh : source && r.learned.kind !== source) return false;
      for (const b of bounds) {
        const v = sortValue(r, b.key) as number | null;
        if (v === null) return false;
        if (typeof b.min === 'number' && v < b.min) return false;
        if (typeof b.max === 'number' && v > b.max) return false;
      }
      return true;
    });
    return sortRows(filtered, sort.key, sort.desc);
  }, [rows, query, filters, hideThin, skillUpsOnly, source, knownFilter, sort, items]);

  const clickSort = (key: SortKey) =>
    setSort((s) => (s.key === key ? { key, desc: !s.desc } : { key, desc: key !== 'name' }));

  return (
    <Page>
      <div className="filters">
        <input type="search" placeholder="Search recipes or reagents…" value={query} onChange={(e) => setQuery(e.target.value)} />
        <label><input type="checkbox" checked={hideThin} onChange={(e) => setHideThin(e.target.checked)} /> Hide thin markets</label>
        <span className="muted">{visible.length} of {rows.length} recipes</span>
        <Link to="/settings" className="skill-link" title="Set your skills and known recipes in Settings">
          Alchemy {mySkill ?? 'not set'}
        </Link>
        <label>Recipes{' '}
          <select aria-label="Recipes" value={knownFilter} onChange={(e) => setKnownFilter(e.target.value as KnownFilter)}>
            <option value="">All</option>
            <option value="known">Known</option>
            <option value="unknown">Not known</option>
          </select>
        </label>
        <label><input type="checkbox" checked={skillUpsOnly} onChange={(e) => setSkillUpsOnly(e.target.checked)} /> Only skill-ups</label>
        <label>Source{' '}
          <select aria-label="Source" value={source} onChange={(e) => setSource(e.target.value as SourceFilter)}>
            <option value="">Any</option>
            <option value="trainer">Trainer</option>
            <option value="vendor">Vendor</option>
            <option value="drop">Drop</option>
            <option value="quest">Quest</option>
            <option value="unknown">Unknown</option>
            <option value="ah">Recipe on AH</option>
          </select>
        </label>
        <button type="button" onClick={() => { setFilters(EMPTY_FILTERS); setHideThin(false); setQuery(''); setSource(''); setSkillUpsOnly(false); setKnownFilter(''); }}>Clear filters</button>
      </div>
      <div className="ranges">
        {FILTERS.map((f) => (
          <fieldset key={f.key} className="range">
            <legend>{f.label}</legend>
            {(['min', 'max'] as const).map((side) => {
              return (
                <StepInput
                  key={side} kind={f.kind} step={f.step} bigStep={f.bigStep} min={f.min}
                  inputMode={f.kind === 'money' ? 'text' : 'decimal'}
                  label={`${side === 'min' ? 'Min' : 'Max'} ${f.label}`}
                  placeholder={side} value={filters[f.key][side]}
                  title={f.kind === 'money' ? 'e.g. 1g 50s, 20s, -5s' : undefined}
                  onChange={(text) => setFilters((cur) => ({ ...cur, [f.key]: { ...cur[f.key], [side]: text } }))}
                />
              );
            })}
          </fieldset>
        ))}
      </div>
      {ctx ? (
        <div className="table-wrap">
        <table className="recipes">
          <thead>
            <tr>
              <th title="Tick the recipes you know; also in Settings">Known</th>
              <SortHeader col={col('name')} sort={sort} onClick={clickSort} />
              <th>Reagents</th>
              {(['sell', 'vendor', 'invest', 'profit', 'roi', 'sold', 'listed', 'days', 'skill', 'perSkill'] as const)
                .map((k) => <SortHeader key={k} col={col(k)} sort={sort} onClick={clickSort} />)}
              <th>Source</th>
              <SortHeader col={{ ...col('cost'), title: "The recipe item's price on this AH" }} sort={sort} onClick={clickSort} />
              <SortHeader col={{ ...col('payback'), title: 'Crafts until the recipe has paid for itself' }} sort={sort} onClick={clickSort} />
            </tr>
          </thead>
          <tbody>
            {visible.map((r) => (
              <tr key={r.recipe.id} data-testid="recipe-row" className={r.known ? undefined : 'unknown-recipe'}>
                <td>
                  <input type="checkbox" aria-label={`Know ${r.recipe.name}`} checked={r.known}
                    onChange={(e) => setSettings(withKnown(settings, r.recipe, e.target.checked))} />
                </td>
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
                <td data-testid="vendor" className={r.vendorBest ? 'best' : undefined}
                  title={r.vendorBest ? 'A vendor pays more than the AH after cut and deposit; profit uses the vendor price' : undefined}>
                  <Money c={r.vendor} />
                </td>
                <td data-testid="invest"><Money c={r.invest} /></td>
                <td data-testid="profit"><Money c={r.result.profitPerCraft} signed /></td>
                <td data-testid="roi"><RoiBadge roi={r.roi} /></td>
                <td>{r.sold === null ? '—' : Math.round(r.sold).toLocaleString()}</td>
                <td data-testid="listed">{r.listed === null ? '—' : r.listed.toLocaleString()}</td>
                <td data-testid="days" className={daysClass(r.days)}>{formatDays(r.days)}</td>
                <td data-testid="skill" className={r.recipe.skill === null ? 'muted' : undefined} title={skillTitle(r)}>
                  {r.color ? <span className={`skill-badge skill-${r.color}`}>{r.skill ?? '—'}</span> : r.skill ?? '—'}
                </td>
                <td data-testid="per-skill"><Money c={r.perSkill} signed /></td>
                <td data-testid="source"><SourceTag learned={r.learned} onAh={r.recipeOnAh} /></td>
                <td data-testid="cost"><Money c={r.cost} /></td>
                <td data-testid="payback">{r.payback === null ? '—' : `${r.payback.toLocaleString()} craft${r.payback === 1 ? '' : 's'}`}</td>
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

export function SortHeader<K extends string>({ col, sort, onClick }: {
  col: { key: K; label: string; title?: string };
  sort: { key: K; desc: boolean };
  onClick: (k: K) => void;
}) {
  const active = sort.key === col.key;
  return (
    <th aria-sort={active ? (sort.desc ? 'descending' : 'ascending') : 'none'} title={col.title}>
      <button type="button" className="sort" onClick={() => onClick(col.key)}>
        {col.label}{active ? (sort.desc ? ' ▼' : ' ▲') : ''}
      </button>
    </th>
  );
}

function RoiBadge({ roi }: { roi: number | null }) {
  if (roi === null) return <span className="money unknown">—</span>;
  const band = roi < 0 ? 'roi-neg' : roi >= 0.3 ? 'roi-high' : roi >= 0.1 ? 'roi-mid' : 'roi-low';
  const pct = Math.sign(roi) * Math.round(Math.abs(roi) * 100); // round half away from zero
  return <span className={`roi ${band}`}>{pct}%</span>;
}

export function formatDays(d: number | null): string {
  if (d === null) return '—';
  if (d < 1) return '<1';
  return d < 10 ? String(Math.round(d * 10) / 10) : String(Math.round(d));
}

/** Green when supply clears within two days, red when it would sit two weeks or more. */
export function daysClass(d: number | null): string | undefined {
  if (d === null) return undefined;
  return d <= 2 ? 'fast' : d >= 14 ? 'slow' : undefined;
}

export function SourceTag({ learned, onAh }: { learned: LearnedFrom; onAh: { price: number | null; qty: number } | null }) {
  const label = SOURCE_LABEL[learned.kind];
  const title = learned.kind === 'trainer' ? 'Learned from a trainer' : learned.source?.text || 'Source unknown';
  return (
    <span className="source-cell">
      <span className={`source-tag source-${learned.kind}`} title={title}>{label}</span>
      {onAh && (
        <span className="ah-badge" title={`Recipe listed on this AH: ${onAh.qty} at ${formatCopper(onAh.price)}`}>AH</span>
      )}
    </span>
  );
}

function skillTitle(r: Row): string {
  const { skill, yellow, grey } = r.recipe;
  const levels = [
    skill === null ? 'Trainer recipe (learn level unknown)' : `Learn ${skill}`,
    `yellow ${yellow ?? '?'}`, `green ${greenAt(r.recipe) ?? '?'}`, `grey ${grey ?? '?'}`,
  ].join(' · ');
  return r.chance === null ? levels : `${levels} — ${Math.round(r.chance * 100)}% skill-up chance at your skill`;
}
