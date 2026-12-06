import type { Recipe } from '../data/types';
import type { Faction } from '../prices/types';
import type {
  CalcContext,
  CalcResult,
  LineOverride,
  OutputLine,
  PriceSourceKind,
  ReagentLine,
  RecipeOverrides,
} from './types';

export function ahCutForFaction(faction: Faction): number {
  return faction === 'neutral' ? 0.15 : 0.05;
}

function wholeAtLeast(n: number | undefined, min: number, fallback: number): number {
  if (n === undefined || !Number.isFinite(n)) return fallback;
  return Math.max(min, Math.floor(n));
}

function ahPrice(itemId: number, ctx: CalcContext): number | null {
  return ctx.snapshot.prices.get(itemId)?.[ctx.basis] ?? null;
}

function isThin(itemId: number, ctx: CalcContext): boolean {
  const r = ctx.snapshot.prices.get(itemId);
  return !r || r.qty < ctx.thinThreshold || r[ctx.basis] == null;
}

function pricing(itemId: number, o: LineOverride, ctx: CalcContext): { unitPrice: number | null; source: PriceSourceKind } {
  if (o.customPrice !== undefined && Number.isFinite(o.customPrice) && o.customPrice >= 0)
    return { unitPrice: o.customPrice, source: 'custom' };
  const vendor = ctx.vendorPrices[itemId];
  if (vendor !== undefined) return { unitPrice: vendor, source: 'vendor' };
  const ah = ahPrice(itemId, ctx);
  return ah === null ? { unitPrice: null, source: 'none' } : { unitPrice: ah, source: 'ah' };
}

function sumOrNull(values: (number | null)[]): number | null {
  let total = 0;
  for (const v of values) {
    if (v === null) return null;
    total += v;
  }
  return total;
}

function reagentLines(
  recipe: Recipe,
  crafts: number,
  overrides: Record<number, LineOverride>,
  ctx: CalcContext,
): ReagentLine[] {
  return recipe.reagents.map(({ itemId, count }) => {
    const o = overrides[itemId] ?? {};
    const needed = count * crafts;
    const owned = Math.min(needed, wholeAtLeast(o.have, 0, 0));
    const bought = needed - owned;
    const { unitPrice, source } = pricing(itemId, o, ctx);
    const taxApplicable = source !== 'vendor';
    const tax = taxApplicable && (o.tax ?? true);
    const thin = source === 'ah' || source === 'none' ? isThin(itemId, ctx) : false;
    const total =
      unitPrice === null
        ? null
        : Math.round(bought * unitPrice + owned * unitPrice * (tax ? 1 - ctx.ahCut : 1));
    return {
      itemId, needed, owned, bought, unitPrice, source, tax, taxApplicable, thin,
      craftable: false, crafting: false, sub: null, total,
    };
  });
}

export function calculate(recipe: Recipe, o: RecipeOverrides, ctx: CalcContext): CalcResult {
  const crafts = wholeAtLeast(o.crafts, 1, 1);
  const reagents = reagentLines(recipe, crafts, o.reagents ?? {}, ctx);

  const out = o.output ?? {};
  const keep = out.keep ?? false;
  const customOut = out.customPrice !== undefined && Number.isFinite(out.customPrice) && out.customPrice >= 0;
  const outPrice = customOut ? out.customPrice! : ahPrice(recipe.product, ctx);
  const produced = recipe.qty * crafts;
  const outputs: OutputLine[] = [
    {
      itemId: recipe.product,
      kind: 'product',
      produced,
      unitPrice: outPrice,
      keep,
      thin: customOut ? false : isThin(recipe.product, ctx),
      total: outPrice === null ? null : Math.round(produced * outPrice * (keep ? 1 : 1 - ctx.ahCut)),
    },
  ];

  const cost = sumOrNull(reagents.map((l) => l.total));
  const ret = sumOrNull(outputs.map((l) => l.total));
  const profit = cost === null || ret === null ? null : ret - cost;
  return {
    crafts, reagents, outputs, cost, ret, profit,
    profitPerCraft: profit === null ? null : Math.round(profit / crafts),
  };
}
