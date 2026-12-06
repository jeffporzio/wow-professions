import { formatCopper, parseCopper } from './format';

test('formats copper', () => {
  expect(formatCopper(0)).toBe('0c');
  expect(formatCopper(4403)).toBe('44s 3c');
  expect(formatCopper(16227)).toBe('1g 62s 27c');
  expect(formatCopper(10000)).toBe('1g');
  expect(formatCopper(-150)).toBe('-1s 50c');
  expect(formatCopper(null)).toBe('—');
});

test('parses copper input', () => {
  expect(parseCopper('1g 62s 27c')).toBe(16227);
  expect(parseCopper('45s')).toBe(4500);
  expect(parseCopper('1.5g')).toBe(15000);
  expect(parseCopper('120')).toBe(120);
  expect(parseCopper('')).toBeNull();
  expect(parseCopper('abc')).toBeNull();
  expect(parseCopper('-5s')).toBeNull();
});
