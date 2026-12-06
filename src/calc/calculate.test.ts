import { ahCutForFaction, calculate } from './calculate';
import { context, rec, recipe, snap, without } from './fixtures';

const fx = recipe(1000, 100, 1, [[1, 2], [2, 1], [3, 1]]);
const ctx = context([fx], snap({ 1: rec(1000, 500), 2: rec(500, 5), 100: rec(5000, 300) }), { 3: 40 });

describe('single recipe', () => {
  test('buy everything', () => {
    const r = calculate(fx, {}, ctx);
    expect(r.cost).toBe(2 * 1000 + 500 + 40);
    expect(r.ret).toBe(Math.round(5000 * 0.95));
    expect(r.profit).toBe(4750 - 2540);
  });

  test('owned herbs valued at opportunity cost after cut', () => {
    const r = calculate(fx, { reagents: { 1: { have: 2 } } }, ctx);
    expect(r.reagents[0].total).toBe(Math.round(2 * 1000 * 0.95));
  });

  test('tax unchecked values owned at full price', () => {
    const r = calculate(fx, { reagents: { 1: { have: 2, tax: false } } }, ctx);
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
    expect(l.total).toBe(800 + Math.round(800 * 0.95));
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
