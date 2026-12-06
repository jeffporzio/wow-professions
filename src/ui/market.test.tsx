import { act, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { saveCachedSnapshot } from '../prices/cache';
import type { House, PriceSnapshot, PriceSource, Region } from '../prices/types';
import { MarketProvider, saveCachedHouses, useMarket } from './market';

const T = Math.floor(Date.now() / 1000) - 7200; // two hours old: always refetched
const H = (region: Region, id: number): House => ({ id, region, set: 'B', ruleset: 'normal', label: 'PvE', faction: 'alliance' });
const snap = (id: number, mkt: number): PriceSnapshot => ({
  houseId: id, ts: T, prices: new Map([[1, { minp: mkt, mkt, med: mkt, qty: 50, n: 5, soldPerDay: 1 }]]),
});

interface Deferred<T> { promise: Promise<T>; resolve: (v: T) => void; reject: (e: Error) => void }
function deferred<T>(): Deferred<T> {
  let resolve!: (v: T) => void;
  let reject!: (e: Error) => void;
  const promise = new Promise<T>((res, rej) => { resolve = res; reject = rej; });
  return { promise, resolve, reject };
}

function Probe() {
  const m = useMarket();
  return (
    <div>
      <span data-testid="house">{m.house ? `${m.house.region}:${m.house.id}` : 'none'}</span>
      <span data-testid="price">{m.snapshot?.prices.get(1)?.mkt ?? 'none'}</span>
      <span data-testid="stale">{String(m.stale)}</span>
      <span data-testid="error">{m.error ?? ''}</span>
      <button onClick={m.refresh}>refresh</button>
      <button onClick={() => m.setSettings({ ...m.settings, region: 'eu' })}>eu</button>
    </div>
  );
}

beforeEach(() => localStorage.clear());

test('Umbral fully down: cached houses and cached snapshot still show, marked stale', async () => {
  saveCachedHouses('us', [H('us', 111)]);
  saveCachedSnapshot('us', snap(111, 100));
  const src: PriceSource = {
    listHouses: () => Promise.reject(new Error('offline')),
    getSnapshot: () => Promise.reject(new Error('offline')),
  };
  render(<MarketProvider source={src}><Probe /></MarketProvider>);
  await waitFor(() => expect(screen.getByTestId('stale')).toHaveTextContent('true'));
  expect(screen.getByTestId('house')).toHaveTextContent('us:111');
  expect(screen.getByTestId('price')).toHaveTextContent('100');
  expect(screen.getByTestId('error')).toHaveTextContent('offline');
});

test('while a fetch is slow, the cached snapshot is shown instead of a blank table', async () => {
  saveCachedSnapshot('us', snap(111, 100));
  const pending = deferred<PriceSnapshot>();
  const src: PriceSource = { listHouses: async () => [H('us', 111)], getSnapshot: () => pending.promise };
  render(<MarketProvider source={src}><Probe /></MarketProvider>);
  await waitFor(() => expect(screen.getByTestId('price')).toHaveTextContent('100'));
  await act(async () => pending.resolve(snap(111, 200)));
  expect(screen.getByTestId('price')).toHaveTextContent('200');
});

test('refresh keeps current prices visible until the new snapshot arrives', async () => {
  let next = deferred<PriceSnapshot>();
  const src: PriceSource = { listHouses: async () => [H('us', 111)], getSnapshot: () => next.promise };
  render(<MarketProvider source={src}><Probe /></MarketProvider>);
  await act(async () => next.resolve(snap(111, 100)));
  await waitFor(() => expect(screen.getByTestId('price')).toHaveTextContent('100'));
  next = deferred<PriceSnapshot>();
  await userEvent.click(screen.getByText('refresh'));
  expect(screen.getByTestId('price')).toHaveTextContent('100');
  await act(async () => next.resolve(snap(111, 300)));
  expect(screen.getByTestId('price')).toHaveTextContent('300');
});

test("switching region never shows the old region's prices", async () => {
  const euHouses = deferred<House[]>();
  const src: PriceSource = {
    listHouses: (region) => (region === 'us' ? Promise.resolve([H('us', 111)]) : euHouses.promise),
    getSnapshot: async (h) => snap(h.id, h.region === 'us' ? 100 : 500),
  };
  render(<MarketProvider source={src}><Probe /></MarketProvider>);
  await waitFor(() => expect(screen.getByTestId('price')).toHaveTextContent('100'));
  await userEvent.click(screen.getByText('eu'));
  expect(screen.getByTestId('price')).toHaveTextContent('none');
  expect(screen.getByTestId('house')).toHaveTextContent('none');
  await act(async () => euHouses.resolve([H('eu', 111)]));
  await waitFor(() => expect(screen.getByTestId('price')).toHaveTextContent('500'));
  expect(screen.getByTestId('house')).toHaveTextContent('eu:111');
});
