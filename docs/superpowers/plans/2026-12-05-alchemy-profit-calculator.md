# Alchemy Profit Calculator Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A static web page that ranks every WoW: Forever alchemy recipe by profit at the user's auction house, with a BDOlytics-style per-recipe detail page.

**Architecture:** Vite + React SPA. Recipes and item names are a committed JSON snapshot produced by a script; live prices come from Umbral Market through a `PriceSource` interface (so a backend can replace it later). All money math lives in one pure module (`src/calc/`) with exhaustive unit tests; pages only render its results.

**Tech Stack:** Node 20+, Vite, React 18, TypeScript (strict), react-router (HashRouter, for GitHub Pages), Vitest + @testing-library/react + jsdom, tsx (for scripts), GitHub Actions → GitHub Pages.

**Spec:** `docs/superpowers/specs/2026-12-05-alchemy-profit-calculator-design.md`

## Global Constraints

- Forever only. Item ids are Forever's; never hard-code ids from Classic Era/Retail lists without checking them against Umbral `/search`.
- Price API base: `https://umbralmarket.com/api/forever/v1`. Poll at most once per hour per house.
- Every view that shows prices shows a visible link with text `Data by Umbral Market` to `https://umbralmarket.com/forever`.
- All money is integer copper internally; displayed as `Xg Ys Zc` (omit leading zero units, e.g. `44s 3c`, `0c` for zero, `-` prefix for negatives).
- AH cut: `0.05` at alliance/horde houses, `0.15` at neutral houses. Deposits ignored.
- Price precedence for an item: custom > vendor > AH (by selected basis).
- Missing price ⇒ value `null`, rendered `—`, never `0`. A null anywhere in a recipe makes its cost/return/profit `null`.
- Thin market: AH price record missing, or `qty < 20` ⇒ `thin: true`.
- Crafts are whole numbers; sub-recipe crafts round up; leftovers credited at `price × (1 − cut)`.
- Defaults: region `us`, ruleset `normal`, faction `alliance`, basis `mkt`, Tax checked, Keep unchecked, crafts `1`, have `0`.
- No profit/hour, no energy, nothing BDO-specific.

## Review Focus

1. **Missing prices** (product or a reagent not listed on the house): profit is `null`, shown `—`, sorted after every numeric row in either direction — never treated as 0 profit. Tested in Task 3 and Task 6.
2. **Recipes with `skill: null`** (trainer-taught; ~most of the list): show the `yellow` value in muted style instead of blank, and sort nulls last. Tested in Task 2 (data) and Task 6.
3. **Neutral Blackwater house:** 15% cut, not 5%. Tested in Task 3 and Task 5.
4. **Bad "have"/"crafts"/custom-price input** (blank, negative, decimal, larger than needed): have clamps to `0..needed`, crafts clamps to integer ≥ 1, blank custom price means "no override". Tested in Task 3 and Task 7.
5. **Umbral unreachable or slow:** show the last cached snapshot for that same house with its age and an error banner; never a blank table or zeros; never another house's cache. Tested in Task 5.

---

## File Structure

```
package.json, vite.config.ts, tsconfig.json, index.html
scripts/fetch-recipes.ts          # pulls recipes + item names → src/data/*.json
src/data/types.ts                 # Recipe, ItemInfo
src/data/alchemy-recipes.json     # generated, committed
src/data/items.json               # generated, committed: id → {name, icon, q}
src/data/vendor-prices.json       # hand-kept: id → copper
src/data/recipes.ts               # loads JSON → Recipe[], recipesByProduct
src/money/format.ts               # formatCopper, parseCopper
src/calc/types.ts                 # calc input/output types
src/calc/calculate.ts             # pure money model
src/prices/types.ts               # PriceRecord, PriceSnapshot, PriceSource, House
src/prices/umbral.ts              # UmbralPriceSource
src/prices/cache.ts               # localStorage snapshot cache
src/settings/settings.ts          # Settings type, load/save, useSettings hook
src/overrides/overrides.ts        # per-house per-recipe overrides, load/save
src/ui/App.tsx, Footer.tsx, HouseBar.tsx, ItemIcon.tsx, Money.tsx
src/pages/RecipeList.tsx
src/pages/RecipeDetail.tsx
.github/workflows/deploy.yml
tests mirror src: src/**/*.test.ts(x)
```

