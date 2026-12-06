import { useCallback, useState } from 'react';
import type { Faction, PriceBasis, Region } from '../prices/types';

export interface Settings {
  region: Region;
  ruleset: string;
  faction: Faction;
  basis: PriceBasis;
  /** AH listing length; longer listings cost a larger deposit. */
  listingHours: ListingHours;
  /** Your alchemy skill, for skill-up colours; null until entered. */
  alchemySkill: number | null;
}

export type ListingHours = 2 | 8 | 24;
export const LISTING_HOURS: ListingHours[] = [2, 8, 24];

export const DEFAULT_SETTINGS: Settings = { region: 'us', ruleset: 'normal', faction: 'alliance', basis: 'mkt', listingHours: 24, alchemySkill: null };

const KEY = 'settings';
const REGIONS: Region[] = ['us', 'eu'];
const FACTIONS: Faction[] = ['alliance', 'horde', 'neutral'];
const BASES: PriceBasis[] = ['mkt', 'minp', 'med'];

export function loadSettings(): Settings {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) ?? 'null') as Partial<Settings> | null;
    if (!raw || typeof raw !== 'object') return DEFAULT_SETTINGS;
    return {
      region: REGIONS.includes(raw.region as Region) ? raw.region! : DEFAULT_SETTINGS.region,
      ruleset: typeof raw.ruleset === 'string' && raw.ruleset ? raw.ruleset : DEFAULT_SETTINGS.ruleset,
      faction: FACTIONS.includes(raw.faction as Faction) ? raw.faction! : DEFAULT_SETTINGS.faction,
      basis: BASES.includes(raw.basis as PriceBasis) ? raw.basis! : DEFAULT_SETTINGS.basis,
      alchemySkill: Number.isInteger(raw.alchemySkill) && raw.alchemySkill! >= 1 && raw.alchemySkill! <= 300 ? raw.alchemySkill! : null,
      listingHours: LISTING_HOURS.includes(raw.listingHours as ListingHours) ? raw.listingHours! : DEFAULT_SETTINGS.listingHours,
    };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

export function saveSettings(s: Settings): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(s));
  } catch {
    // ignore: settings just won't persist
  }
}

export function useSettings(): [Settings, (s: Settings) => void] {
  const [settings, set] = useState(loadSettings);
  const update = useCallback((s: Settings) => {
    saveSettings(s);
    set(s);
  }, []);
  return [settings, update];
}
