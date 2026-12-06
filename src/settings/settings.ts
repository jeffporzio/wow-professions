import { useCallback, useState } from 'react';
import type { Faction, PriceBasis, Region } from '../prices/types';

export interface Settings {
  region: Region;
  ruleset: string;
  faction: Faction;
  basis: PriceBasis;
}

export const DEFAULT_SETTINGS: Settings = { region: 'us', ruleset: 'normal', faction: 'alliance', basis: 'mkt' };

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
