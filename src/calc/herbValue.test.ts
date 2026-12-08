import { context, recipe, rec, snap } from './fixtures';
import { herbValue } from './herbValue';

// Herb 1 sells for 1s. Potion A uses 2 herbs + a 40c vial and sells for 50s.
// Oil B uses 1 herb and sells for 50c. Potion C uses herb 1 and an unpriced reagent.
const A = { ...recipe(10, 100, 1, [[1, 2], [3372, 1]]), name: 'Potion A' };
const B = { ...recipe(11, 101, 1, [[1, 1]]), name: 'Oil B' };
const C = { ...recipe(12, 102, 1, [[1, 1], [9, 1]]), name: 'Potion C' };
const prices = { 1: rec(100), 100: rec(5000), 101: rec(50), 102: rec(9000) };
const ctx = context([A, B, C], snap(prices), { 3372: 40 });

test('raw value is the AH price after cut', () => {
  expect(herbValue(1, [], ctx).raw).toBe(95);
});

test('each use treats the herb as free and buys the rest', () => {
  const v = herbValue(1, [A, B, C], ctx);
  const a = v.uses.find((u) => u.recipe.name === 'Potion A')!;
  expect(a.buyCost).toBe(40);
  expect(a.profit).toBe(4750 - 40);
  expect(a.perHerb).toBe((4750 - 40) / 2);
});

test('uses sorted by value per herb, unvaluable last; best and verdict', () => {
  const v = herbValue(1, [B, C, A], ctx);
  expect(v.uses.map((u) => u.recipe.name)).toEqual(['Potion A', 'Oil B', 'Potion C']);
  expect(v.best?.recipe.name).toBe('Potion A');
  expect(v.verdict).toBe('craft');
  expect(v.worth).toBe(2355);
});

test('sell raw when no recipe beats it', () => {
  const v = herbValue(1, [B], ctx);
  expect(v.verdict).toBe('sell');
  expect(v.worth).toBe(95);
});

test('unpriced herb can still be valued by crafting it', () => {
  const v = herbValue(1, [A], context([A], snap({ 100: rec(5000) }), { 3372: 40 }));
  expect(v.raw).toBeNull();
  expect(v.verdict).toBe('craft');
});

test('nothing known: no verdict', () => {
  const v = herbValue(1, [C], context([C], snap({}), {}));
  expect(v.verdict).toBeNull();
  expect(v.worth).toBeNull();
});
