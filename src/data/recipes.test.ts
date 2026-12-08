import { isHerb, items, recipes, recipesByProduct, sellPrices, vendorPrices } from './recipes';

test('every recipe reagent and product has item info', () => {
  for (const r of recipes)
    for (const id of [r.product, ...r.reagents.map((x) => x.itemId)])
      expect(items[id], `item ${id} in ${r.name}`).toBeDefined();
});

test('recipe shape', () => {
  const gmp = recipes.find((r) => r.name === 'Greater Mana Potion')!;
  expect(gmp.product).toBe(6149);
  expect(gmp.qty).toBe(1);
  expect(gmp.reagents).toContainEqual({ itemId: 3372, count: 1 });
  expect(recipes.find((r) => r.name === 'Fire Oil')!.qty).toBe(2);
  expect(recipes.some((r) => r.skill === null)).toBe(true);
});

test('vendor prices refer to known items', () => {
  for (const id of Object.keys(vendorPrices)) expect(items[+id]).toBeDefined();
  expect(vendorPrices[3372]).toBeGreaterThan(0);
});

test('recipesByProduct indexes products', () => {
  expect(recipesByProduct.get(6149)!.name).toBe('Greater Mana Potion');
});

test('herbs are recognised from item class', () => {
  expect(isHerb(2447)).toBe(true);
  expect(isHerb(13463)).toBe(true);
  expect(isHerb(3372)).toBe(false);
  expect(isHerb(12359)).toBe(false);
});

test('known-bad wiki sell prices are dropped', () => {
  expect(sellPrices[2460]).toBeUndefined(); // Draught of Tongues
});