---

### Task 1: Scaffold and money formatting

**Files:**
- Create: `package.json`, `vite.config.ts`, `tsconfig.json`, `index.html`, `src/main.tsx`, `.gitignore`
- Create: `src/money/format.ts`
- Test: `src/money/format.test.ts`

**Interfaces:**
- Produces: `formatCopper(c: number | null): string`, `parseCopper(s: string): number | null`

- [ ] **Step 1: Scaffold** with `npm create vite@latest . -- --template react-ts`, add `vitest`, `jsdom`, `@testing-library/react`, `@testing-library/jest-dom`, `react-router-dom`, `tsx`. Set `vite.config.ts` `base: '/wow-professions/'` and `test: { environment: 'jsdom', setupFiles: [...] }`. Add scripts `test: vitest run`, `build: tsc -b && vite build`, `fetch-recipes: tsx scripts/fetch-recipes.ts`. `.gitignore` includes `node_modules`, `dist`.

- [ ] **Step 2: Write the failing tests**

```ts
test('formats copper', () => {
  expect(formatCopper(0)).toBe('0c');
  expect(formatCopper(4403)).toBe('44s 3c');
  expect(formatCopper(16227)).toBe('1g 62s 27c');
  expect(formatCopper(10000)).toBe('1g');
  expect(formatCopper(-150)).toBe('-1s 50c');
  expect(formatCopper(null)).toBe('—');
});
test('parses copper input', () => {
  expect(parseCopper('1g 62s 27c')).toBe(16227);
  expect(parseCopper('45s')).toBe(4500);
  expect(parseCopper('1.5g')).toBe(15000);
  expect(parseCopper('120')).toBe(120);        // bare number = copper
  expect(parseCopper('')).toBeNull();
  expect(parseCopper('abc')).toBeNull();
  expect(parseCopper('-5s')).toBeNull();       // negatives rejected
});
```

- [ ] **Step 3: Run** `npm test` — Expected: FAIL, module not found.
- [ ] **Step 4: Implement** both functions in `src/money/format.ts`. Rounding: `Math.round` to whole copper.
- [ ] **Step 5: Run** `npm test` — Expected: PASS. `npm run build` — Expected: succeeds.
- [ ] **Step 6: Commit** `feat: scaffold app and copper formatting`

---

### Task 2: Recipe and item data

**Files:**
- Create: `scripts/fetch-recipes.ts`, `src/data/types.ts`, `src/data/recipes.ts`
- Create (generated): `src/data/alchemy-recipes.json`, `src/data/items.json`
- Create: `src/data/vendor-prices.json`
- Test: `src/data/recipes.test.ts`

**Interfaces:**
- Produces:
  ```ts
  interface Reagent { itemId: number; count: number }
  interface Recipe { id: number /* spell id */; name: string; product: number; qty: number;
    reagents: Reagent[]; skill: number | null; yellow: number | null; grey: number | null }
  interface ItemInfo { name: string; icon: string; q: number }
  const recipes: Recipe[]
  const recipesByProduct: Map<number, Recipe>   // first recipe per product id
  const items: Record<number, ItemInfo>
  const vendorPrices: Record<number, number>    // copper
  function iconUrl(icon: string): string        // https://wow.zamimg.com/images/wow/icons/medium/<icon>.jpg
  ```

