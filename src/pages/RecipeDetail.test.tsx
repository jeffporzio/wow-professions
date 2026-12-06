import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { loadOverrides } from '../overrides/overrides';
import { fxItems, fxMarket, fxRecipes, renderWithMarket } from '../test-utils';
import { RecipeDetail } from './RecipeDetail';

const oilFlask = { ...fxRecipes[0], id: 5, name: 'Oil Flask', product: 100, reagents: [{ itemId: 103, count: 1 }] };
const all = [...fxRecipes, oilFlask];
const view = (id: number, market = fxMarket()) =>
  renderWithMarket(<RecipeDetail recipes={all} items={fxItems} />, market, `/recipe/${id}`, '/recipe/:spellId');
const row = (name: string) => screen.getByTestId(`reagent-${name}`);
const total = (label: string) => screen.getByTestId(`total-${label}`);

beforeEach(() => localStorage.clear());

test('renders reagent rows with need/have/price/tax/total and output row', () => {
  view(1);
  expect(screen.getByRole('heading', { name: 'Profitable Potion' })).toBeInTheDocument();
  const herb = row('Peacebloom');
  expect(within(herb).getByTestId('need')).toHaveTextContent('2');
  expect(within(herb).getByLabelText('Have Peacebloom')).toHaveValue(0);
  expect(within(herb).getByLabelText('Tax Peacebloom')).toBeChecked();
  expect(within(herb).getByTestId('line-total')).toHaveTextContent('2s');
  expect(screen.getByTestId('output-Profitable Potion')).toHaveTextContent('9s 50c');
  expect(total('cost')).toHaveTextContent('2s 40c');
  expect(total('profit')).toHaveTextContent('+7s 10c');
  expect(total('per-craft')).toHaveTextContent('+7s 10c');
});

test('typing have recomputes totals and persists', async () => {
  view(1);
  await userEvent.type(screen.getByLabelText('Have Peacebloom'), '{backspace}2');
  expect(within(row('Peacebloom')).getByTestId('line-total')).toHaveTextContent('1s 90c');
  expect(loadOverrides('us:111', 1).reagents?.[1]?.have).toBe(2);
});

test('unchecking tax values owned herbs at full price', async () => {
  view(1);
  await userEvent.type(screen.getByLabelText('Have Peacebloom'), '{backspace}2');
  await userEvent.click(screen.getByLabelText('Tax Peacebloom'));
  expect(within(row('Peacebloom')).getByTestId('line-total')).toHaveTextContent('2s');
});

test('crafts input: blank or 0 treated as 1, decimals floored', async () => {
  view(1);
  const crafts = screen.getByLabelText('Crafts');
  await userEvent.clear(crafts);
  await userEvent.type(crafts, '3');
  expect(within(row('Peacebloom')).getByTestId('need')).toHaveTextContent('6');
  await userEvent.clear(crafts);
  expect(within(row('Peacebloom')).getByTestId('need')).toHaveTextContent('2');
  await userEvent.type(crafts, '0');
  expect(within(row('Peacebloom')).getByTestId('need')).toHaveTextContent('2');
  await userEvent.clear(crafts);
  await userEvent.type(crafts, '2.9');
  expect(within(row('Peacebloom')).getByTestId('need')).toHaveTextContent('4');
});

test('custom price "45s" applies; clearing it reverts to market', async () => {
  view(1);
  const price = screen.getByLabelText('Price Peacebloom');
  await userEvent.type(price, '45s');
  expect(within(row('Peacebloom')).getByTestId('line-total')).toHaveTextContent('90s');
  await userEvent.clear(price);
  expect(within(row('Peacebloom')).getByTestId('line-total')).toHaveTextContent('2s');
});

test('vendor line hides Tax checkbox and shows "vendor"', () => {
  view(1);
  const vial = row('Leaded Vial');
  expect(within(vial).queryByLabelText('Tax Leaded Vial')).toBeNull();
  expect(vial).toHaveTextContent(/vendor/i);
});

test('keep output skips the cut', async () => {
  view(1);
  await userEvent.click(screen.getByLabelText('Keep Profitable Potion'));
  expect(screen.getByTestId('output-Profitable Potion')).toHaveTextContent('10s');
});

test('craftable reagent shows Craft toggle and nested rows when crafting', async () => {
  view(5);
  const craft = screen.getByLabelText('Craft Fire Oil Test');
  expect(craft).toBeChecked();
  expect(screen.getByTestId('reagent-Peacebloom')).toHaveClass('nested');
  await userEvent.click(craft);
  expect(screen.queryByTestId('reagent-Peacebloom')).toBeNull();
});

test('leftover output row appears with its credit', () => {
  view(5);
  const left = screen.getByTestId('output-Fire Oil Test');
  expect(left).toHaveTextContent(/leftover/i);
  expect(left).toHaveTextContent('2s 85c');
});

test('profit null shows —', () => {
  view(3);
  expect(total('profit')).toHaveTextContent('—');
});

test('reset clears overrides', async () => {
  view(1);
  await userEvent.type(screen.getByLabelText('Have Peacebloom'), '{backspace}2');
  await userEvent.click(screen.getByRole('button', { name: /reset/i }));
  expect(screen.getByLabelText('Have Peacebloom')).toHaveValue(0);
  expect(loadOverrides('us:111', 1)).toEqual({});
});

test('unknown spell id shows not-found with link home', () => {
  view(999);
  expect(screen.getByText(/recipe not found/i)).toBeInTheDocument();
  expect(screen.getByRole('link', { name: /all recipes/i })).toHaveAttribute('href', '/');
});
