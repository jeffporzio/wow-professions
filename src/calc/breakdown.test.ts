import type { ItemInfo } from '../data/types';
import { breakdown, type Breakdown } from './breakdown';
import { calculate } from './calculate';
import { context, rec, recipe, snap, without, withPrice } from './fixtures';

const herb = (name: string): ItemInfo => ({ name, icon: 'x', q: 1, cls: 7, sub: 9 });
const mat = (name: string): ItemInfo => ({ name, icon: 'x', q: 1, cls: 0, sub: 0 });
const items: Record<number, ItemInfo> = {
  1: herb('Herb A'), 2: mat('Ore B'), 3: mat('Vial'), 100: mat('Potion'),
  50: mat('Intermediate'), 60: herb('Herb C'), 200: mat('Flask'),
};

const fx = recipe(1000, 100, 1, [[1, 2], [2, 1], [3, 1]]);
const ctx = context([fx], snap({ 1: rec(1000, 500), 2: rec(500, 5), 100: rec(5000, 300) }), { 3: 40 });
const parent = recipe(2000, 200, 1, [[50, 3]]);
const sub = recipe(2001, 50, 2, [[60, 1]]);
const sctx = context([parent, sub], snap({ 50: rec(400), 60: rec(100), 200: rec(3000) }));

function ok(b: Breakdown) {
  if (!b.ok) throw new Error(`breakdown unavailable: ${b.missing}`);
  return b;
}
const seg = (b: ReturnType<typeof ok>, key: string) => b.segments.find((s) => s.key === key)?.value ?? 0;
const identity = (b: ReturnType<typeof ok>) => expect(b.materials + b.craftingAdded).toBeCloseTo(b.net, 0);

test('simple recipe: materials at net raw value, crafting is the rest', () => {
  const b = ok(breakdown(calculate(fx, {}, ctx), ctx, items));
  expect(b.net).toBe(4750);
  expect(b.materials).toBeCloseTo(1900 + 475 + 40);
  expect(b.craftingAdded).toBeCloseTo(4750 - 2415);
  expect(b.cut).toBe(250);
  expect(b.root.kind).toBe('product');
  expect(b.root.children.map((c) => c.kind)).toEqual(['leaf', 'leaf', 'leaf']);
  identity(b);
});

test('segment shares are of net and sum to 1', () => {
  const b = ok(breakdown(calculate(fx, {}, ctx), ctx, items));
  expect(seg(b, 'herbBought')).toBeCloseTo(1900);
  expect(seg(b, 'material')).toBeCloseTo(475);
  expect(seg(b, 'vendor')).toBe(40);
  expect(seg(b, 'crafting')).toBeCloseTo(2335);
  expect(b.segments.reduce((a, s) => a + s.share, 0)).toBeCloseTo(1);
});

test('gathered herbs split from bought', () => {
  const b = ok(breakdown(calculate(fx, { reagents: { 1: { have: 1 } } }, ctx), ctx, items));
  expect(seg(b, 'herbGathered')).toBeCloseTo(950);
  expect(seg(b, 'herbBought')).toBeCloseTo(950);
  expect(b.root.children[0].gathered).toBe(1);
});

test('vendor items valued at cost, own segment', () => {
  const b = ok(breakdown(calculate(fx, {}, ctx), ctx, items));
  expect(b.root.children[2]).toMatchObject({ leafKind: 'vendor', value: 40 });
});

test('leftover value belongs to the intermediate step; identity holds', () => {
  const b = ok(breakdown(calculate(parent, { reagents: { 50: { craft: true } } }, sctx), sctx, items));
  expect(b.net).toBe(2850 + 380);
  const node = b.root.children[0];
  expect(node.kind).toBe('crafted');
  expect(node.children[0].value).toBeCloseTo(190);
  expect(node.added).toBeCloseTo(380 * 4 - 190);
  expect(b.root.added).toBeCloseTo(2850 - 380 * 3);
  identity(b);
});

