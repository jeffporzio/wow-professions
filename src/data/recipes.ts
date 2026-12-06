import rawRecipes from './alchemy-recipes.json';
import rawItems from './items.json';
import rawVendor from './vendor-prices.json';
import type { ItemInfo, Recipe } from './types';

export const recipes: Recipe[] = rawRecipes as Recipe[];

export const recipesByProduct: Map<number, Recipe> = new Map();
for (const r of recipes) if (!recipesByProduct.has(r.product)) recipesByProduct.set(r.product, r);

export const items: Record<number, ItemInfo> = rawItems as Record<string, ItemInfo>;

/** NPC vendor buy prices in copper, by item id. */
export const vendorPrices: Record<number, number> = rawVendor as Record<string, number>;

export function iconUrl(icon: string): string {
  return `https://wow.zamimg.com/images/wow/icons/medium/${icon}.jpg`;
}

export function isHerb(itemId: number, itemTable: Record<number, ItemInfo> = items): boolean {
  const i = itemTable[itemId];
  return !!i && i.cls === 7 && i.sub === 9;
}

import sellPricesJson from './sell-prices.json';

/** What a vendor pays for each crafted item (copper), from warcraft.wiki.gg. */
export const sellPrices: Record<number, number> = Object.fromEntries(
  Object.entries(sellPricesJson as Record<string, number>).map(([k, v]) => [Number(k), v]),
);