- [ ] **Step 1: Write `scripts/fetch-recipes.ts`.** GET `/recipes?profession=alchemy`; map each to `Recipe` (`id = spell`, `reagents` from `[id,count]` pairs, keep `skill/yellow/grey` as given, null allowed). Collect every product and reagent id; resolve each with GET `/item/{id}?region=us` → `item.{name, icon, q}`, sequentially with a 200 ms pause. An id that fails to resolve is written as `{ name: "Item <id>", icon: "inv_misc_questionmark", q: 1 }` and logged. Write both JSON files sorted by key, pretty-printed.
- [ ] **Step 2: Run** `npm run fetch-recipes` — Expected: `alchemy-recipes.json` with 196 recipes (or whatever `n` the API reports, logged), `items.json` with every referenced id.
- [ ] **Step 3: Write `vendor-prices.json`.** Look up on warcraft.wiki.gg each reagent in `items.json` that NPC vendors sell (at minimum Empty Vial, Leaded Vial, Crystal Vial; also any water/flux/etc. that appears). Confirm each id exists in `items.json`. Record buy price in copper.
- [ ] **Step 4: Write the failing tests**

```ts
test('every recipe reagent and product has item info', () => {
  for (const r of recipes) for (const id of [r.product, ...r.reagents.map(x => x.itemId)])
    expect(items[id], `item ${id} in ${r.name}`).toBeDefined();
});
test('recipe shape', () => {
  const gmp = recipes.find(r => r.name === 'Greater Mana Potion')!;
  expect(gmp.product).toBe(6149);
  expect(gmp.qty).toBe(1);
  expect(gmp.reagents).toContainEqual({ itemId: 3372, count: 1 }); // Leaded Vial
  expect(recipes.find(r => r.name === 'Fire Oil')!.qty).toBe(2);
  expect(recipes.some(r => r.skill === null)).toBe(true);           // nulls preserved
});
test('vendor prices refer to known items', () => {
  for (const id of Object.keys(vendorPrices)) expect(items[+id]).toBeDefined();
  expect(vendorPrices[3372]).toBeGreaterThan(0);
});
test('recipesByProduct indexes products', () => {
  expect(recipesByProduct.get(6149)!.name).toBe('Greater Mana Potion');
});
```

- [ ] **Step 5: Run** `npm test` — Expected: FAIL until `recipes.ts` exists.
- [ ] **Step 6: Implement** `src/data/recipes.ts` (imports the JSON; builds the map).
- [ ] **Step 7: Run** `npm test` — Expected: PASS.
- [ ] **Step 8: Commit** `feat: alchemy recipe and item data`

---

### Task 3: Money model — single recipe

**Files:**
- Create: `src/calc/types.ts`, `src/calc/calculate.ts`, `src/prices/types.ts` (types only)
- Test: `src/calc/calculate.test.ts`

**Interfaces:**
- Consumes: `Recipe`, `Reagent` (Task 2)
- Produces (`src/prices/types.ts`):
  ```ts
  type PriceBasis = 'mkt' | 'minp' | 'med';
  interface PriceRecord { minp: number | null; mkt: number | null; med: number | null;
    qty: number; n: number; soldPerDay: number | null }
  interface PriceSnapshot { houseId: number; ts: number /* unix s */; prices: Map<number, PriceRecord> }
  ```
- Produces (`src/calc/types.ts`):
  ```ts
  interface LineOverride { have?: number; customPrice?: number; tax?: boolean; craft?: boolean }
  interface RecipeOverrides { crafts?: number; reagents?: Record<number, LineOverride>;
    output?: { customPrice?: number; keep?: boolean } }
  interface CalcContext { recipesByProduct: Map<number, Recipe>; snapshot: PriceSnapshot;
    basis: PriceBasis; vendorPrices: Record<number, number>; ahCut: number; thinThreshold: number }
  type PriceSourceKind = 'custom' | 'vendor' | 'ah' | 'none';
  interface ReagentLine { itemId: number; needed: number; owned: number; bought: number;
    unitPrice: number | null; source: PriceSourceKind; tax: boolean; taxApplicable: boolean;
    thin: boolean; craftable: boolean; crafting: boolean; sub: SubCraft | null; total: number | null }
  interface SubCraft { recipe: Recipe; crafts: number; lines: ReagentLine[]; leftover: number }
  interface OutputLine { itemId: number; kind: 'product' | 'leftover'; produced: number;
    unitPrice: number | null; keep: boolean; thin: boolean; total: number | null }
  interface CalcResult { crafts: number; reagents: ReagentLine[]; outputs: OutputLine[];
    cost: number | null; ret: number | null; profit: number | null; profitPerCraft: number | null }
  function calculate(recipe: Recipe, o: RecipeOverrides, ctx: CalcContext): CalcResult
  function ahCutForFaction(faction: 'alliance' | 'horde' | 'neutral'): number  // 0.05 / 0.05 / 0.15
  ```

