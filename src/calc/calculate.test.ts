import { ahCutForFaction, calculate, depositRateFor } from './calculate';
import { context, rec, recipe, snap, without, withPrice } from './fixtures';

const fx = recipe(1000, 100, 1, [[1, 2], [2, 1], [3, 1]]);
const ctx = context([fx], snap({ 1: rec(1000, 500), 2: rec(500, 5), 100: rec(5000, 300) }), { 3: 40 });

describe('single recipe', () => {
  test('buy everything', () => {
    const r = calculate(fx, {}, ctx);
    expect(r.cost).toBe(2 * 1000 + 500 + 40);
    expect(r.ret).toBe(Math.round(5000 * 0.95));
    expect(r.profit).toBe(4750 - 2540);
  });

  test('tax checked values owned herbs at opportunity cost after cut', () => {
    const r = calculate(fx, { reagents: { 1: { have: 2, tax: true } } }, ctx);
    expect(r.reagents[0].total).toBe(Math.round(2 * 1000 * 0.95));
  });

  test('tax is off by default: owned valued at full price', () => {
    const r = calculate(fx, { reagents: { 1: { have: 2 } } }, ctx);
    expect(r.reagents[0].tax).toBe(false);
    expect(r.reagents[0].total).toBe(2000);
  });

  test('vendor line: no tax, owned at vendor price', () => {
    const l = calculate(fx, { reagents: { 3: { have: 1 } } }, ctx).reagents[2];
    expect(l.taxApplicable).toBe(false);
    expect(l.tax).toBe(false);
    expect(l.total).toBe(40);
    expect(l.source).toBe('vendor');
    expect(l.thin).toBe(false);
  });

  test('custom price beats vendor and AH, also for owned units', () => {
    const l = calculate(fx, { reagents: { 1: { have: 1, customPrice: 800 } } }, ctx).reagents[0];
    expect(l.source).toBe('custom');
    expect(l.total).toBe(800 + 800);
    const v = calculate(fx, { reagents: { 3: { customPrice: 10 } } }, ctx).reagents[2];
    expect(v.total).toBe(10);
  });

  test('keep output skips cut', () => {
    expect(calculate(fx, { output: { keep: true } }, ctx).ret).toBe(5000);
  });

  test('custom output price', () => {
    expect(calculate(fx, { output: { customPrice: 6000 } }, ctx).ret).toBe(5700);
  });

  test('crafts multiply', () => {
    const r = calculate(fx, { crafts: 3 }, ctx);
    expect(r.reagents[0].needed).toBe(6);
    expect(r.outputs[0].produced).toBe(3);
    expect(r.profitPerCraft).toBe(r.profit! / 3);
  });

  test('bad input clamps', () => {
    const r = calculate(fx, { crafts: -2, reagents: { 1: { have: 99 }, 2: { have: -1 } } }, ctx);
    expect(r.crafts).toBe(1);
    expect(r.reagents[0].owned).toBe(2);
    expect(r.reagents[1].owned).toBe(0);
    expect(calculate(fx, { crafts: 2.7 }, ctx).crafts).toBe(2);
    expect(calculate(fx, { crafts: NaN }, ctx).crafts).toBe(1);
  });

  test('missing price makes profit null, not 0', () => {
    const r = calculate(fx, {}, { ...ctx, snapshot: without(ctx.snapshot, 2) });
    expect(r.reagents[1].total).toBeNull();
    expect(r.reagents[1].source).toBe('none');
    expect(r.cost).toBeNull();
    expect(r.profit).toBeNull();
    expect(r.profitPerCraft).toBeNull();
    expect(r.reagents[1].thin).toBe(true);
  });

  test('missing product price makes profit null', () => {
    const r = calculate(fx, {}, { ...ctx, snapshot: without(ctx.snapshot, 100) });
    expect(r.ret).toBeNull();
    expect(r.profit).toBeNull();
    expect(r.outputs[0].thin).toBe(true);
  });

  test('thin market flagged below threshold', () => {
    const r = calculate(fx, {}, ctx);
    expect(r.reagents[1].thin).toBe(true);
    expect(r.reagents[0].thin).toBe(false);
  });

  test('price basis switches field', () => {
    const s = snap({ 1: rec(1000, 500, { minp: 900, med: 1100 }), 2: rec(500), 100: rec(5000) });
    expect(calculate(fx, {}, { ...ctx, snapshot: s, basis: 'minp' }).reagents[0].unitPrice).toBe(900);
    expect(calculate(fx, {}, { ...ctx, snapshot: s, basis: 'med' }).reagents[0].unitPrice).toBe(1100);
  });

  test('neutral house cut', () => {
    expect(ahCutForFaction('neutral')).toBe(0.15);
    expect(ahCutForFaction('horde')).toBe(0.05);
    expect(ahCutForFaction('alliance')).toBe(0.05);
    expect(calculate(fx, {}, { ...ctx, ahCut: 0.15 }).ret).toBe(Math.round(5000 * 0.85));
  });
});

