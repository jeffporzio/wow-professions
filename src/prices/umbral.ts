import type { Faction, House, PriceRecord, PriceSnapshot, PriceSource, Region } from './types';

export const UMBRAL_API = 'https://umbralmarket.com/api/forever/v1';
export const UMBRAL_HOME = 'https://umbralmarket.com/forever';
const TIMEOUT_MS = 15_000;

interface HousesResponse {
  sets: { set: string; ruleset: string | null; label: string; empty: boolean; houses: Record<Faction, number> }[];
}

interface ItemsResponse {
  house: number;
  ts: number;
  fields: string[];
  rows: (string | number | null)[][];
}

const FACTIONS: Faction[] = ['alliance', 'horde', 'neutral'];

export class UmbralPriceSource implements PriceSource {
  private readonly fetchFn: typeof fetch;

  constructor(fetchFn: typeof fetch = (...a) => fetch(...a)) {
    this.fetchFn = fetchFn;
  }

  private async getJson<T>(path: string): Promise<T> {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), TIMEOUT_MS);
    let res: Response;
    try {
      res = await this.fetchFn(`${UMBRAL_API}${path}`, { signal: ctrl.signal });
    } catch (e) {
      if (ctrl.signal.aborted) throw new Error('Umbral Market timed out');
      throw e;
    } finally {
      clearTimeout(timer);
    }
    if (!res.ok) throw new Error(`Umbral Market returned ${res.status}`);
    return (await res.json()) as T;
  }

  async listHouses(region: Region): Promise<House[]> {
    const data = await this.getJson<HousesResponse>(`/houses?region=${region}`);
    return data.sets
      .filter((s) => !s.empty && s.ruleset)
      .flatMap((s) =>
        FACTIONS.filter((f) => s.houses[f] !== undefined).map((faction) => ({
          id: s.houses[faction],
          region,
          set: s.set,
          ruleset: s.ruleset!,
          label: s.label,
          faction,
        })),
      );
  }

  async getSnapshot(house: House): Promise<PriceSnapshot> {
    const data = await this.getJson<ItemsResponse>(`/items?region=${house.region}&set=${house.set}&faction=${house.faction}`);
    // Umbral ignores unknown parameters and falls back to a default house: never show those prices as this house's.
    if (data.house !== house.id) throw new Error(`Umbral Market returned house ${data.house}, expected ${house.id}`);
    const col = (name: string) => {
      const i = data.fields.indexOf(name);
      if (i < 0) throw new Error(`Umbral Market response is missing field "${name}"`);
      return i;
    };
    const [id, minp, mkt, med, qty, n, spd] = ['id', 'minp', 'mkt', 'med', 'qty', 'n', 'sold_per_day'].map(col);
    const num = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? v : null);
    const prices = new Map<number, PriceRecord>();
    for (const row of data.rows) {
      const itemId = num(row[id]);
      if (itemId === null) continue;
      prices.set(itemId, {
        minp: num(row[minp]),
        mkt: num(row[mkt]),
        med: num(row[med]),
        qty: num(row[qty]) ?? 0,
        n: num(row[n]) ?? 0,
        soldPerDay: num(row[spd]),
      });
    }
    return { houseId: house.id, ts: data.ts, prices };
  }
}