Rules this task implements (sub-recipes are Task 4; here every reagent is bought):
- `crafts` = max(1, floor(o.crafts ?? 1)). `needed = count × crafts`. `owned = clamp(floor(have ?? 0), 0, needed)`. `bought = needed − owned`.
- `unitPrice`: customPrice → vendor → AH record's `[basis]` → null; `source` accordingly.
- `taxApplicable = source !== 'vendor'`; `tax = taxApplicable && (override.tax ?? true)`.
- `total = bought × unitPrice + owned × unitPrice × (tax ? 1 − ahCut : 1)`, rounded; null if unitPrice null.
- `thin` = AH record missing or `qty < thinThreshold` (false for vendor/custom-priced lines).
- Product output: `produced = recipe.qty × crafts`; price custom → AH; `total = produced × price × (keep ? 1 : 1 − ahCut)`.
- `cost`/`ret` null if any line total null; `profit = ret − cost`; `profitPerCraft = round(profit / crafts)`.

- [ ] **Step 1: Write the failing tests.** Build a fixture recipe `{ product: 100, qty: 1, reagents: [{itemId: 1, count: 2}, {itemId: 2, count: 1}, {itemId: 3 /*vial*/, count: 1}] }`, snapshot prices `1: mkt 1000 qty 500`, `2: mkt 500 qty 5`, `100: mkt 5000 qty 300`, vendor `{3: 40}`, `ahCut 0.05`, `thinThreshold 20`.

```ts
test('buy everything', () => {
  const r = calculate(fx, {}, ctx);
  expect(r.cost).toBe(2*1000 + 500 + 40);            // 2540
  expect(r.ret).toBe(Math.round(5000 * 0.95));        // 4750
  expect(r.profit).toBe(4750 - 2540);
});
test('owned herbs valued at opportunity cost after cut', () => {
  const r = calculate(fx, { reagents: { 1: { have: 2 } } }, ctx);
  expect(r.reagents[0].total).toBe(Math.round(2 * 1000 * 0.95)); // 1900
});
test('tax unchecked values owned at full price', () => {
  const r = calculate(fx, { reagents: { 1: { have: 2, tax: false } } }, ctx);
  expect(r.reagents[0].total).toBe(2000);
});
test('vendor line: no tax, owned at vendor price', () => {
  const l = calculate(fx, { reagents: { 3: { have: 1 } } }, ctx).reagents[2];
  expect(l.taxApplicable).toBe(false); expect(l.total).toBe(40); expect(l.source).toBe('vendor');
});
test('custom price beats vendor and AH, also for owned units', () => {
  const l = calculate(fx, { reagents: { 1: { have: 1, customPrice: 800 } } }, ctx).reagents[0];
  expect(l.total).toBe(800 + Math.round(800 * 0.95));
});
test('keep output skips cut', () => {
  expect(calculate(fx, { output: { keep: true } }, ctx).ret).toBe(5000);
});
test('crafts multiply', () => {
  const r = calculate(fx, { crafts: 3 }, ctx);
  expect(r.reagents[0].needed).toBe(6); expect(r.profitPerCraft).toBe(r.profit! / 3);
});
test('bad input clamps', () => {
  const r = calculate(fx, { crafts: -2, reagents: { 1: { have: 99 }, 2: { have: -1 } } }, ctx);
  expect(r.crafts).toBe(1); expect(r.reagents[0].owned).toBe(2); expect(r.reagents[1].owned).toBe(0);
});
test('missing price makes profit null, not 0', () => {
  const r = calculate(fx, {}, { ...ctx, snapshot: without(ctx.snapshot, 2) });
  expect(r.reagents[1].total).toBeNull(); expect(r.cost).toBeNull(); expect(r.profit).toBeNull();
  expect(r.reagents[1].thin).toBe(true);
});
test('thin market flagged below threshold', () => {
  const r = calculate(fx, {}, ctx);
  expect(r.reagents[1].thin).toBe(true); expect(r.reagents[0].thin).toBe(false);
});
test('price basis switches field', () => { /* snapshot with minp ≠ mkt; basis 'minp' uses minp */ });
test('neutral house cut', () => {
  expect(ahCutForFaction('neutral')).toBe(0.15); expect(ahCutForFaction('horde')).toBe(0.05);
  expect(calculate(fx, {}, { ...ctx, ahCut: 0.15 }).ret).toBe(Math.round(5000 * 0.85));
});
```

