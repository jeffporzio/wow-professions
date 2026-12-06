import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { fxItems, fxMarket, fxRecipes, renderWithMarket } from '../test-utils';
import { RecipeList } from './RecipeList';

const view = (m = fxMarket()) => renderWithMarket(<RecipeList recipes={fxRecipes} items={fxItems} />, m);
const names = () => screen.getAllByTestId('recipe-row').map((r) => within(r).getByRole('link').textContent);

test('sorts by profit per craft desc by default, null profit last', () => {
  view();
  // Profitable: 950 − (200+40) = 710; Fire Oil: 2×300×.95=570 − 100 = 470; Losing: 475 − 1000 = −525; Unlisted: null
  expect(names()).toEqual(['Profitable Potion', 'Fire Oil Test', 'Losing Potion', 'Unlisted Potion']);
});

test('clicking Profit header reverses, nulls stay last', async () => {
  view();
  await userEvent.click(screen.getByRole('button', { name: /profit/i }));
  expect(names()).toEqual(['Losing Potion', 'Fire Oil Test', 'Profitable Potion', 'Unlisted Potion']);
});

test('sorting by name', async () => {
  view();
  await userEvent.click(screen.getByRole('button', { name: /recipe/i }));
  expect(names()).toEqual(['Fire Oil Test', 'Losing Potion', 'Profitable Potion', 'Unlisted Potion']);
});

test('search matches recipe name and reagent name', async () => {
  view();
  await userEvent.type(screen.getByPlaceholderText(/search/i), 'dreamfoil');
  expect(names()).toEqual(['Losing Potion']);
  await userEvent.clear(screen.getByPlaceholderText(/search/i));
  await userEvent.type(screen.getByPlaceholderText(/search/i), 'unlisted');
  expect(names()).toEqual(['Unlisted Potion']);
});

test('skill filter', async () => {
  view();
  await userEvent.type(screen.getByLabelText(/min skill/i), '120');
  expect(names()).toEqual(['Profitable Potion', 'Losing Potion']);
});

test('null skill shows yellow value muted', () => {
  view();
  const row = screen.getAllByTestId('recipe-row').find((r) => r.textContent!.includes('Losing Potion'))!;
  const skill = within(row).getByTestId('skill');
  expect(skill).toHaveTextContent('210');
  expect(skill).toHaveClass('muted');
});

test('missing price shows — and a thin-market icon', () => {
  view();
  const row = screen.getAllByTestId('recipe-row').find((r) => r.textContent!.includes('Unlisted Potion'))!;
  expect(within(row).getAllByText('—').length).toBeGreaterThan(0);
  expect(within(row).getByLabelText('thin market')).toBeInTheDocument();
});

test('shows Data by Umbral Market link and snapshot age', () => {
  view();
  expect(screen.getByRole('link', { name: 'Data by Umbral Market' })).toHaveAttribute('href', 'https://umbralmarket.com/forever');
  expect(screen.getByText(/Prices from/)).toBeInTheDocument();
});

test('row links to /recipe/<spell id>', () => {
  view();
  expect(screen.getByRole('link', { name: 'Profitable Potion' })).toHaveAttribute('href', '/recipe/1');
});

test('no snapshot and an error shows message, no table', () => {
  view(fxMarket({ snapshot: null, ctx: null, error: 'offline' }));
  expect(screen.getByRole('alert')).toHaveTextContent('offline');
  expect(screen.queryAllByTestId('recipe-row')).toHaveLength(0);
});

test('cost column is net of leftover credit', () => {
  const oilFlask = { ...fxRecipes[0], id: 5, name: 'Oil Flask', product: 100, reagents: [{ itemId: 103, count: 1 }] };
  renderWithMarket(<RecipeList recipes={[oilFlask]} items={fxItems} />);
  const row = screen.getByTestId('recipe-row');
  // Crafts 1 × Fire Oil Test (100c) to get 2, uses 1, sells 1 leftover for 285c → net cost −185c.
  expect(within(row).getByTestId('cost')).toHaveTextContent('-1s 85c');
  expect(within(row).getByTestId('profit')).toHaveTextContent('+11s 35c');
});
