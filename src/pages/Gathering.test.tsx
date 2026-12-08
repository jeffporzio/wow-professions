import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { fxItems, fxMarket, fxRecipes, renderWithMarket } from '../test-utils';
import { Gathering } from './Gathering';

const view = (m = fxMarket()) => renderWithMarket(<Gathering recipes={fxRecipes} items={fxItems} />, m);
const names = () => screen.getAllByTestId('herb-row').map((r) => r.querySelector('td')!.textContent);
const row = (n: string) => screen.getAllByTestId('herb-row').find((r) => r.textContent!.includes(n))!;

test('one row per herb, best worth first', () => {
  view();
  // Peacebloom: Fire Oil Test 2 × 300 × .95 = 570 per herb. Dreamfoil sells raw (950) over Losing Potion (600).
  expect(screen.getAllByTestId('herb-row')).toHaveLength(3);
  expect(within(row('Dreamfoil')).getByTestId('worth')).toHaveTextContent('9s 50c');
  expect(names()[0]).toContain('Dreamfoil');
});

test('gather X, buy Y → product, with profit per craft and per herb', () => {
  view();
  const r = row('Peacebloom');
  // Fire Oil Test (1 herb → 2 oils at 3s, 570 net) beats Profitable Potion ((950 − 40) / 2 = 455 per herb).
  expect(within(within(r).getByTestId('best-craft')).getByRole('link')).toHaveTextContent('Fire Oil Test');
  expect(within(r).getByTestId('buy')).toHaveTextContent('0c');
  expect(within(r).getByTestId('craft-profit')).toHaveTextContent('+5s 70c');
  expect(within(r).getByTestId('per-herb')).toHaveTextContent('+5s 70c');
  expect(within(r).getByTestId('raw')).toHaveTextContent('95c');
  expect(within(r).getByTestId('verdict')).toHaveTextContent('Craft');
  expect(within(r).getByTestId('uses').title).toBe('Fire Oil Test: 5s 70c per herb\nProfitable Potion: 4s 55c per herb');
});

test('sell raw when it beats every recipe', () => {
  view();
  expect(within(row('Dreamfoil')).getByTestId('verdict')).toHaveTextContent('Sell raw');
});

test('herb without a price is valued by crafting it', () => {
  view();
  const r = row('Mystery Herb');
  expect(within(r).getByTestId('raw')).toHaveTextContent('—');
  expect(within(r).getByTestId('verdict')).toHaveTextContent('Craft');
});

test('search and sort persist', async () => {
  const { unmount } = view();
  await userEvent.type(screen.getByPlaceholderText(/search herbs/i), 'dream');
  unmount();
  view();
  expect(screen.getAllByTestId('herb-row')).toHaveLength(1);
});
