import { loadOverrides, saveOverrides } from './overrides';

beforeEach(() => localStorage.clear());

test('overrides are per house and per recipe', () => {
  saveOverrides(111, 1, { crafts: 5, reagents: { 2447: { have: 3 } } });
  expect(loadOverrides(111, 1)).toEqual({ crafts: 5, reagents: { 2447: { have: 3 } } });
  expect(loadOverrides(117, 1)).toEqual({});
  expect(loadOverrides(111, 2)).toEqual({});
  expect(localStorage.getItem('overrides:111:1')).not.toBeNull();
});

test('corrupt overrides fall back to empty', () => {
  localStorage.setItem('overrides:111:1', '{oops');
  expect(loadOverrides(111, 1)).toEqual({});
  localStorage.setItem('overrides:111:1', '"a string"');
  expect(loadOverrides(111, 1)).toEqual({});
});
