import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { ahCutForFaction } from '../calc/calculate';
import type { CalcContext } from '../calc/types';
import { recipesByProduct, vendorPrices } from '../data/recipes';
import { getSnapshotCached } from '../prices/cache';
import type { House, PriceSnapshot, PriceSource } from '../prices/types';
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
  };
}

export function MarketProvider({ children, source }: { children: ReactNode; source?: PriceSource }) {
  const src = useMemo(() => source ?? new UmbralPriceSource(), [source]);
  const [settings, setSettings] = useSettings();
  const [houses, setHouses] = useState<House[]>([]);
  const [snapshot, setSnapshot] = useState<PriceSnapshot | null>(null);
  const [stale, setStale] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [force, setForce] = useState(0);

  useEffect(() => {
    let live = true;
    src.listHouses(settings.region).then(
      (hs) => live && setHouses(hs),
      (e: Error) => live && (setError(e.message), setLoading(false)),
    );
    return () => {
      live = false;
    };
  }, [src, settings.region]);

  const house =
    houses.find((h) => h.ruleset === settings.ruleset && h.faction === settings.faction) ??
    houses.find((h) => h.faction === settings.faction) ??
    houses[0] ??
    null;

  useEffect(() => {
    if (!house) return;
    let live = true;
    setLoading(true);
    setSnapshot(null);
    getSnapshotCached(src, house, Date.now() / 1000, force > 0).then((r) => {
      if (!live) return;
      setSnapshot(r.snapshot);
      setStale(r.stale);
      setError(r.error);
      setLoading(false);
    });
    return () => {
      live = false;
    };
  }, [src, house?.id, force]); // eslint-disable-line react-hooks/exhaustive-deps

  const refresh = useCallback(() => setForce((n) => n + 1), []);
  const ctx = snapshot && house ? buildCalcContext(snapshot, house, settings) : null;

  return (
    <MarketContext.Provider
      value={{ settings, setSettings, houses, house, snapshot, stale, error, loading, refresh, ctx }}
    >
      {children}
    </MarketContext.Provider>
  );
}