- [ ] **Step 2: Run** `npx vitest run src/calc` — Expected: FAIL.
- [ ] **Step 3: Implement** `calculate` and `ahCutForFaction` per the rules above (sub-recipe fields: `craftable: false, crafting: false, sub: null` for now).
- [ ] **Step 4: Run** `npx vitest run src/calc` — Expected: PASS.
- [ ] **Step 5: Commit** `feat: money model for single recipes`

---

### Task 4: Money model — sub-recipes and leftovers

**Files:**
- Modify: `src/calc/calculate.ts`
- Test: `src/calc/calculate.test.ts` (add a `describe('sub-recipes')`)

**Interfaces:**
- Consumes/Produces: same types as Task 3; fills `craftable`, `crafting`, `sub`, and `kind: 'leftover'` outputs.

Rules:
- A reagent is `craftable` if `ctx.recipesByProduct` has its id (and it isn't an ancestor in the current chain — cycle guard; max depth 4).
- For a craftable line with `bought > 0`: `subCrafts = ceil(bought / sub.qty)`; compute sub-lines recursively with the sub-recipe's own reagent overrides taken from the same `o.reagents` map (keyed by item id); `leftover = subCrafts × sub.qty − bought`; `craftCost = sum(sub-line totals) − round(leftover × leftoverPrice × (1 − ahCut))` where leftoverPrice is the intermediate's AH price (if null, leftover credit is 0).
- `crafting` = `override.craft` if set; otherwise true iff buy cost is null or `craftCost < buy cost` (with craftCost non-null).
- When crafting: line total = owned opportunity cost + sub-line totals (leftover is NOT subtracted here); the leftover appears as an extra `OutputLine` `{ kind: 'leftover', produced: leftover, total: round(leftover × price × (1 − ahCut)) }` (keep is always false; null price ⇒ total 0 and `thin: true`, not null — the leftover is a bonus, it must not null out the profit).
- Net effect: profit with crafting = ret (incl. leftover credit) − cost.

- [ ] **Step 1: Write the failing tests.** Fixture: parent needs `{itemId: 50, count: 3}`; sub-recipe makes 50 with `qty: 2` from `{itemId: 60, count: 1}`; prices `50: mkt 400`, `60: mkt 100`, parent product `200: mkt 3000`.

```ts
test('rounds up sub-crafts and credits leftover', () => {
  const r = calculate(parent, { reagents: { 50: { craft: true } } }, ctx);
  const l = r.reagents[0];
  expect(l.sub!.crafts).toBe(2); expect(l.sub!.leftover).toBe(1);
  expect(l.total).toBe(200);                                // 2 × 100
  expect(r.outputs.find(o => o.kind === 'leftover')!.total).toBe(Math.round(400 * 0.95));
});
test('defaults to cheaper of craft vs buy', () => {
  expect(calculate(parent, {}, ctx).reagents[0].crafting).toBe(true);   // 200−380 < 1200
  const pricey = withPrice(ctx, 60, 5000);
  expect(calculate(parent, {}, pricey).reagents[0].crafting).toBe(false);
});
test('crafts when intermediate is not on the AH', () => {
  expect(calculate(parent, {}, without(ctx.snapshot, 50)).reagents[0].crafting).toBe(true);
});
test('owned intermediate reduces sub-crafts', () => {
  const l = calculate(parent, { reagents: { 50: { have: 2, craft: true } } }, ctx).reagents[0];
  expect(l.sub!.crafts).toBe(1); expect(l.sub!.leftover).toBe(1);
});
test('missing leftover price does not null profit', () => { /* 50 missing, craft forced */ });
test('cycle guard', () => { /* A needs B, B needs A: terminates, inner line not craftable */ });
```

- [ ] **Step 2: Run** `npx vitest run src/calc` — Expected: new tests FAIL.
- [ ] **Step 3: Implement** the rules.
- [ ] **Step 4: Run** `npx vitest run src/calc` — Expected: all PASS.
- [ ] **Step 5: Commit** `feat: sub-recipe craft-vs-buy with leftovers`

---

### Task 5: Price source, houses, cache

**Files:**
- Create: `src/prices/umbral.ts`, `src/prices/cache.ts`; extend `src/prices/types.ts`
- Test: `src/prices/umbral.test.ts`, `src/prices/cache.test.ts`

**Interfaces:**
- Produces:
  ```ts
  type Region = 'us' | 'eu'; type Faction = 'alliance' | 'horde' | 'neutral';
  interface House { id: number; region: Region; ruleset: string; label: string; faction: Faction }
  interface PriceSource {
    listHouses(region: Region): Promise<House[]>;
    getSnapshot(houseId: number, region: Region): Promise<PriceSnapshot>;
  }
  class UmbralPriceSource implements PriceSource { constructor(fetchFn = fetch) }
  const UMBRAL_HOME = 'https://umbralmarket.com/forever';
  // cache.ts
  function loadCachedSnapshot(houseId: number): PriceSnapshot | null;
  function saveCachedSnapshot(s: PriceSnapshot): void;
  async function getSnapshotCached(src: PriceSource, houseId: number, region: Region,
    now: number, force?: boolean): Promise<{ snapshot: PriceSnapshot | null; stale: boolean; error: string | null }>
  ```
- `listHouses`: from `/houses?region=`, skip sets with `empty: true`; one `House` per faction from `houses.{alliance,horde,neutral}`, with the set's `ruleset` and `label`.
- `getSnapshot`: from `/items?region=&house=`; map rows by the `fields` array (look columns up by name, don't hard-code indexes): `minp, mkt, med, qty, n, sold_per_day → soldPerDay`; `ts` from response.
- `getSnapshotCached`: cached snapshot for that `houseId` younger than 3600 s and not `force` ⇒ return it without fetching. Otherwise fetch; success ⇒ save + return. Failure ⇒ return cached (any age) with `stale: true` and the error message; no cache ⇒ `snapshot: null` + error. Store under key `snapshot:<houseId>` (Map serialized as entries array).

- [ ] **Step 1: Write the failing tests** with a fake `fetchFn` returning trimmed copies of the real responses (save small fixtures under `src/prices/__fixtures__/houses-us.json`, `items-111.json` — trim from live responses to ~5 rows).

```ts
test('lists houses with labels, hides empty sets', async () => {
  const hs = await src.listHouses('us');
  expect(hs.find(h => h.ruleset === 'normal' && h.faction === 'alliance')!.label).toBe('PvE');
  expect(hs.some(h => h.label === 'Reserved')).toBe(false);
});
test('maps item rows by field name', async () => {
  const s = await src.getSnapshot(111, 'us');
  expect(s.prices.get(<fixture id>)).toEqual({ minp: …, mkt: …, med: …, qty: …, n: …, soldPerDay: … });
});
test('uses fresh cache without fetching', …);
test('refetches after an hour', …);
test('force refetches', …);
test('network failure returns stale cache with error', …);   // Review Focus 5
test('never returns another house\'s cache', …);
test('failure with no cache returns null snapshot and error', …);
```

- [ ] **Step 2: Run** `npx vitest run src/prices` — Expected: FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run** `npx vitest run src/prices` — Expected: PASS.
- [ ] **Step 5: Commit** `feat: Umbral price source with hourly cache`

---

### Task 6: Settings, app shell, recipe list

**Files:**
- Create: `src/settings/settings.ts`, `src/ui/App.tsx`, `src/ui/HouseBar.tsx`, `src/ui/Footer.tsx`, `src/ui/ItemIcon.tsx`, `src/ui/Money.tsx`, `src/pages/RecipeList.tsx`; modify `src/main.tsx`
- Test: `src/settings/settings.test.ts`, `src/pages/RecipeList.test.tsx`

**Interfaces:**
- Consumes: `calculate`, `ahCutForFaction` (Tasks 3–4), `recipes`, `recipesByProduct`, `items`, `vendorPrices` (Task 2), `UmbralPriceSource`, `getSnapshotCached`, `House` (Task 5), `formatCopper` (Task 1)
- Produces:
  ```ts
  interface Settings { region: Region; ruleset: string; faction: Faction; basis: PriceBasis }
  const DEFAULT_SETTINGS: Settings  // us / normal / alliance / mkt
  function loadSettings(): Settings; function saveSettings(s: Settings): void
  function useSettings(): [Settings, (s: Settings) => void]
  // App provides via React context: { settings, house: House | null, snapshot, stale, error, refresh(), ctx: CalcContext | null }
  function useMarket(): MarketState
  const THIN_THRESHOLD = 20
  ```
- Routes (HashRouter): `/` → RecipeList, `/recipe/:spellId` → RecipeDetail (Task 7 fills it; stub here).

- [ ] **Step 1: Write the failing tests.**

```ts
test('settings default and round-trip', () => {
  localStorage.clear(); expect(loadSettings()).toEqual(DEFAULT_SETTINGS);
  saveSettings({ ...DEFAULT_SETTINGS, faction: 'neutral' });
  expect(loadSettings().faction).toBe('neutral');
});
test('corrupt settings fall back to defaults', () => { localStorage.setItem('settings', '{bad'); … });
// RecipeList rendered with a MarketState context built from fixtures:
test('sorts by profit per craft desc by default, null profit last', …);
test('clicking Profit header reverses, nulls stay last', …);
test('search matches recipe name and reagent name', …);
test('null skill shows yellow value muted', …);
test('thin-market icon on rows using thin prices', …);
test('shows Data by Umbral Market link and snapshot age', …);
test('row links to /recipe/<spell id>', …);
```

- [ ] **Step 2: Run** `npm test` — Expected: new tests FAIL.
- [ ] **Step 3: Implement.**
  - `HouseBar`: region / ruleset (from `listHouses`, labels from API) / faction selects, basis select, "Prices from HH:MM (N min ago)" and a Refresh button (`force`). Error banner when `error` set; "showing cached prices from …" when `stale`.
  - `RecipeList` columns: Recipe (icon + name), Reagents (icons × count), Sell (product unit price), Cost per craft, Profit/craft (green ≥ 0, red < 0), Sold/day (product `soldPerDay`), Skill (`skill` or muted `yellow`). Each row = `calculate(recipe, {}, ctx)`. Every column sortable; nulls last both directions. Search box (case-insensitive substring on recipe and reagent names). Skill min/max number inputs.
  - `Footer`: `<a href={UMBRAL_HOME}>Data by Umbral Market</a>`.
  - Loading state while first snapshot is fetched; `snapshot: null` + error ⇒ message, no table.
- [ ] **Step 4: Run** `npm test` and `npm run build` — Expected: PASS / succeeds.
- [ ] **Step 5: Manual check:** `npm run dev`, open the page, confirm real prices load for US PvE Alliance, switching to Neutral changes prices, sort/search work.
- [ ] **Step 6: Commit** `feat: recipe list with house selection`

---

### Task 7: Recipe detail with persisted overrides

**Files:**
- Create: `src/overrides/overrides.ts`, `src/pages/RecipeDetail.tsx`
- Test: `src/overrides/overrides.test.ts`, `src/pages/RecipeDetail.test.tsx`

**Interfaces:**
- Consumes: `useMarket`, `calculate`, `RecipeOverrides`, `parseCopper`, `formatCopper`
- Produces:
  ```ts
  function loadOverrides(houseId: number, spellId: number): RecipeOverrides
  function saveOverrides(houseId: number, spellId: number, o: RecipeOverrides): void
  // key: `overrides:<houseId>:<spellId>`
  ```

- [ ] **Step 1: Write the failing tests.**

```ts
test('overrides are per house and per recipe', …);
test('corrupt overrides fall back to empty', …);
// RecipeDetail with fixture market:
test('renders reagent rows with need/have/price/tax/total and output row', …);
test('typing have recomputes totals and persists', …);
test('crafts input: blank or 0 treated as 1, decimals floored', …);
test('custom price "45s" applies; clearing it reverts to market', …);
test('vendor line hides Tax checkbox and shows "vendor"', …);
test('craftable reagent shows Craft toggle and nested rows when crafting', …);
test('leftover output row appears with its credit', …);
test('profit total and per craft shown; null shows —', …);
test('unknown spell id shows not-found with link home', …);
```

- [ ] **Step 2: Run** `npm test` — Expected: FAIL.
- [ ] **Step 3: Implement.** Layout per spec mock: header (icon, name, Crafts input), reagent table (Reagent, Need, Have, Price [placeholder = current market/vendor price, value = custom], Tax, Total, thin icon), nested indented rows under a crafting reagent, output table (Output, Qty, Price, Keep, Return; leftover rows labeled "leftover"), totals bar (Crafting cost, Return, Profit, Profit/craft), snapshot time + Umbral link, "Reset" button clearing this recipe's overrides. Every input change → `saveOverrides`.
- [ ] **Step 4: Run** `npm test` and `npm run build` — Expected: PASS / succeeds.
- [ ] **Step 5: Manual check** in `npm run dev`: open Major Mana Potion, enter have values, toggle Tax/Keep, reload — values persist; switch house — fresh overrides.
- [ ] **Step 6: Commit** `feat: recipe detail page with overrides`

---

### Task 8: Deploy to GitHub Pages

**Files:**
- Create: `.github/workflows/deploy.yml`, `README.md` (replace)

- [ ] **Step 1: Write workflow:** on push to `main`: checkout, setup-node 20, `npm ci`, `npm test`, `npm run build`, `actions/upload-pages-artifact` (path `dist`), `actions/deploy-pages`. Permissions `pages: write`, `id-token: write`.
- [ ] **Step 2: README:** what it is, `npm install`, `npm run dev`, `npm test`, `npm run fetch-recipes` to refresh recipe data, data credit to Umbral Market with link.
- [ ] **Step 3: Enable Pages** with source "GitHub Actions": `gh api -X POST repos/jeffporzio/wow-professions/pages -f build_type=workflow` (if the repo is private and Pages is unavailable on the plan, stop and tell the user — making the repo public is their call).
- [ ] **Step 4: Commit and push** `ci: deploy to GitHub Pages`; watch the run with `gh run watch`. Expected: success; site loads at `https://jeffporzio.github.io/wow-professions/` with live prices.
