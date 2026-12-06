import type { RecipeOverrides } from '../calc/types';

const key = (houseId: number, spellId: number) => `overrides:${houseId}:${spellId}`;

export function loadOverrides(houseId: number, spellId: number): RecipeOverrides {
  try {
    const v = JSON.parse(localStorage.getItem(key(houseId, spellId)) ?? '{}');
    return v && typeof v === 'object' && !Array.isArray(v) ? (v as RecipeOverrides) : {};
  } catch {
    return {};
  }
}

export function saveOverrides(houseId: number, spellId: number, o: RecipeOverrides): void {
  try {
    if (Object.keys(o).length === 0) localStorage.removeItem(key(houseId, spellId));
    else localStorage.setItem(key(houseId, spellId), JSON.stringify(o));
  } catch {
    // ignore: overrides just won't persist
  }
}
