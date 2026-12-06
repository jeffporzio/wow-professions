# Value Breakdown Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add a share bar and an ingredient tree to the recipe page that separate what the materials would earn sold raw from what each crafting step adds.

**Architecture:** One pure function `breakdown()` in `src/calc/breakdown.ts` derives the attribution from the existing `CalcResult` (no second money model). Two presentational components render it on `RecipeDetail`. Item class (herb or not) is added to the generated item data.

**Tech Stack:** existing (React, TypeScript, Vitest).

**Spec:** `docs/superpowers/specs/2026-12-05-value-breakdown-design.md`

## Global Constraints

- All values net, per the spec: leaf = `unitPrice × needed × (tax ? 1 − cut : 1)`; vendor lines have `tax: false` already.
- Identity `Σ leaf values + Σ step value added = N` must hold (within 1c of rounding) whenever the breakdown is available.
- Herb = item `cls === 7 && sub === 9`.
- Missing price for a leaf, the product, or an owned intermediate ⇒ breakdown unavailable, listing the missing item ids. Never show zeros.
- No list-page changes.

## Review Focus

1. Recipes with leftovers (Fire Oil ×2, transmutes ×3): the identity still holds and the leftover's value sits in the intermediate step. Tested in Task 2.
2. Crafting that loses value: negative step shown red, bar shows the loss note, never a negative-width segment. Tested in Tasks 2–3.
3. Owned intermediate (Have on a craftable reagent): its owned units count as material, not crafting. Tested in Task 2.
4. Keep on the output: N uses the full sale, no cut. Tested in Task 2.
5. Prices missing: breakdown shows "Breakdown needs prices for: …" naming items. Tested in Task 3.

---

### Task 1: Item class data

**Files:** Modify `scripts/fetch-recipes.ts`, `src/data/types.ts`, `src/data/recipes.ts`; regenerate `src/data/items.json`. Test: `src/data/recipes.test.ts`.

**Interfaces:**
- Produces: `ItemInfo { name; icon; q; cls: number | null; sub: number | null }`; `isHerb(itemId: number, items?: Record<number, ItemInfo>): boolean` in `src/data/recipes.ts`.

- [ ] **Step 1: Failing test**
```ts
test('herbs are recognised from item class', () => {
  expect(isHerb(2447)).toBe(true);   // Peacebloom
  expect(isHerb(13463)).toBe(true);  // Dreamfoil
  expect(isHerb(3372)).toBe(false);  // Leaded Vial
  expect(isHerb(12359)).toBe(false); // Thorium Bar
});
```
- [ ] **Step 2:** `npx vitest run src/data` — Expected: FAIL.
- [ ] **Step 3:** Script stores `cls`/`sub` from `/item` (unknown items: `null`); run `npm run fetch-recipes`; add `isHerb`.
- [ ] **Step 4:** `npm test` — Expected: PASS. Commit `feat: record item class for herb detection`.

---

### Task 2: Breakdown model

**Files:** Create `src/calc/breakdown.ts`. Test: `src/calc/breakdown.test.ts`.

**Interfaces:**
- Consumes: `calculate`, `CalcResult`, `ReagentLine`, `CalcContext` (calc), `ItemInfo`, `isHerb` (Task 1).
- Produces:
```ts
type LeafKind = 'herb' | 'material' | 'vendor';
interface BreakdownNode {
  itemId: number;
  kind: 'product' | 'crafted' | 'leaf';
  qty: number;                 // units used (product: produced)
  value: number;               // net value this node contributes, incl. its subtree
  added: number | null;        // step value added (product/crafted), null for leaves
  leafKind: LeafKind | null;   // leaves and owned part of crafted nodes
  gathered: number;            // owned units
  noMarketPrice: boolean;
  children: BreakdownNode[];
}
type SegmentKey = 'herbGathered' | 'herbBought' | 'material' | 'vendor' | 'crafting';
interface Segment { key: SegmentKey; value: number; share: number }
type Breakdown =
  | { ok: true; root: BreakdownNode; net: number; materials: number; craftingAdded: number;
      cut: number; segments: Segment[] }
  | { ok: false; missing: number[] };
function breakdown(result: CalcResult, ctx: CalcContext, items?: Record<number, ItemInfo>): Breakdown
```

