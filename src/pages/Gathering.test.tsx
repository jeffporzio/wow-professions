import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { DEFAULT_SETTINGS } from '../settings/settings';
import { fxItems, fxMarket, fxRecipes, renderWithMarket, renderWithSettings } from '../test-utils';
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
  expect(within(r).getByTestId('per-herb')).toHaveTextContent('5s 70c');
  expect(within(r).getByTestId('per-herb')).toHaveClass('best');
  expect(within(r).getByTestId('gain')).toHaveTextContent('+4s 75c');
  expect(within(r).getByTestId('raw')).toHaveTextContent('95c');
  expect(within(r).getByTestId('verdict')).toHaveTextContent('Craft');
  expect(within(r).getByTestId('uses').title).toBe('Fire Oil Test: 5s 70c per herb\nProfitable Potion: 4s 55c per herb');
});

test('sell raw when it beats every recipe', () => {
  view();
  const r = row('Dreamfoil');
  expect(within(r).getByTestId('verdict')).toHaveTextContent('Sell raw');
  expect(within(r).getByTestId('raw')).toHaveClass('best');
  // Losing Potion pays 6s at a vendor for one Dreamfoil worth 9s 50c raw.
  expect(within(r).getByTestId('per-herb')).toHaveTextContent('6s');
  expect(within(r).getByTestId('gain')).toHaveTextContent('-3s 50c');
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

test('every header lines up with its cell', () => {
  view();
  const heads = [...document.querySelectorAll('thead th')].map((t) => t.textContent!.replace(/[▼▲]/g, '').trim());
  const r = row('Peacebloom');
  const cell = (id: string) => [...(r as HTMLTableRowElement).cells].indexOf(within(r).getByTestId(id) as HTMLTableCellElement);
  expect(heads[cell('raw')]).toBe('Raw/herb');
  expect(heads[cell('per-herb')]).toBe('Craft/herb');
  expect(heads[cell('gain')]).toBe('Craft vs raw');
  expect(heads[cell('worth')]).toBe('Worth/herb');
  expect(heads[cell('craft-profit')]).toBe('Profit/craft');
  expect(heads[cell('buy')]).toBe('Buy');
  expect(heads[cell('uses')]).toBe('Used in');
});

test('only my recipes: best craft skips recipes you don\'t know', async () => {
  renderWithSettings(<Gathering recipes={fxRecipes} items={fxItems} />, { ...DEFAULT_SETTINGS, alchemySkill: 120, knownRecipes: { 1: true } });
  await userEvent.click(screen.getByLabelText(/only my recipes/i));
  // Known: Profitable Potion (ticked) and Fire Oil (trainer, learn 100).
  expect(within(within(row('Peacebloom')).getByTestId('best-craft')).getByRole('link')).toHaveTextContent('Fire Oil Test');
  // Dreamfoil's only recipe (Losing Potion) is unknown: no craft, sell raw.
  expect(within(row('Dreamfoil')).getByTestId('best-craft')).toHaveTextContent('—');
  expect(within(row('Dreamfoil')).getByTestId('verdict')).toHaveTextContent('Sell raw');
});

test('herbalism skill from settings hides herbs you can\'t pick', () => {
  renderWithSettings(<Gathering recipes={fxRecipes} items={fxItems} />, { ...DEFAULT_SETTINGS, herbalismSkill: 1 });
  expect(screen.getByRole('link', { name: 'Herbalism 1' })).toHaveAttribute('href', '/settings');
});
