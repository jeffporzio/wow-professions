import type { RecipeOverrides } from '../calc/types';

/** houseKey is `<region>:<house id>`: US and EU reuse house ids. */
const key = (houseKey: string, spellId: number) => `overrides:${houseKey}:${spellId}`;

export function loadOverrides(houseKey: string, spellId: number): RecipeOverrides {
  try {
    const v = JSON.parse(localStorage.getItem(key(houseKey, spellId)) ?? '{}');
    return v && typeof v === 'object' && !Array.isArray(v) ? (v as RecipeOverrides) : {};
  } catch {
    return {};
  }
}

export function saveOverrides(houseKey: string, spellId: number, o: RecipeOverrides): void {
  try {
    if (Object.keys(o).length === 0) localStorage.removeItem(key(houseKey, spellId));
    else localStorage.setItem(key(houseKey, spellId), JSON.stringify(o));
  } catch {
    // ignore: overrides just won't persist
  }
}
