# Value Breakdown on the Recipe Page — Design

## Intent

Show where a potion's value comes from, so the user can see which steps are worth
doing themselves: **gathering vs buying** (what the herbs are worth on their own) and
**crafting vs selling raw** (what each crafting step adds on top of its inputs). The
model is BDOlytics' recipe page, with its ingredient tree beside the recipe.

## Goals

- On the recipe detail page, a **share bar** across the top: Herbs (gathered),
  Herbs (bought), Other materials, Vendor items, Crafting, as % of what the sale nets
  you, with a headline "Crafting adds X" (profession value over selling the materials raw).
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

The framing is the user's cooking example: **what the materials are worth if you just
sold them** (opportunity cost) versus **what the profession adds** on top. A recipe
can be profitable only because its materials are valuable; this separates that from
value the craft itself creates.

Everything is valued **net**, i.e. what it would actually put in your pocket, using
the same rules as the money model:

- **Leaf** = a reagent that is bought or owned, not crafted. Value = unit price
  (custom > vendor > AH) × needed × (1 − cut) when the line's Tax box is on (the
  default); × 1 when Tax is off or for vendor items (vendor items can't be resold, so
  their value is their cost).
- **Crafted node** = a reagent being crafted. Net market value = its AH (or custom)
  price × the units its sub-crafts produce (needed + leftover) × (1 − cut). **Step
  value added** = net market value − sum of its children's values.
- **Final step** value added = net product value (sale × (1 − cut), or full sale with
  Keep) − sum of top-level node values, where top-level crafted nodes count at net
  price × needed (the leftover belongs to the intermediate step).
- **Identity:** `Σ leaf values + Σ step value added = net revenue N` (net product
  value + net leftover value). Shares are % of N. The AH cut is shown as a note next to
  the bar ("after 15% AH cut: −30s"), not as a segment.
- **Headline:** "Crafting adds X (Y%)" = Σ step value added: the gold the profession
  makes over selling the materials raw. "Materials" = Σ leaf values.
- **Categories** for the bar: leaf with item class Herb (Umbral `cls 7 / sub 9`) →
  Herbs; owned units → "gathered", bought units → "bought" (a leaf can split across
  both). Vendor-priced leaf → Vendor items. Any other leaf → Other materials. All
  step value added → Crafting (the tree shows it per step).
- **Negative steps** (crafting worth less than selling the inputs): red in the tree;
  the bar draws only positive segments and shows "Crafting loses Xg — selling the
  materials raw pays more".
- **Intermediate with no AH price:** its step adds 0 and its value equals its inputs
  (tree marks it "no market price").
- **Any unpriced leaf or product:** no breakdown; show "Breakdown needs prices for: …".

## Data change

`scripts/fetch-recipes.ts` also records `cls` and `sub` per item (from Umbral's
`/item`), so herbs can be recognized. Items Umbral doesn't know get `cls: null`
(treated as Other materials).

## UI

```
[■■■■■■■ Herbs 46% ■ Vendor 3% ■■■■■■■ Crafting 51% ]  Crafting adds 86s · after 15% AH cut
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
