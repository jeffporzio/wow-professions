import type { Recipe } from '../data/types';
import { calculate, sellValue } from './calculate';
import type { CalcContext, CalcResult } from './types';

/**
 * What a gathered herb is worth: sold raw, or crafted into each recipe that uses it
 * directly, with the herb free (you picked it) and every other reagent bought.
 */

export interface HerbUse {
  recipe: Recipe;
  /** Herbs one craft uses. */
  count: number;
  /** Gold spent on the other reagents for one craft. */
  buyCost: number | null;
  /** Profit per craft with the herb gathered. */
  profit: number | null;
  /** Profit per craft ÷ herbs used: what each gathered herb earns in this recipe. */
  perHerb: number | null;
  result: CalcResult;
}

export interface HerbValue {
  itemId: number;
  /** AH price on the chosen basis. */
  price: number | null;
  /** One herb sold raw, net of AH cut and deposit (or to a vendor if it pays more). */
  raw: number | null;
  uses: HerbUse[];
  /** The use that earns most per herb; null when no use can be valued. */
  best: HerbUse | null;
  /** Craft if the best recipe beats selling raw, else sell. */
  verdict: 'craft' | 'sell' | null;
  /** The better of selling raw and the best craft, per herb. */
  worth: number | null;
  sold: number | null;
  listed: number | null;
  days: number | null;
}

export function herbUse(itemId: number, recipe: Recipe, ctx: CalcContext): HerbUse {
  const count = recipe.reagents.find((r) => r.itemId === itemId)?.count ?? 0;
  const result = calculate(recipe, { reagents: { [itemId]: { customPrice: 0, tax: false } } }, ctx);
  const profit = result.profitPerCraft;
  const buyCost = result.cost === null ? null : Math.round(result.cost / result.crafts);
  return { recipe, count, buyCost, profit, perHerb: profit === null || count === 0 ? null : profit / count, result };
}

export function herbValue(itemId: number, recipes: Recipe[], ctx: CalcContext): HerbValue {
  const rec = ctx.snapshot.prices.get(itemId);
  const raw = sellValue(itemId, 1, ctx).total;
  const uses = recipes
    .filter((r) => r.reagents.some((x) => x.itemId === itemId))
    .map((r) => herbUse(itemId, r, ctx))
    .sort((a, b) => (b.perHerb ?? -Infinity) - (a.perHerb ?? -Infinity) || a.recipe.name.localeCompare(b.recipe.name));
  const best = uses[0]?.perHerb != null ? uses[0] : null;
  const craftWins = best !== null && (raw === null || best.perHerb! > raw);
  const verdict = best === null && raw === null ? null : craftWins ? 'craft' : 'sell';
  const worth = verdict === null ? null : craftWins ? best!.perHerb : raw;
  const sold = rec?.soldPerDay ?? null;
  const listed = rec ? rec.qty : null;
  return {
    itemId, price: rec?.[ctx.basis] ?? null, raw, uses, best, verdict, worth, sold, listed,
    days: listed !== null && sold !== null && sold > 0 ? listed / sold : null,
  };
}
