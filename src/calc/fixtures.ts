import type { Recipe } from '../data/types';
import type { PriceRecord, PriceSnapshot } from '../prices/types';
import type { CalcContext } from './types';

export function rec(mkt: number | null, qty = 500, extra: Partial<PriceRecord> = {}): PriceRecord {
  return { minp: mkt, mkt, med: mkt, qty, n: 10, soldPerDay: 100, ...extra };
}

export function snap(prices: Record<number, PriceRecord>): PriceSnapshot {
  return { houseId: 111, ts: 1_796_526_000, prices: new Map(Object.entries(prices).map(([k, v]) => [+k, v])) };
}

export function without(s: PriceSnapshot, id: number): PriceSnapshot {
  const prices = new Map(s.prices);
  prices.delete(id);
  return { ...s, prices };
}

export function withPrice(ctx: CalcContext, id: number, mkt: number): CalcContext {
  const prices = new Map(ctx.snapshot.prices);
  prices.set(id, rec(mkt));
  return { ...ctx, snapshot: { ...ctx.snapshot, prices } };
}

export function recipe(id: number, product: number, qty: number, reagents: [number, number][]): Recipe {
  return {
    id, name: `R${id}`, product, qty,
    reagents: reagents.map(([itemId, count]) => ({ itemId, count })),
    skill: 100, yellow: 110, grey: 130, recipeItems: [],
  };
}

export function context(
  recipes: Recipe[], s: PriceSnapshot, vendor: Record<number, number> = {}, extra: Partial<CalcContext> = {},
): CalcContext {
  return {
    recipesByProduct: new Map(recipes.map((r) => [r.product, r])),
    snapshot: s, basis: 'mkt', vendorPrices: vendor, ahCut: 0.05, thinThreshold: 20,
    sellPrices: {}, depositRate: 0, listingHours: 24,
    ...extra,
  };
}
