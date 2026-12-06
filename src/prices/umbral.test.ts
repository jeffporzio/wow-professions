import houses from './__fixtures__/houses-us.json';
import items from './__fixtures__/items-111.json';
import type { House } from './types';
import { UmbralPriceSource } from './umbral';

const PVE_ALLIANCE: House = { id: 111, region: 'us', set: 'B', ruleset: 'normal', label: 'PvE', faction: 'alliance' };

function fakeFetch(map: Record<string, unknown>) {
  const calls: string[] = [];
  const fn = (async (url: string) => {
    calls.push(url);
    const key = Object.keys(map).find((k) => url.includes(k));
    if (!key) return new Response('{}', { status: 404 });
    return new Response(JSON.stringify(map[key]), { status: 200 });
  }) as unknown as typeof fetch;
  return { fn, calls };
}

test('lists houses with labels, hides empty sets', async () => {
  const { fn, calls } = fakeFetch({ '/houses': houses });
  const hs = await new UmbralPriceSource(fn).listHouses('us');
  expect(calls[0]).toBe('https://umbralmarket.com/api/forever/v1/houses?region=us');
  const pve = hs.find((h) => h.ruleset === 'normal' && h.faction === 'alliance')!;
  expect(pve).toEqual({ id: 111, region: 'us', set: 'B', ruleset: 'normal', label: 'PvE', faction: 'alliance' });
  expect(hs.find((h) => h.ruleset === 'normal' && h.faction === 'neutral')!.id).toBe(117);
  expect(hs.some((h) => h.label === 'Reserved')).toBe(false);
  expect(hs).toHaveLength(12);
});

test('maps item rows by field name', async () => {
  const { fn, calls } = fakeFetch({ '/items': items });
  const s = await new UmbralPriceSource(fn).getSnapshot(PVE_ALLIANCE);
  expect(calls[0]).toBe('https://umbralmarket.com/api/forever/v1/items?region=us&set=B&faction=alliance');
  expect(s.houseId).toBe(111);
  expect(s.ts).toBe(items.ts);
  expect(s.prices.get(2447)).toEqual({ minp: 48, mkt: 59, med: 68, qty: 6542, n: 246, soldPerDay: 3711.978 });
  expect(s.prices.size).toBe(5);
});

test('field order does not matter', async () => {
  const reordered = { ...items, fields: [...items.fields].reverse(), rows: items.rows.map((r) => [...r].reverse()) };
  const { fn } = fakeFetch({ '/items': reordered });
  const s = await new UmbralPriceSource(fn).getSnapshot(PVE_ALLIANCE);
  expect(s.prices.get(2447)!.mkt).toBe(59);
});

test('http error throws', async () => {
  const { fn } = fakeFetch({});
  await expect(new UmbralPriceSource(fn).getSnapshot(PVE_ALLIANCE)).rejects.toThrow();
});

test('rejects a response for a different house', async () => {
  const { fn } = fakeFetch({ '/items': items });
  const neutral: House = { ...PVE_ALLIANCE, id: 117, faction: 'neutral' };
  await expect(new UmbralPriceSource(fn).getSnapshot(neutral)).rejects.toThrow(/house/i);
});

test('a hanging request times out so the cache fallback can kick in', async () => {
  vi.useFakeTimers();
  try {
    const hang = ((_url: string, init?: RequestInit) =>
      new Promise((_resolve, reject) => {
        init?.signal?.addEventListener('abort', () => reject(new Error('aborted')));
      })) as unknown as typeof fetch;
    const p = new UmbralPriceSource(hang).getSnapshot(PVE_ALLIANCE);
    const check = expect(p).rejects.toThrow(/timed out/i);
    await vi.advanceTimersByTimeAsync(15_000);
    await check;
  } finally {
    vi.useRealTimers();
  }
});
