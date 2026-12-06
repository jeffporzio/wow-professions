import { loadOverrides, saveOverrides } from './overrides';

beforeEach(() => localStorage.clear());

test('overrides are per house and per recipe', () => {
  saveOverrides('us:111', 1, { crafts: 5, reagents: { 2447: { have: 3 } } });
  expect(loadOverrides('us:111', 1)).toEqual({ crafts: 5, reagents: { 2447: { have: 3 } } });
  expect(loadOverrides('us:117', 1)).toEqual({});
  expect(loadOverrides('us:111', 2)).toEqual({});
  expect(localStorage.getItem('overrides:us:111:1')).not.toBeNull();
  expect(loadOverrides('eu:111', 1)).toEqual({});
});

test('corrupt overrides fall back to empty', () => {
  localStorage.setItem('overrides:us:111:1', '{oops');
  expect(loadOverrides('us:111', 1)).toEqual({});
  localStorage.setItem('overrides:us:111:1', '"a string"');
  expect(loadOverrides('us:111', 1)).toEqual({});
});
