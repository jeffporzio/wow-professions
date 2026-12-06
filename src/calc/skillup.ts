import type { Recipe } from '../data/types';

/** Classic skill-up colours: red = can't learn yet, orange always, yellow/green sometimes, grey never. */
export type SkillColor = 'red' | 'orange' | 'yellow' | 'green' | 'grey';

/** Green starts halfway between yellow and grey. */
export function greenAt(r: Recipe): number | null {
  return r.yellow === null || r.grey === null ? null : Math.floor((r.yellow + r.grey) / 2);
}

export function skillColor(r: Recipe, skill: number): SkillColor {
  if (r.skill !== null && skill < r.skill) return 'red';
  if (r.grey !== null && skill >= r.grey) return 'grey';
  if (r.yellow === null || skill < r.yellow) return 'orange';
  const green = greenAt(r);
  return green !== null && skill >= green ? 'green' : 'yellow';
}

/**
 * Chance one craft gives a skill point: 100% while orange, then falling linearly from
 * yellow to 0 at grey, the usual Classic formula (grey − skill) ÷ (grey − yellow).
 */
export function skillUpChance(r: Recipe, skill: number): number {
  const color = skillColor(r, skill);
  if (color === 'red' || color === 'grey') return 0;
  if (color === 'orange' || r.grey === null || r.yellow === null || r.grey === r.yellow) return 1;
  return Math.min(1, Math.max(0, (r.grey - skill) / (r.grey - r.yellow)));
}
