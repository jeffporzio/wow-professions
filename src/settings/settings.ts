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
  /** Your herbalism skill; hides herbs you can't pick yet. */
  herbalismSkill: number | null;
  /** Recipes you've marked known (true) or not (false), by spell id; others use the default. */
  knownRecipes: Record<number, boolean>;
}

export type ListingHours = 2 | 8 | 24;
export const LISTING_HOURS: ListingHours[] = [2, 8, 24];

export const DEFAULT_SETTINGS: Settings = { region: 'us', ruleset: 'normal', faction: 'alliance', basis: 'mkt', listingHours: 24, alchemySkill: null, herbalismSkill: null, knownRecipes: {},
};

const KEY = 'settings';
const REGIONS: Region[] = ['us', 'eu'];
const FACTIONS: Faction[] = ['alliance', 'horde', 'neutral'];
const BASES: PriceBasis[] = ['mkt', 'minp', 'med'];

function skillOrNull(v: unknown): number | null {
  return typeof v === 'number' && Number.isInteger(v) && v >= 1 && v <= 300 ? v : null;
}

function knownOrEmpty(v: unknown): Record<number, boolean> {
  if (!v || typeof v !== 'object') return {};
  return Object.fromEntries(
    Object.entries(v as Record<string, unknown>)
      .filter(([k, b]) => /^\d+$/.test(k) && typeof b === 'boolean')
      .map(([k, b]) => [Number(k), b as boolean]),
  );
}

export function loadSettings(): Settings {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) ?? 'null') as Partial<Settings> | null;
    if (!raw || typeof raw !== 'object') return DEFAULT_SETTINGS;
    return {
      region: REGIONS.includes(raw.region as Region) ? raw.region! : DEFAULT_SETTINGS.region,
      ruleset: typeof raw.ruleset === 'string' && raw.ruleset ? raw.ruleset : DEFAULT_SETTINGS.ruleset,
      faction: FACTIONS.includes(raw.faction as Faction) ? raw.faction! : DEFAULT_SETTINGS.faction,
      basis: BASES.includes(raw.basis as PriceBasis) ? raw.basis! : DEFAULT_SETTINGS.basis,
      alchemySkill: skillOrNull(raw.alchemySkill),
      herbalismSkill: skillOrNull(raw.herbalismSkill),
      knownRecipes: knownOrEmpty(raw.knownRecipes),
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
