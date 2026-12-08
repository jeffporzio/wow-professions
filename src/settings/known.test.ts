import { recipe } from '../calc/fixtures';
import { defaultKnown, isKnown, withKnown } from './known';

const trainer = { ...recipe(1, 100, 1, []), skill: 150, yellow: 165, grey: 185 };
const noLearn = { ...trainer, id: 2, skill: null };
const fromItem = { ...trainer, id: 3, skill: 50, recipeItems: [500] };

test('trainer recipes are known once your skill reaches the learn level', () => {
  expect(defaultKnown(trainer, 149)).toBe(false);
  expect(defaultKnown(trainer, 150)).toBe(true);
});

test('missing learn level falls back to yellow', () => {
  expect(defaultKnown(noLearn, 160)).toBe(false);
  expect(defaultKnown(noLearn, 165)).toBe(true);
});

test('recipes from an item, or no skill entered: not known', () => {
  expect(defaultKnown(fromItem, 300)).toBe(false);
  expect(defaultKnown(trainer, null)).toBe(false);
});

test('your choice overrides the default, and is dropped when it matches', () => {
  let s = { alchemySkill: 200, knownRecipes: {} as Record<number, boolean> };
  s = withKnown(s, fromItem, true);
  expect(isKnown(fromItem, s)).toBe(true);
  s = withKnown(s, trainer, false);
  expect(isKnown(trainer, s)).toBe(false);
  expect(s.knownRecipes).toEqual({ 1: false, 3: true });
  s = withKnown(s, trainer, true);
  expect(s.knownRecipes).toEqual({ 3: true });
});
