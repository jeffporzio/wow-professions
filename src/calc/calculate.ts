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

/**
 * AH deposit per listing as a share of the item's vendor sell price, using the Classic
 * rules (Forever's own numbers aren't published): 5% / 20% / 60% for 2h / 8h / 24h at a
 * faction house, five times that at the neutral house. Refunded when the item sells.
 */
export function depositRateFor(faction: Faction, hours: 2 | 8 | 24): number {
  const base = hours === 2 ? 0.05 : hours === 8 ? 0.2 : 0.6;
  return faction === 'neutral' ? base * 5 : base;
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

const MAX_DEPTH = 4;
const MAX_RELISTS = 20;

/**
 * Listings expected to expire before one sells. With D days of supply on the market and
 * L-day listings, a listing sells within its window about L/D of the time, so it takes
 * D/L listings on average: D/L − 1 of them expire and lose their deposit.
 */
export function expectedExpiries(itemId: number, ctx: CalcContext): number {
  const r = ctx.snapshot.prices.get(itemId);
  if (!r || !r.soldPerDay || r.soldPerDay <= 0) return 0;
  const days = r.qty / r.soldPerDay;
  return Math.min(MAX_RELISTS, Math.max(0, days / (ctx.listingHours / 24) - 1));
}

/** Value `units` of an output at the better of the AH (after cut and expected deposit) and a vendor. */
function sale(itemId: number, units: number, unitPrice: number | null, keep: boolean, ctx: CalcContext):
  Pick<OutputLine, 'vendorPrice' | 'soldTo' | 'deposit' | 'total'> {
  const vendorPrice = ctx.sellPrices[itemId] ?? null;
  if (keep) {
    const best = unitPrice === null ? vendorPrice : Math.max(unitPrice, vendorPrice ?? 0);
    return { vendorPrice, soldTo: best === null ? null : 'keep', deposit: 0, total: best === null ? null : Math.round(units * best) };
  }
  const depositPer = vendorPrice === null ? 0 : vendorPrice * ctx.depositRate * expectedExpiries(itemId, ctx);
  const ahNet = unitPrice === null ? null : unitPrice * (1 - ctx.ahCut) - depositPer;
  if (vendorPrice !== null && (ahNet === null || vendorPrice > ahNet))
    return { vendorPrice, soldTo: 'vendor', deposit: 0, total: Math.round(units * vendorPrice) };
  if (ahNet === null) return { vendorPrice, soldTo: null, deposit: 0, total: null };
  return { vendorPrice, soldTo: 'ah', deposit: Math.round(units * depositPer), total: Math.round(units * ahNet) };
}

function reagentLines(
  recipe: Recipe,
  crafts: number,
  overrides: Record<number, LineOverride>,
  ctx: CalcContext,
  ancestors: Set<number>,
  leftovers: OutputLine[],
): ReagentLine[] {
  return recipe.reagents.map(({ itemId, count }) => {
    const o = overrides[itemId] ?? {};
    const needed = count * crafts;
    const owned = Math.min(needed, wholeAtLeast(o.have, 0, 0));
    const bought = needed - owned;
    const { unitPrice, source } = pricing(itemId, o, ctx);
    const taxApplicable = source !== 'vendor';
    const tax = taxApplicable && (o.tax ?? false);
    const thin = source === 'ah' || source === 'none' ? isThin(itemId, ctx) : false;
    const ownedCost =
      owned === 0 ? 0 : unitPrice === null ? null : Math.round(owned * unitPrice * (tax ? 1 - ctx.ahCut : 1));
    const buyCost = unitPrice === null ? null : Math.round(bought * unitPrice);
    const line: ReagentLine = {
      itemId, needed, owned, bought, unitPrice, source, tax, taxApplicable, thin,
      craftable: false, crafting: false, sub: null,
      total: ownedCost === null || buyCost === null ? null : ownedCost + buyCost,
    };

    const subRecipe = ctx.recipesByProduct.get(itemId);
    line.craftable = !!subRecipe && !ancestors.has(itemId) && ancestors.size < MAX_DEPTH;
    if (!subRecipe || !line.craftable || bought === 0) return line;

    const subCrafts = Math.ceil(bought / subRecipe.qty);
    const nested: OutputLine[] = [];
    const lines = reagentLines(subRecipe, subCrafts, overrides, ctx, new Set([...ancestors, itemId]), nested);
    const leftover = subCrafts * subRecipe.qty - bought;
    const leftoverPrice = ahPrice(itemId, ctx);
    const leftoverSale = sale(itemId, leftover, leftoverPrice, false, ctx);
    const leftoverLine: OutputLine = {
      itemId, kind: 'leftover', produced: leftover, unitPrice: leftoverPrice, keep: false,
      thin: isThin(itemId, ctx),
      ...leftoverSale,
      // An unsellable leftover is simply worth nothing extra; it never blocks the result.
      total: leftoverSale.total ?? 0,
    };
    const subTotal = sumOrNull(lines.map((l) => l.total));
    const credit = (leftover > 0 ? leftoverLine.total! : 0) + nested.reduce((a, l) => a + (l.total ?? 0), 0);
    const craftCost = subTotal === null ? null : subTotal - credit;
    line.crafting = o.craft ?? (buyCost === null || (craftCost !== null && craftCost < buyCost));
    if (!line.crafting) return line;

    line.sub = { recipe: subRecipe, crafts: subCrafts, lines, leftover };
    line.total = ownedCost === null || subTotal === null ? null : ownedCost + subTotal;
    if (leftover > 0) leftovers.push(leftoverLine);
    leftovers.push(...nested);
    return line;
  });
}

export function calculate(recipe: Recipe, o: RecipeOverrides, ctx: CalcContext): CalcResult {
  const crafts = wholeAtLeast(o.crafts, 1, 1);
  const leftovers: OutputLine[] = [];
  const reagents = reagentLines(recipe, crafts, o.reagents ?? {}, ctx, new Set([recipe.product]), leftovers);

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
      ...sale(recipe.product, produced, outPrice, keep, ctx),
    },
    ...leftovers,
  ];

  const cost = sumOrNull(reagents.map((l) => l.total));
  const ret = sumOrNull(outputs.map((l) => l.total));
  const profit = cost === null || ret === null ? null : ret - cost;
  return {
    crafts, reagents, outputs, cost, ret, profit,
    profitPerCraft: profit === null ? null : Math.round(profit / crafts),
  };
}

/** What `units` of an item fetch sold as-is: the better of the AH (after cut and deposit) and a vendor. */
export function sellValue(itemId: number, units: number, ctx: CalcContext): Pick<OutputLine, 'soldTo' | 'total'> {
  const { soldTo, total } = sale(itemId, units, ahPrice(itemId, ctx), false, ctx);
  return { soldTo, total };
}
