// Pulls Forever alchemy recipes and the names/icons of every item they use from
// Umbral Market, and writes them to src/data. Data by Umbral Market
// (https://umbralmarket.com/forever).
import { writeFileSync } from 'node:fs';
import type { ItemInfo, Recipe } from '../src/data/types';

const API = 'https://umbralmarket.com/api/forever/v1';
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

interface RawRecipe {
  name: string;
  product: number;
  qty: number;
  reagents: [number, number][];
  skill: number | null;
  yellow: number | null;
  grey: number | null;
  spell: number;
  taught_by?: number[];
}

async function getJson<T>(url: string): Promise<T> {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`${res.status} ${url}`);
  return (await res.json()) as T;
}

function sortedObject<T>(entries: [number, T][]): Record<string, T> {
  return Object.fromEntries(entries.sort((a, b) => a[0] - b[0]).map(([k, v]) => [String(k), v]));
}

async function main() {
  const raw = await getJson<{ n: number; recipes: RawRecipe[] }>(`${API}/recipes?profession=alchemy`);
  console.log(`API reports ${raw.n} alchemy recipes`);
  const recipes: Recipe[] = raw.recipes
    .map((r) => ({
      id: r.spell,
      name: r.name,
      product: r.product,
      qty: r.qty,
      reagents: r.reagents.map(([itemId, count]) => ({ itemId, count })),
      skill: r.skill ?? null,
      yellow: r.yellow ?? null,
      grey: r.grey ?? null,
      recipeItems: r.taught_by ?? [],
    }))
    .sort((a, b) => a.name.localeCompare(b.name) || a.id - b.id);

  const ids = new Set<number>();
  for (const r of recipes) {
    ids.add(r.product);
    r.reagents.forEach((x) => ids.add(x.itemId));
    r.recipeItems.forEach((id) => ids.add(id));
  }

  const items: [number, ItemInfo][] = [];
  for (const id of [...ids].sort((a, b) => a - b)) {
    try {
      const { item } = await getJson<{ item: ItemInfo }>(`${API}/item/${id}?region=us`);
      items.push([id, { name: item.name, icon: item.icon, q: item.q, cls: item.cls ?? null, sub: item.sub ?? null }]);
    } catch (e) {
      console.warn(`could not resolve item ${id}: ${(e as Error).message}`);
      // Never-listed items are unknown to Umbral; a product can borrow its recipe's name.
      const byRecipe = recipes.find((r) => r.product === id);
      items.push([id, { name: byRecipe?.name ?? `Item ${id}`, icon: 'inv_misc_questionmark', q: 1, cls: null, sub: null }]);
    }
    await sleep(200);
  }

  writeFileSync('src/data/alchemy-recipes.json', JSON.stringify(recipes, null, 2) + '\n');
  writeFileSync('src/data/items.json', JSON.stringify(sortedObject(items), null, 2) + '\n');
  console.log(`wrote ${recipes.length} recipes, ${items.length} items`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