describe('sub-recipes', () => {
  // Parent (makes 200) needs 3 × item 50; sub-recipe makes 2 × item 50 from 1 × item 60.
  const parent = recipe(2000, 200, 1, [[50, 3]]);
  const sub = recipe(2001, 50, 2, [[60, 1]]);
  const sctx = context([parent, sub], snap({ 50: rec(400), 60: rec(100), 200: rec(3000) }));

  test('rounds up sub-crafts and credits leftover', () => {
    const r = calculate(parent, { reagents: { 50: { craft: true } } }, sctx);
    const l = r.reagents[0];
    expect(l.craftable).toBe(true);
    expect(l.crafting).toBe(true);
    expect(l.sub!.crafts).toBe(2);
    expect(l.sub!.leftover).toBe(1);
    expect(l.sub!.lines[0].needed).toBe(2);
    expect(l.total).toBe(200);
    const left = r.outputs.find((o) => o.kind === 'leftover')!;
    expect(left.produced).toBe(1);
    expect(left.total).toBe(Math.round(400 * 0.95));
    expect(r.cost).toBe(200);
    expect(r.ret).toBe(Math.round(3000 * 0.95) + 380);
  });

  test('defaults to cheaper of craft vs buy', () => {
    expect(calculate(parent, {}, sctx).reagents[0].crafting).toBe(true);
    const pricey = withPrice(sctx, 60, 5000);
    const l = calculate(parent, {}, pricey).reagents[0];
    expect(l.crafting).toBe(false);
    expect(l.craftable).toBe(true);
    expect(l.total).toBe(1200);
    expect(calculate(parent, {}, pricey).outputs.some((o) => o.kind === 'leftover')).toBe(false);
  });

  test('craft override false forces buying', () => {
    expect(calculate(parent, { reagents: { 50: { craft: false } } }, sctx).reagents[0].crafting).toBe(false);
  });

  test('crafts when intermediate is not on the AH', () => {
    const r = calculate(parent, {}, { ...sctx, snapshot: without(sctx.snapshot, 50) });
    expect(r.reagents[0].crafting).toBe(true);
    expect(r.cost).toBe(200);
  });

  test('owned intermediate reduces sub-crafts', () => {
    const l = calculate(parent, { reagents: { 50: { have: 2, craft: true } } }, sctx).reagents[0];
    expect(l.sub!.crafts).toBe(1);
    expect(l.sub!.leftover).toBe(1);
    expect(l.total).toBe(2 * 400 + 100);
  });

  test('sub-recipe reagent overrides come from the same map', () => {
    const l = calculate(parent, { reagents: { 50: { craft: true }, 60: { have: 2 } } }, sctx).reagents[0];
    expect(l.sub!.lines[0].owned).toBe(2);
    expect(l.total).toBe(2 * 100);
  });

  test('missing leftover price does not null profit', () => {
    const r = calculate(parent, { reagents: { 50: { craft: true } } }, { ...sctx, snapshot: without(sctx.snapshot, 50) });
    const left = r.outputs.find((o) => o.kind === 'leftover')!;
    expect(left.total).toBe(0);
    expect(left.thin).toBe(true);
    expect(r.profit).not.toBeNull();
  });

  test('nothing to craft when all owned', () => {
    const l = calculate(parent, { reagents: { 50: { have: 3, craft: true } } }, sctx).reagents[0];
    expect(l.crafting).toBe(false);
    expect(l.sub).toBeNull();
  });

  test('cycle guard', () => {
    const a = recipe(3000, 70, 1, [[71, 1]]);
    const b = recipe(3001, 71, 1, [[70, 1]]);
    const c = context([a, b], snap({}));
    const r = calculate(a, { reagents: { 71: { craft: true }, 70: { craft: true } } }, c);
    expect(r.reagents[0].crafting).toBe(true);
    expect(r.reagents[0].sub!.lines[0].craftable).toBe(false);
    expect(r.profit).toBeNull();
  });
});

