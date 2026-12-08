import type { Recipe } from '../data/types';
import type { Settings } from './settings';

/**
 * Whether you know a recipe when you haven't said: trainer recipes you're skilled enough
 * to train are assumed known; recipes taught by an item are not.
 */
export function defaultKnown(r: Recipe, skill: number | null): boolean {
  if (r.recipeItems.length > 0 || skill === null) return false;
  // Trainer data often lacks the learn level; yellow is a safe stand-in (it's never lower).
  const learn = r.skill ?? r.yellow;
  return learn === null || skill >= learn;
}

export function isKnown(r: Recipe, s: Pick<Settings, 'knownRecipes' | 'alchemySkill'>): boolean {
  return s.knownRecipes[r.id] ?? defaultKnown(r, s.alchemySkill);
}

/** Settings with the recipe marked known or not; drops the override when it matches the default. */
export function withKnown<S extends Pick<Settings, 'knownRecipes' | 'alchemySkill'>>(s: S, r: Recipe, known: boolean): S {
  const next = { ...s.knownRecipes };
  if (known === defaultKnown(r, s.alchemySkill)) delete next[r.id];
  else next[r.id] = known;
  return { ...s, knownRecipes: next };
}
