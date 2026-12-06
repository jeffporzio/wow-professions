// Vendor sell price of every recipe product, from warcraft.wiki.gg (CC BY-SA).
// The AH deposit is a share of it. Writes src/data/sell-prices.json keyed by item id.
import { readFileSync, writeFileSync } from 'node:fs';
import type { ItemInfo, Recipe } from '../src/data/types';
import { parseSellPrice } from '../src/data/wikiSource';
import { sleep, wikitext } from './wiki';

const recipes = JSON.parse(readFileSync('src/data/alchemy-recipes.json', 'utf8')) as Recipe[];
const items = JSON.parse(readFileSync('src/data/items.json', 'utf8')) as Record<string, ItemInfo>;

async function main() {
  const ids = [...new Set(recipes.map((r) => r.product))].sort((a, b) => a - b);
  const out: Record<string, number> = {};
  const missing: string[] = [];
  for (const id of ids) {
    const name = items[id]?.name;
    let price: number | null = null;
    if (name && !name.startsWith('Item ')) {
      try {
        const page = await wikitext(name);
        if (page) price = parseSellPrice(page.text, id);
      } catch (e) {
        console.warn(`${id} ${name}: ${(e as Error).message}`);
      }
      await sleep(400);
    }
    if (price === null) missing.push(`${id} ${name}`);
    else out[String(id)] = price;
  }
  writeFileSync('src/data/sell-prices.json', JSON.stringify(out, null, 2) + '\n');
  console.log(`wrote ${Object.keys(out).length} of ${ids.length} sell prices; missing:\n${missing.join('\n')}`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