describe('selling: vendor floor and AH deposit', () => {
  // Product 100 sells for 50s on the AH; 300 listed, 100 sold a day.
  const sell = (extra: Parameters<typeof context>[3], prices = { 1: rec(1000), 2: rec(500), 100: rec(5000, 300) }) =>
    calculate(fx, {}, context([fx], snap(prices), { 3: 40 }, extra)).outputs[0];

  test('AH sale beats a low vendor price: sold on AH', () => {
    const o = sell({ sellPrices: { 100: 1000 } });
    expect(o.soldTo).toBe('ah');
    expect(o.vendorPrice).toBe(1000);
    expect(o.total).toBe(4750);
  });

  test('vendor price above the AH net: sold to vendor, no cut', () => {
    const o = sell({ sellPrices: { 100: 4900 } });
    expect(o.soldTo).toBe('vendor');
    expect(o.total).toBe(4900);
  });

  test('no AH price but a vendor price: profit uses the vendor price', () => {
    const r = calculate(fx, {}, context([fx], snap({ 1: rec(1000), 2: rec(500) }), { 3: 40 }, { sellPrices: { 100: 300 } }));
    expect(r.outputs[0].soldTo).toBe('vendor');
    expect(r.ret).toBe(300);
    expect(r.profit).toBe(300 - 2540);
  });

  test('expected deposit loss: relists = days to sell ÷ listing days − 1', () => {
    // 300 listed ÷ 30 a day = 10 days; 24h listings → 9 expected expiries.
    // Deposit per listing 60% of the 1000c vendor price = 600c → 5400c lost per unit.
    const o = sell({ sellPrices: { 100: 1000 }, depositRate: 0.6, listingHours: 24 },
      { 1: rec(1000), 2: rec(500), 100: rec(10000, 300, { soldPerDay: 30 }) });
    expect(o.deposit).toBe(5400);
    expect(o.soldTo).toBe('ah');
    expect(o.total).toBe(9500 - 5400);
  });

  test('fast sellers lose no deposit', () => {
    const o = sell({ sellPrices: { 100: 1000 }, depositRate: 0.6 }); // 300 listed, 100/day = 3 days < … still relists
    // 3 days on 24h listings = 2 expiries.
    expect(o.deposit).toBe(1200);
    const fast = sell({ sellPrices: { 100: 1000 }, depositRate: 0.6 },
      { 1: rec(1000), 2: rec(500), 100: rec(5000, 50, { soldPerDay: 100 }) });
    expect(fast.deposit).toBe(0);
  });

  test('deposit loss can make the vendor the better choice', () => {
    const o = sell({ sellPrices: { 100: 2000 }, depositRate: 0.6 },
      { 1: rec(1000), 2: rec(500), 100: rec(5000, 300, { soldPerDay: 30 }) });
    // AH: 4750 − 9 × 1200 < 2000 → vendor
    expect(o.soldTo).toBe('vendor');
    expect(o.deposit).toBe(0);
    expect(o.total).toBe(2000);
  });

  test('keep values at the higher of AH and vendor price, no cut or deposit', () => {
    const r = calculate(fx, { output: { keep: true } }, context([fx], snap({ 1: rec(1000), 2: rec(500), 100: rec(5000, 300) }), { 3: 40 }, { sellPrices: { 100: 6000 }, depositRate: 0.6 }));
    expect(r.outputs[0].soldTo).toBe('keep');
    expect(r.outputs[0].total).toBe(6000);
  });
});

test('deposit rate: Classic shares of vendor price per listing, 5× at neutral', () => {
  expect(depositRateFor('alliance', 2)).toBe(0.05);
  expect(depositRateFor('horde', 8)).toBe(0.2);
  expect(depositRateFor('alliance', 24)).toBe(0.6);
  expect(depositRateFor('neutral', 2)).toBeCloseTo(0.25);
});
