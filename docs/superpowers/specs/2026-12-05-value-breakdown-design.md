# Value Breakdown on the Recipe Page — Design

## Intent

Show where a potion's value comes from, so the user can see which steps are worth
doing themselves: **gathering vs buying** (what the herbs are worth on their own) and
**crafting vs selling raw** (what each crafting step adds on top of its inputs). The
model is BDOlytics' recipe page, with its ingredient tree beside the recipe.

## Goals

- On the recipe detail page, a **share bar** across the top: Herbs (gathered),
  Herbs (bought), Other materials, Vendor items, Crafting, AH cut, as % of the sale.
- An **ingredient tree** panel (right of the tables, BDOlytics-style): one node per
  item in the recipe, nested like the recipe's sub-crafts. Each node shows its
  market value, and for crafted nodes the value that step adds and its % of the
  total.

## Non-goals

- No breakdown columns in the recipe list (user chose the recipe page only).
- No gold-per-hour or time.

## Approaches

- A. Tree only: closest to BDOlytics; the herbs-vs-crafting totals are left to mental math.
- B. Share bar + table: shares at a glance; loses which branch value came from.
- **C. Both (chosen by the user):** the tree answers "where in the recipe", the bar
  answers "herbs vs crafting vs cut".

## The attribution model (builder: implement exactly)

Market-value attribution for the current number of crafts, independent of the Tax
toggles (which are about the user's own accounting, not where value comes from).

- **Leaf** = a reagent that is bought or owned, not crafted. Value = unit price
  (custom > vendor > AH, as in the money model) × needed.
- **Crafted node** = a reagent being crafted (sub-recipe). Market value = its AH price
  (or custom) × the units its sub-crafts produce (needed + leftover). **Step value
  added** = market value − sum of its children's values.
- **Final step** value added = product sale value − sum of top-level node values,
  where top-level crafted nodes count at price × needed (the leftover belongs to the
  intermediate step).
- **Gross total G** = product sale value (unit price × produced) + leftover units ×
  price. **AH cut** = G × cut, except Keep removes the product's part. The final
  step's value added is shown **after** the cut (sale value − cut − inputs), so:
  `cut + Σ step value added + Σ leaf values = G` always holds. Shares are % of G.
- **Categories** for the bar: leaf with item class Herb (Umbral `cls 7 / sub 9`) →
  Herbs; owned units → "gathered", bought units → "bought" (a leaf can split across
  both). Vendor-priced leaf → Vendor items. Any other leaf → Other materials. All
  step value added → Crafting (the tree shows it per step).
- **Negative steps** (a crafting step that loses value): shown in red in the tree;
  the bar draws only positive segments and adds a note "Crafting loses Xg".
- **Intermediate with no AH price:** its market value can't be known, so its step
  adds 0 and its value equals its inputs (the tree marks it "no market price").
- **Any unpriced leaf or product:** no breakdown; show "Breakdown needs prices for: …".

## Data change

`scripts/fetch-recipes.ts` also records `cls` and `sub` per item (from Umbral's
`/item`), so herbs can be recognized. Items Umbral doesn't know get `cls: null`
(treated as Other materials).

## UI

```
[■■■■■■ Herbs 39% ■■ Vendor 3% ■■■■■ Crafting 43% ■ AH cut 15%]   per craft: 1g 99s
┌ reagent / output tables (existing) ┐  ┌ Ingredient tree ───────────────────────┐
│                                    │  │ Greater Fire Prot. Potion  +66s  33%    │
│                                    │  │ ├ Elemental Fire  1g 13s   +18s   9%    │
│                                    │  │ │ └ Heart of Fire 95s  gathered  48%    │
│                                    │  │ ├ Dreamfoil  36s  herb           18%    │
│                                    │  │ └ Crystal Vial  5s  vendor        3%    │
└────────────────────────────────────┘  └────────────────────────────────────────┘
```

- Bar segments carry gold amount and % on hover; legend under the bar.
- Tree sits beside the tables on wide screens, below them on narrow ones.
- Tree updates live with Have, Craft, custom price, Keep and Crafts edits.

## Left to the builder

Colors (consistent with the dark theme, distinguishable categories), exact
tooltip text, tests: the pure `breakdown(result, ctx)` function gets unit tests for
the identity above, leftovers, negative steps, missing intermediate price, Keep, and
the gathered/bought split.