test('owned intermediate counts as material, not crafting', () => {
  const b = ok(breakdown(calculate(parent, { reagents: { 50: { have: 2, craft: true } } }, sctx), sctx, items));
  const node = b.root.children[0];
  expect(node.gathered).toBe(2);
  expect(node.added).toBeCloseTo(380 * 2 - 95);
  expect(seg(b, 'material')).toBeCloseTo(760);
  identity(b);
});

test('crafting that loses value is negative', () => {
  const c = withPrice(ctx, 100, 1000);
  const b = ok(breakdown(calculate(fx, {}, c), c, items));
  expect(b.craftingAdded).toBeCloseTo(950 - 2415);
  identity(b);
});

test('keep: net is the full sale, cut 0', () => {
  const b = ok(breakdown(calculate(fx, { output: { keep: true } }, ctx), ctx, items));
  expect(b.net).toBe(5000);
  expect(b.cut).toBe(0);
  identity(b);
});

test('intermediate without market price adds 0 and is flagged', () => {
  const c = { ...sctx, snapshot: without(sctx.snapshot, 50) };
  const b = ok(breakdown(calculate(parent, { reagents: { 50: { craft: true } } }, c), c, items));
  const node = b.root.children[0];
  expect(node.noMarketPrice).toBe(true);
  expect(node.added).toBe(0);
  expect(node.value).toBeCloseTo(190);
  expect(b.net).toBe(2850);
  identity(b);
});

test('missing leaf or product price: not ok, lists ids', () => {
  expect(breakdown(calculate(fx, {}, { ...ctx, snapshot: without(ctx.snapshot, 2) }), ctx, items)).toEqual({ ok: false, missing: [2] });
  const noProduct = { ...ctx, snapshot: without(ctx.snapshot, 100) };
  expect(breakdown(calculate(fx, {}, noProduct), noProduct, items)).toEqual({ ok: false, missing: [100] });
});

test('owned intermediate without a price is missing', () => {
  const c = { ...sctx, snapshot: without(sctx.snapshot, 50) };
  const b = breakdown(calculate(parent, { reagents: { 50: { have: 1, craft: true } } }, c), c, items);
  expect(b).toEqual({ ok: false, missing: [50] });
});

test('tax off values that leaf at full price', () => {
  const b = ok(breakdown(calculate(fx, { reagents: { 1: { tax: false } } }, ctx), ctx, items));
  expect(b.root.children[0].value).toBe(2000);
});

test('owned intermediate follows its Tax box', () => {
  const b = ok(breakdown(calculate(parent, { reagents: { 50: { have: 2, craft: true, tax: false } } }, sctx), sctx, items));
  expect(seg(b, 'material')).toBeCloseTo(800);
  identity(b);
});

test('deposit loss comes off net; cut only when sold on the AH', () => {
  const dctx = context([fx], snap({ 1: rec(1000, 500), 2: rec(500, 5), 100: rec(5000, 300, { soldPerDay: 100 }) }), { 3: 40 },
    { sellPrices: { 100: 1000 }, depositRate: 0.6 });
  const b = ok(breakdown(calculate(fx, {}, dctx), dctx, items));
  expect(b.deposit).toBe(1200); // 3 days on 24h listings: 2 expiries × 600c
  expect(b.net).toBe(4750 - 1200);
  expect(b.cut).toBe(250);
  identity(b);
});

test('sold to vendor: no cut, net is the vendor price', () => {
  const vctx = context([fx], snap({ 1: rec(1000, 500), 2: rec(500, 5) }), { 3: 40 }, { sellPrices: { 100: 4000 } });
  const b = ok(breakdown(calculate(fx, {}, vctx), vctx, items));
  expect(b.net).toBe(4000);
  expect(b.cut).toBe(0);
  identity(b);
});

test('leftover sold to a vendor is valued at the vendor price', () => {
  const lctx = context([parent, sub], snap({ 50: rec(400), 60: rec(100), 200: rec(3000) }), {}, { sellPrices: { 50: 390 } });
  const b = ok(breakdown(calculate(parent, { reagents: { 50: { craft: true } } }, lctx), lctx, items));
  // 3 needed, 2 per craft → 1 leftover, vendor 390 beats 400 × 0.95 = 380
  expect(b.net).toBe(Math.round(3000 * 0.95) + 390);
  identity(b);
});
