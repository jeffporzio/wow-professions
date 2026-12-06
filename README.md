# wow-professions

Profit calculator for **WoW: Forever** professions, in the spirit of BDOlytics'
crafting calculator. The MVP covers **Alchemy**: every recipe ranked by profit at
your auction house, plus a per-recipe page where you enter what you already have,
custom prices, Tax (opportunity cost after the AH cut) and Keep toggles, and choose
to craft or buy intermediate reagents.

## Develop

Requires Node.js 20+.

```sh
npm install
npm run dev            # http://localhost:5173/wow-professions/
npm test
npm run build
npm run fetch-recipes  # refresh src/data from Umbral Market
```

`src/data/vendor-prices.json` is hand-kept (NPC vendor buy prices in copper).

## How profit is calculated

- AH cut: 5% at Alliance/Horde houses, 15% at the neutral Blackwater house.
- Reagents you already have are valued at what they'd sell for (minus the cut when
  Tax is checked), so gathered herbs aren't free.
- Crafts are whole; leftover intermediates are credited at their sale value.
- A missing price shows as "—", never as zero.

Design: `docs/superpowers/specs/2026-12-05-alchemy-profit-calculator-design.md`

## Data

Prices: [Data by Umbral Market](https://umbralmarket.com/forever), refreshed hourly
from Blizzard's auction house snapshots.
