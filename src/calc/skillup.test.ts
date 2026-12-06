import { greenAt, skillColor, skillUpChance } from './skillup';
import { recipe } from './fixtures';

// Learn 235, yellow 250, grey 290 → green from 270.
const r = { ...recipe(1, 2, 1, []), skill: 235, yellow: 250, grey: 290 };

test('green starts halfway between yellow and grey', () => {
  expect(greenAt(r)).toBe(270);
});

test('colours by your skill', () => {
  expect(skillColor(r, 200)).toBe('red');
  expect(skillColor(r, 235)).toBe('orange');
  expect(skillColor(r, 249)).toBe('orange');
  expect(skillColor(r, 250)).toBe('yellow');
  expect(skillColor(r, 270)).toBe('green');
  expect(skillColor(r, 290)).toBe('grey');
});

test('unknown learn level is never red', () => {
  expect(skillColor({ ...r, skill: null }, 1)).toBe('orange');
});

test('chance: orange 100%, yellow/green fall linearly to 0 at grey', () => {
  expect(skillUpChance(r, 240)).toBe(1);
  expect(skillUpChance(r, 250)).toBe(1);
  expect(skillUpChance(r, 270)).toBeCloseTo(0.5);
  expect(skillUpChance(r, 280)).toBeCloseTo(0.25);
  expect(skillUpChance(r, 290)).toBe(0);
  expect(skillUpChance(r, 200)).toBe(0); // can't craft it yet
});

test('yellow equal to grey: orange then grey', () => {
  const lab = { ...r, skill: 300, yellow: 300, grey: 300 };
  expect(skillColor(lab, 300)).toBe('grey');
  expect(skillUpChance(lab, 300)).toBe(0);
});
