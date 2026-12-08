import { render } from '@testing-library/react';
import { useState, type ReactElement } from 'react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { context, rec, recipe, snap } from './calc/fixtures';
import type { ItemInfo, Recipe } from './data/types';
import type { RecipeSource } from './data/wikiSource';
import type { PriceRecord } from './prices/types';
import { DEFAULT_SETTINGS, type Settings } from './settings/settings';
import { MarketContext, type MarketState } from './ui/market';

/** Fixture world: three potions plus an intermediate. Item ids are fixture-only. */
export const fxRecipes: Recipe[] = [
  { ...recipe(1, 100, 1, [[1, 2], [3372, 1]]), name: 'Profitable Potion', skill: 150 },
  { ...recipe(2, 101, 1, [[2, 1]]), name: 'Losing Potion', skill: null, yellow: 210, recipeItems: [500] },
  { ...recipe(3, 102, 1, [[9, 1]]), name: 'Unlisted Potion', skill: 50, recipeItems: [501] },
  { ...recipe(4, 103, 2, [[1, 1]]), name: 'Fire Oil Test', skill: 100 },
];

export const fxItems: Record<number, ItemInfo> = {
  1: { name: 'Peacebloom', icon: 'a', q: 1, cls: 7, sub: 9 },
  2: { name: 'Dreamfoil', icon: 'b', q: 1, cls: 7, sub: 9 },
  9: { name: 'Mystery Herb', icon: 'c', q: 1, cls: 7, sub: 9 },
  3372: { name: 'Leaded Vial', icon: 'd', q: 1, cls: 0, sub: 0 },
  100: { name: 'Profitable Potion', icon: 'e', q: 1, cls: 0, sub: 0 },
  101: { name: 'Losing Potion', icon: 'f', q: 1, cls: 0, sub: 0 },
  102: { name: 'Unlisted Potion', icon: 'g', q: 1, cls: 0, sub: 0 },
  103: { name: 'Fire Oil Test', icon: 'h', q: 1, cls: 0, sub: 0 },
  500: { name: 'Recipe: Losing Potion', icon: 'i', q: 1, cls: 9, sub: 6 },
  501: { name: 'Recipe: Unlisted Potion', icon: 'j', q: 2, cls: 9, sub: 6 },
};

/** Where the fixture recipe items come from. */
export const fxSources: Record<number, RecipeSource> = {
  500: { kind: 'vendor', text: 'Sold by Hagrus in Durotar for 20s.', url: 'https://warcraft.wiki.gg/wiki/Recipe:_Losing_Potion', forever: false },
  501: { kind: 'drop', text: 'World drop.', url: 'https://warcraft.wiki.gg/wiki/Recipe:_Unlisted_Potion', forever: true },
};

export const fxPrices: Record<number, PriceRecord> = {
  1: rec(100, 500),
  2: rec(1000, 5),
  100: rec(1000, 300, { soldPerDay: 50 }),
  101: rec(500, 300, { soldPerDay: 10 }),
  102: rec(800, 300),
  103: rec(300, 300),
  501: rec(25000, 3),
};

export function fxMarket(over: Partial<MarketState> = {}): MarketState {
  // Losing Potion fetches more from a vendor (6s) than on the AH (5s less cut).
  const ctx = context(fxRecipes, snap(fxPrices), { 3372: 40 }, { sellPrices: { 101: 600 }, depositRate: 0.6 });
  return {
    settings: DEFAULT_SETTINGS,
    setSettings: () => {},
    houses: [{ id: 111, region: 'us', set: 'B', ruleset: 'normal', label: 'PvE', faction: 'alliance' }],
    house: { id: 111, region: 'us', set: 'B', ruleset: 'normal', label: 'PvE', faction: 'alliance' },
    snapshot: ctx.snapshot,
    stale: false,
    error: null,
    loading: false,
    refresh: () => {},
    ctx,
    ...over,
  };
}

export function renderWithMarket(ui: ReactElement, market: MarketState = fxMarket(), path = '/', routePattern = '/') {
  return render(
    <MarketContext.Provider value={market}>
      <MemoryRouter initialEntries={[path]}>
        <Routes>
          <Route path={routePattern} element={ui} />
          <Route path="*" element={<div>other route</div>} />
        </Routes>
      </MemoryRouter>
    </MarketContext.Provider>,
  );
}

/** Like renderWithMarket, but settings changes take effect (for toggles and inputs that save to settings). */
export function renderWithSettings(ui: ReactElement, settings: Settings = DEFAULT_SETTINGS, path = '/', routePattern = '/') {
  function Stateful() {
    const [s, setS] = useState(settings);
    return (
      <MarketContext.Provider value={fxMarket({ settings: s, setSettings: setS })}>
        <MemoryRouter initialEntries={[path]}>
          <Routes>
            <Route path={routePattern} element={ui} />
            <Route path="*" element={<div>other route</div>} />
          </Routes>
        </MemoryRouter>
      </MarketContext.Provider>
    );
  }
  return render(<Stateful />);
}