Rules (from the spec): leaf value per Global Constraints, split into gathered (owned) and bought units for the herb segments. Crafted line (`crafting && sub`): `netPrice = unitPrice × (1 − cut)`; owned part = `netPrice × owned` (counts as material/herb by class, gathered); step added = `netPrice × (bought + leftover) − Σ children values`; if `unitPrice` is null: added 0, `noMarketPrice`, and owned > 0 makes it missing. Product: `added = productNet − Σ top-level node values at netPrice × needed` (leaves at their value); `net = productNet + Σ leftover output totals`. `materials = Σ leaf-like values`; `craftingAdded = Σ added`; `cut` = gold the AH takes on the outputs (0 with Keep); segments are `material/vendor/herb*` sums plus `crafting = craftingAdded`, `share = value / net` (0 if net ≤ 0).

- [ ] **Step 1: Failing tests** (fixtures from `src/calc/fixtures.ts`; same `fx` and parent/sub recipes as `calculate.test.ts`):
```ts
const sum = (b) => b.materials + b.craftingAdded;
test('simple recipe: materials at net raw value, crafting is the rest', () => {
  const b = breakdown(calculate(fx, {}, ctx), ctx, items);  // 2×1000 herb, 500 material, 40 vial; sells 5000
  expect(b.ok && b.net).toBe(4750);
  expect(b.ok && b.materials).toBeCloseTo(2000*0.95 + 500*0.95 + 40);
  expect(b.ok && sum(b)).toBeCloseTo(4750);
});
test('gathered herbs split from bought', ...);          // have 1 of item 1 → herbGathered 950, herbBought 950
test('vendor items valued at cost, own segment', ...);
test('leftover value belongs to the intermediate step; identity holds', ...); // parent/sub fixture, craft forced
test('owned intermediate counts as material, not crafting', ...);
test('crafting that loses value is negative', ...);     // product priced below its materials
test('keep: net is the full sale, cut 0', ...);
test('intermediate without market price adds 0 and is flagged', ...);
test('missing leaf or product price: not ok, lists ids', ...);
test('tax off values that leaf at full price', ...);
```
- [ ] **Step 2:** `npx vitest run src/calc/breakdown` — Expected: FAIL.
- [ ] **Step 3:** Implement.
- [ ] **Step 4:** `npm test` — Expected: PASS. Commit `feat: value breakdown model`.

---

### Task 3: Share bar and ingredient tree

**Files:** Create `src/ui/ShareBar.tsx`, `src/ui/IngredientTree.tsx`; modify `src/pages/RecipeDetail.tsx`, `src/styles.css`. Test: `src/pages/RecipeDetail.test.tsx` (new `describe('value breakdown')`).

**Interfaces:** Consumes `breakdown`, `Breakdown`, `BreakdownNode` (Task 2).

- [ ] **Step 1: Failing tests** (fixture world in `src/test-utils.tsx`; give fixture items `cls/sub`, Peacebloom a herb):
```ts
test('headline shows what crafting adds and the share bar segments', ...);
  // Profitable Potion: net 950; herbs 190, vendor 40, crafting 720 → "Crafting adds 7s 20c"
test('tree lists product, reagents with value and share', ...);
test('gathered tag appears after entering Have', ...);
test('crafting loss shows red step and loss note, no negative segment', ...); // Losing Potion
test('nested crafted node with its own added value', ...);                    // Oil Flask
test('missing prices: "Breakdown needs prices for: Mystery Herb"', ...);      // Unlisted Potion
```
- [ ] **Step 2:** `npm test` — Expected: new tests FAIL.
- [ ] **Step 3:** Implement. `ShareBar`: segments with width ∝ value among positive segments, label + % on hover (`title`), legend below; headline "Crafting adds X (Y%)" and "after N% AH cut: −Z" note; loss note when `craftingAdded < 0`. `IngredientTree`: recursive list; each node shows icon, name, qty, value, % of net, and for product/crafted the step added (red if negative); tags `gathered`, `vendor`, `herb`, `no market price`. Layout: tree in a right column on wide screens (CSS grid, `min-width: 1000px`), below on narrow.
- [ ] **Step 4:** `npm test`, `npm run build` — Expected: PASS. Manual check in dev server on a recipe with sub-crafts. Commit `feat: value breakdown on recipe page`.
