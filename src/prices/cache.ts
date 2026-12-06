import type { House, PriceRecord, PriceSnapshot, PriceSource, Region } from './types';

const MAX_AGE_S = 3600;
// US and EU reuse the same house ids, so the region is part of the key.
const key = (region: Region, houseId: number) => `snapshot:v3:${region}:${houseId}`;

export function loadCachedSnapshot(region: Region, houseId: number): PriceSnapshot | null {
  try {
    const raw = localStorage.getItem(key(region, houseId));
    if (!raw) return null;
    const parsed = JSON.parse(raw) as { houseId: number; ts: number; prices: [number, PriceRecord][] };
    if (parsed.houseId !== houseId || !Array.isArray(parsed.prices)) return null;
    return { houseId, ts: parsed.ts, prices: new Map(parsed.prices) };
  } catch {
    return null;
  }
}

export function saveCachedSnapshot(region: Region, s: PriceSnapshot): void {
  try {
    localStorage.setItem(key(region, s.houseId), JSON.stringify({ houseId: s.houseId, ts: s.ts, prices: [...s.prices] }));
  } catch {
    // Storage full or unavailable: the app still works from memory.
  }
}

export interface CachedResult {
  snapshot: PriceSnapshot | null;
  stale: boolean;
  error: string | null;
}

/**
 * Cached snapshot if Blizzard can't have published a newer one yet (snapshot under an
 * hour old), otherwise fetch. On failure, fall back to this house's cache of any age.
 */
export async function getSnapshotCached(
  src: PriceSource,
  house: House,
  now: number,
  force = false,
): Promise<CachedResult> {
  const cached = loadCachedSnapshot(house.region, house.id);
  if (cached && !force && now - cached.ts < MAX_AGE_S) return { snapshot: cached, stale: false, error: null };
  try {
    const fresh = await src.getSnapshot(house);
    saveCachedSnapshot(house.region, fresh);
    return { snapshot: fresh, stale: false, error: null };
  } catch (e) {
    const error = e instanceof Error ? e.message : String(e);
    return cached ? { snapshot: cached, stale: true, error } : { snapshot: null, stale: false, error };
  }
}
