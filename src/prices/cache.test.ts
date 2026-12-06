import { getSnapshotCached, loadCachedSnapshot, saveCachedSnapshot } from './cache';
import type { House, PriceSnapshot, PriceSource } from './types';

const house = (id: number): House => ({ id, region: 'us', set: 'B', ruleset: 'normal', label: 'PvE', faction: 'alliance' });

const T = 1_796_526_000;
const snapFor = (houseId: number, ts: number, mkt = 100): PriceSnapshot => ({
  houseId, ts, prices: new Map([[1, { minp: mkt, mkt, med: mkt, qty: 50, n: 5, soldPerDay: 1 }]]),
});

function source(result: PriceSnapshot | Error) {
  const calls: number[] = [];
  const src: PriceSource = {
    listHouses: async () => [],
    getSnapshot: async (h) => {
      calls.push(h.id);
      if (result instanceof Error) throw result;
      return result;
    },
  };
  return { src, calls };
}

beforeEach(() => localStorage.clear());

test('round-trips a snapshot through localStorage', () => {
  saveCachedSnapshot('us', snapFor(111, T));
  expect(loadCachedSnapshot('us', 111)!.prices.get(1)!.mkt).toBe(100);
  expect(loadCachedSnapshot('us', 112)).toBeNull();
});

test('corrupt cache reads as empty', () => {
  localStorage.setItem('snapshot:v3:us:111', '{not json');
  expect(loadCachedSnapshot('us', 111)).toBeNull();
});

test('uses fresh cache without fetching', async () => {
  saveCachedSnapshot('us', snapFor(111, T));
  const { src, calls } = source(snapFor(111, T + 3600, 200));
  const r = await getSnapshotCached(src, house(111), T + 1800);
  expect(calls).toHaveLength(0);
  expect(r).toMatchObject({ stale: false, error: null });
  expect(r.snapshot!.prices.get(1)!.mkt).toBe(100);
});

test('refetches after an hour and saves', async () => {
  saveCachedSnapshot('us', snapFor(111, T));
  const { src, calls } = source(snapFor(111, T + 3600, 200));
  const r = await getSnapshotCached(src, house(111), T + 3601);
  expect(calls).toEqual([111]);
  expect(r.snapshot!.prices.get(1)!.mkt).toBe(200);
  expect(loadCachedSnapshot('us', 111)!.ts).toBe(T + 3600);
});

test('force refetches', async () => {
  saveCachedSnapshot('us', snapFor(111, T));
  const { src, calls } = source(snapFor(111, T, 300));
  await getSnapshotCached(src, house(111), T + 10, true);
  expect(calls).toHaveLength(1);
});

test('network failure returns stale cache with error', async () => {
  saveCachedSnapshot('us', snapFor(111, T));
  const { src } = source(new Error('offline'));
  const r = await getSnapshotCached(src, house(111), T + 7200);
  expect(r.stale).toBe(true);
  expect(r.error).toBe('offline');
  expect(r.snapshot!.ts).toBe(T);
});

test("never returns another house's cache", async () => {
  saveCachedSnapshot('us', snapFor(111, T));
  const { src } = source(new Error('offline'));
  const r = await getSnapshotCached(src, house(114), T + 10);
  expect(r.snapshot).toBeNull();
});

test('failure with no cache returns null snapshot and error', async () => {
  const { src } = source(new Error('offline'));
  expect(await getSnapshotCached(src, house(111), T)).toEqual({ snapshot: null, stale: false, error: 'offline' });
});

test('cache key is versioned so pre-fix snapshots are ignored', () => {
  localStorage.setItem('snapshot:v2:111', JSON.stringify({ houseId: 111, ts: T, prices: [] }));
  localStorage.setItem('snapshot:111', JSON.stringify({ houseId: 111, ts: T, prices: [] }));
  expect(loadCachedSnapshot('us', 111)).toBeNull();
});

test('US and EU houses with the same id have separate caches', async () => {
  saveCachedSnapshot('us', snapFor(111, T, 100));
  expect(loadCachedSnapshot('eu', 111)).toBeNull();
  const { src, calls } = source(snapFor(111, T, 900));
  const r = await getSnapshotCached(src, { ...house(111), region: 'eu' }, T + 10);
  expect(calls).toEqual([111]);
  expect(r.snapshot!.prices.get(1)!.mkt).toBe(900);
  expect(loadCachedSnapshot('us', 111)!.prices.get(1)!.mkt).toBe(100);
});
