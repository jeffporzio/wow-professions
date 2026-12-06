import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { ahCutForFaction, depositRateFor } from '../calc/calculate';
import type { CalcContext } from '../calc/types';
import { recipesByProduct, sellPrices, vendorPrices } from '../data/recipes';
import { getSnapshotCached, loadCachedSnapshot } from '../prices/cache';
import type { House, PriceSnapshot, PriceSource, Region } from '../prices/types';
import { UmbralPriceSource } from '../prices/umbral';
import { useSettings, type Settings } from '../settings/settings';

export const THIN_THRESHOLD = 20;

export interface MarketState {
  settings: Settings;
  setSettings: (s: Settings) => void;
  houses: House[];
  house: House | null;
  snapshot: PriceSnapshot | null;
  stale: boolean;
  error: string | null;
  loading: boolean;
  refresh: () => void;
  ctx: CalcContext | null;
}

export const MarketContext = createContext<MarketState | null>(null);

export function useMarket(): MarketState {
  const m = useContext(MarketContext);
  if (!m) throw new Error('useMarket outside MarketProvider');
  return m;
}

export function buildCalcContext(snapshot: PriceSnapshot, house: House, settings: Settings): CalcContext {
  return {
    recipesByProduct,
    snapshot,
    basis: settings.basis,
    vendorPrices,
    ahCut: ahCutForFaction(house.faction),
    thinThreshold: THIN_THRESHOLD,
    sellPrices,
    depositRate: depositRateFor(house.faction, settings.listingHours),
    listingHours: settings.listingHours,
  };
}

const housesKey = (region: Region) => `houses:${region}`;

export function loadCachedHouses(region: Region): House[] | null {
  try {
    const v = JSON.parse(localStorage.getItem(housesKey(region)) ?? 'null');
    return Array.isArray(v) && v.every((h) => h && h.region === region) ? (v as House[]) : null;
  } catch {
    return null;
  }
}

export function saveCachedHouses(region: Region, houses: House[]): void {
  try {
    localStorage.setItem(housesKey(region), JSON.stringify(houses));
  } catch {
    // ignore
  }
}

const houseKey = (h: House) => `${h.region}:${h.id}`;

export function MarketProvider({ children, source }: { children: ReactNode; source?: PriceSource }) {
  const src = useMemo(() => source ?? new UmbralPriceSource(), [source]);
  const [settings, setSettings] = useSettings();
  // Each piece of state remembers what it belongs to, so a region or house switch can
  // never show data from the previous selection while the new one loads.
  const [housesState, setHousesState] = useState<{ region: Region; list: House[] } | null>(null);
  const [housesError, setHousesError] = useState<string | null>(null);
  const [snap, setSnap] = useState<{ key: string; snapshot: PriceSnapshot | null; stale: boolean; error: string | null } | null>(null);
  const [loading, setLoading] = useState(true);
  const [force, setForce] = useState(0);

  useEffect(() => {
    let live = true;
    const region = settings.region;
    const cached = loadCachedHouses(region);
    setHousesState(cached ? { region, list: cached } : null);
    setHousesError(null);
    src.listHouses(region).then(
      (list) => {
        if (!live) return;
        saveCachedHouses(region, list);
        setHousesState({ region, list });
      },
      (e: Error) => {
        if (!live) return;
        setHousesError(e.message);
        if (!cached) setLoading(false);
      },
    );
    return () => {
      live = false;
    };
  }, [src, settings.region]);

  const houses = housesState?.region === settings.region ? housesState.list : [];
  const house =
    houses.find((h) => h.ruleset === settings.ruleset && h.faction === settings.faction) ??
    houses.find((h) => h.faction === settings.faction) ??
    houses[0] ??
    null;
  const key = house ? houseKey(house) : null;

  useEffect(() => {
    if (!house) return;
    let live = true;
    const k = houseKey(house);
    setLoading(true);
    // Show this house's cached prices (any age) right away; keep them on refresh.
    setSnap((cur) =>
      cur?.key === k ? cur : { key: k, snapshot: loadCachedSnapshot(house.region, house.id), stale: false, error: null },
    );
    getSnapshotCached(src, house, Date.now() / 1000, force > 0).then((r) => {
      if (!live) return;
      setSnap((cur) =>
        r.snapshot ? { key: k, ...r } : { key: k, snapshot: cur?.key === k ? cur.snapshot : null, stale: !!cur?.snapshot, error: r.error },
      );
      setLoading(false);
    });
    return () => {
      live = false;
    };
  }, [src, key, force]); // eslint-disable-line react-hooks/exhaustive-deps

  const refresh = useCallback(() => setForce((n) => n + 1), []);
  const current = snap && snap.key === key ? snap : null;
  const snapshot = current?.snapshot ?? null;
  const ctx = snapshot && house ? buildCalcContext(snapshot, house, settings) : null;
  const error = current?.error ?? housesError;
  const stale = !!snapshot && !!current?.stale;

  return (
    <MarketContext.Provider
      value={{ settings, setSettings, houses, house, snapshot, stale, error, loading, refresh, ctx }}
    >
      {children}
    </MarketContext.Provider>
  );
}
