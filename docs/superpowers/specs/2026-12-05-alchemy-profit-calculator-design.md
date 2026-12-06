# Alchemy Profit Calculator (WoW: Forever) — MVP Design

## Intent

A profit calculator for WoW: Forever professions, modeled on BDOlytics' crafting
calculator for Black Desert. The user wants to know, for every alchemy recipe, whether
crafting it makes gold — whether they buy the herbs on the auction house or gathered
them themselves — with opportunity cost and auction house cut accounted for honestly.

MVP scope: **Alchemy and its herbs only.** Other professions come later on the same
foundation.

## Goals

- One sortable table of every Forever alchemy recipe with cost, sell price, profit,
  daily sales volume, and skill level, for the user's chosen auction house.
- A per-recipe detail page that works like BDOlytics' recipe page: per-reagent
  "I already have N", custom price, and Tax toggle; per-output custom price and Keep
  toggle; crafting cost and profit totals; expandable sub-recipes (craft vs buy).
- Prices accurate to the latest hourly Blizzard snapshot, with the snapshot time shown.

## Non-goals (MVP)

- Professions other than Alchemy.
- Profit per hour, energy, or any other BDO-specific mechanic.
- Our own price history, charts, alerts (comes with the backend, see Upgrade path).
- Accounts, cross-device sync, importing bags/bank from the game.
- Retail or other Classic versions. Forever only.

## Anti-goals

- **Wrong numbers.** A clean UI on inaccurate data is a failure. Every price shown must
  trace to a specific auction house snapshot; thin markets must be visibly flagged
  rather than silently trusted.
- A build so heavy that adding the backend later means a rewrite.

## Constraints

- **Game:** WoW: Forever (realmless Classic branch, launched 2026-11-04). Item ids are
  Forever's own; ids above 200,000 are Forever-new items. Classic Era/Retail ids must
  not be assumed valid.
- **Auction houses:** one per region × ruleset × faction (Alliance, Horde, neutral
  Blackwater). Prices differ per house; the user picks one.
- **Price data:** Umbral Market's free API (`https://umbralmarket.com/api/forever/v1/`),
  no key, CORS open (`Access-Control-Allow-Origin: *`), refreshed about hourly. Terms:
  a visible "Data by Umbral Market" link to `https://umbralmarket.com/forever` wherever
  prices are shown; do not re-publish the data as our own feed. Poll no more than once
  an hour per house.
- **Hosting:** static site on GitHub Pages from `jeffporzio/wow-professions`.

## Data sources (verified 2026-12-05)

- `GET /houses?region=us|eu` — rulesets ("sets" A/B/D/E…) with house ids per faction,
  scan timestamps, and listing counts. Each set carries its own `ruleset`
  (`pvp`/`normal`/`rp`/`rppvp`) and display `label` ("PvP", "PvE", "Roleplay",
  "Roleplay PvP"), so the dropdown is built from this response; no hand-kept mapping.
  Store the user's choice by `ruleset` key, not set letter. Sets with `empty: true`
  (e.g. "Reserved") are hidden.
- `GET /items?region=…&house=<id>` — every item on that house as compact rows. Fields:
  `id, name, q, icon, minp` (min buyout, copper), `mkt` (market price), `med` (median),
  `qty` (units listed), `n` (auctions), `chg24`, `sold_per_day`, `sale_rate`,
  `avg_sale`, plus snapshot `ts`.
- `GET /item/<id>?region=…` — one item's prices across every house in the region.
- `GET /recipes?profession=alchemy` — 196 alchemy recipes, each with `name`,
  `product` (item id), `qty` (units produced), `reagents` ([item id, count] pairs),
  `skill` (required), `grey`, `spell`, `recipe`, `taught_by`.

## Approaches considered

- **A. Static web page (chosen for MVP).** Browser fetches live prices from Umbral;
  recipes are a JSON file in the repo; settings live in localStorage; GitHub Pages
  hosting. Cheapest path to a working calculator. No own history; settings don't sync.
- **B. Small Python service + web page (chosen as the next step).** Hourly ingest of
  every house into our own store, history, alerts. Needs hosting, a database, upkeep
  before showing the first number.
- **C. Google Sheet over Umbral's CSV.** Fastest start, but sub-recipe expansion and
  the per-recipe detail page get unworkable.

The user picked **A for the MVP, with B planned as the upgrade.**

## Design

### Stack (builder's call, stated to the user)

React + TypeScript with Vite, deployed to GitHub Pages by a GitHub Actions workflow.

### Recipe data

- A script (`scripts/fetch-recipes`) pulls `/recipes?profession=alchemy` and writes
  `src/data/alchemy-recipes.json`, plus item names/icons for every product and reagent.
  The file is committed so the recipe list is stable and reviewable; re-running the
  script refreshes it.
- **Vendor reagents** (vials, and anything else sold by NPCs) are rarely on the AH.
  They come from a small hand-kept `src/data/vendor-prices.json` (item id → copper).
  A vendor price, when present, wins over the AH price for buying that reagent.
- A recipe whose reagent is itself the product of another alchemy recipe is linked as
  a sub-recipe automatically (e.g. a transmute product used in another recipe).

### Prices

- On load (and on a manual Refresh), fetch `/items` for the selected house and index by
  item id. Cache the response in memory and localStorage with its `ts`; don't refetch
  within the hour.
