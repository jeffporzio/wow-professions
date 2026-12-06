export type Region = 'us' | 'eu';
export type Faction = 'alliance' | 'horde' | 'neutral';
export type PriceBasis = 'mkt' | 'minp' | 'med';

export interface PriceRecord {
  minp: number | null;
  mkt: number | null;
  med: number | null;
  qty: number;
  n: number;
  soldPerDay: number | null;
}

export interface PriceSnapshot {
  houseId: number;
  /** Unix seconds of Blizzard's snapshot. */
  ts: number;
  prices: Map<number, PriceRecord>;
}

export interface House {
  id: number;
  region: Region;
  /** Umbral's ruleset letter (A, B, D, …): with faction, selects the house. */
  set: string;
  ruleset: string;
  label: string;
  faction: Faction;
}

export interface PriceSource {
  listHouses(region: Region): Promise<House[]>;
  getSnapshot(house: House): Promise<PriceSnapshot>;
}