- **Price basis setting:** market (`mkt`, default), min buyout (`minp`), or median
  (`med`). One setting applies to all items.
- **Thin-market flag:** an item with no listings, or with few units listed (below a
  threshold, builder's call, e.g. `qty < 20`), shows a warning icon wherever its price
  is used. Missing prices show "—" and the recipe's profit shows as unknown, never 0.
- Show the snapshot time ("Prices from 14:00, 37 min ago") and the Umbral credit link
  in the page footer and on the detail page.

### Money model

All amounts in copper internally; displayed as g/s/c.

- **AH cut:** 5% at faction houses, 15% at the neutral Blackwater house, applied to
  sale proceeds. Deposits are ignored in MVP (builder's call: small and refunded on
  sale).
- **Reagent cost, per reagent line:**
  - `needed` = count × number of crafts.
  - `owned` = "I already have" quantity (default 0), capped at `needed`.
  - `bought` = `needed − owned`, valued at the buy price (vendor price, custom price,
    or AH price, in that order of precedence: custom > vendor > AH).
  - `owned` is valued at **opportunity cost**: what selling it raw would earn. With the
    line's **Tax** box checked (default) that is `price × (1 − AH cut)`; unchecked it is
    the full price. This is how gathered herbs are "not free".
  - A **custom price** replaces the market price for owned units too (the user is
    saying "this is what it's worth to me").
  - **Vendor reagents** (vials): owned units are valued at the vendor buy price —
    the cost of replacing them. No AH cut applies, so the Tax box is hidden on vendor
    lines. (Builder's call.)
  - Line total = bought cost + owned opportunity cost.
- **Output return, per output line:**
  - `produced` = recipe qty × number of crafts.
  - Sell value = `price × (1 − AH cut)`.
  - **Keep** box checked: valued at full price with no cut (the user is using them).
- **Crafting cost** = sum of reagent lines. **Return** = sum of output lines.
  **Profit** = return − cost. Shown as a total and per craft.
- **Sub-recipes:** a reagent that is itself craftable shows a "craft instead of buy"
  toggle. Default: whichever is cheaper at current prices. When crafting, its reagents
  roll up into the parent's reagent list (with their own owned/custom/Tax controls) and
  its cost replaces the bought cost. One level of nesting is enough for alchemy; the
  model should allow deeper.
- **Whole crafts only.** Crafts are always whole numbers, as in the game. When a
  sub-recipe makes more than the parent needs (e.g. needs 3, makes 2 per craft), round
  up to whole crafts (2 crafts → 4 units) and credit the leftover units to the return
  at sell value (price × (1 − AH cut)). The craft-vs-buy default compares on this
  basis. (Builder's call.)

### Pages

**Recipe list (home).**

```
[US ▾] [PvE ▾] [Alliance ▾]  Price: [Market ▾]   Search…        Prices from 14:00 ↻
Recipe              Reagents          Sell     Cost     Profit/craft  Sold/day  Skill
Major Mana Potion   🌿3 🌿2 🧪1        1g 62s   1g 10s   +44s          410       295
Flask of Titans     …                 …        …        …             …         300
…
                                        Data by Umbral Market
```

- Columns: recipe (icon + name), reagent icons with counts, sell price, cost, profit
  per craft (green/red), sold per day (of the product), required skill.
- Sorted by profit per craft by default; every column sortable. Text search by recipe
  or reagent name. Filter by skill range.
- List costs assume nothing owned, buy everything, cheapest of craft-vs-buy for
  sub-recipes. Personal overrides only apply on the detail page.

**Recipe detail.**

```
Major Mana Potion                         Crafts: [ 20 ]
Reagent           Need  Have  Price (custom)  Tax  Total
Dreamfoil          60    [40]   [ 45s ]        ☑   …
Icecap             40    [ 0]   [     ]        ☑   …
Crystal Vial       20    [ 0]   vendor 4s      –   …
Output            Qty   Price (custom)  Keep  Return
Major Mana Potion  20    [      ]        ☐     …
Crafting cost …   Return …   Profit … (… per craft)
```

- Number of crafts input (default 1).
- Per reagent: needed, "have" input, custom price input, Tax checkbox, line total,
  thin-market icon; craftable reagents expand into their own reagent rows.
- Per output: produced, custom price, Keep checkbox, return.
- Totals: crafting cost, return, profit total and per craft.
- Per-recipe overrides (have, custom prices, Tax/Keep, crafts) persist in localStorage
  per house.

### Settings (persisted in localStorage)

Region, ruleset, faction (→ house id), price basis. Defaults: US, PvE, Alliance,
market price.

### Upgrade path to B

All price access goes through one `PriceSource` interface (get snapshot for house →
map of item id → price record + timestamp). The MVP implementation calls Umbral from
the browser. The backend later becomes a second implementation behind the same
interface, adding history without touching the calculator or UI.

## Left to the builder

- Thin-market threshold and exact warning presentation.
- Visual styling (dark theme in the spirit of BDOlytics is fine).
- Test strategy; the money model must have unit tests covering owned/Tax/Keep/AH-cut
  and craft-vs-buy cases.
- How to populate `vendor-prices.json` (wiki values for vials etc.).
