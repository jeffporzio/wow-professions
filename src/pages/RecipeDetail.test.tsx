import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { loadOverrides } from '../overrides/overrides';
import { DEFAULT_SETTINGS } from '../settings/settings';
import { context, snap } from '../calc/fixtures';
import { fxItems, fxMarket, fxPrices, fxRecipes, fxSources, renderWithMarket, renderWithSettings } from '../test-utils';
import { RecipeDetail } from './RecipeDetail';

const oilFlask = { ...fxRecipes[0], id: 5, name: 'Oil Flask', product: 100, reagents: [{ itemId: 103, count: 1 }] };
const all = [...fxRecipes, oilFlask];
const view = (id: number, market = fxMarket()) =>
  renderWithMarket(<RecipeDetail recipes={all} items={fxItems} sources={fxSources} />, market, `/recipe/${id}`, '/recipe/:spellId');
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

describe('value breakdown', () => {
  const tree = (name: string) => screen.getByTestId(`tree-${name}`);

  test('headline shows what crafting adds and the share bar segments', () => {
    view(1);
    // net 9s 50c = herbs 1s 90c + vial 40c + crafting 7s 20c
    expect(screen.getByTestId('crafting-adds')).toHaveTextContent('7s 20c');
    expect(screen.getByTestId('crafting-adds')).toHaveTextContent('76%');
    expect(screen.getByTestId('segment-herbBought')).toHaveAttribute('title', expect.stringContaining('1s 90c'));
    expect(screen.getByTestId('segment-vendor')).toHaveAttribute('title', expect.stringContaining('40c'));
    expect(screen.getByTestId('segment-crafting')).toBeInTheDocument();
    expect(screen.getByText(/after 5% AH cut/i)).toHaveTextContent('50c');
  });

  test('tree lists product, reagents with value and share', () => {
    view(1);
    expect(within(tree('Profitable Potion')).getByTestId('added')).toHaveTextContent('+7s 20c');
    expect(within(tree('Peacebloom')).getByTestId('value')).toHaveTextContent('1s 90c');
    expect(tree('Peacebloom')).toHaveTextContent('20%');
    expect(tree('Leaded Vial')).toHaveTextContent(/vendor/i);
  });

  test('gathered tag appears after entering Have', async () => {
    view(1);
    expect(tree('Peacebloom')).not.toHaveTextContent(/gathered/i);
    await userEvent.type(screen.getByLabelText('Have Peacebloom'), '{backspace}2');
    expect(tree('Peacebloom')).toHaveTextContent(/gathered/i);
    expect(screen.getByTestId('segment-herbGathered')).toBeInTheDocument();
  });

  test('crafting loss shows red step and loss note, no negative segment', () => {
    view(2);
    expect(screen.getByText(/crafting loses 3s 50c/i)).toBeInTheDocument();
    expect(screen.queryByTestId('segment-crafting')).toBeNull();
    expect(within(tree('Losing Potion')).getByTestId('added').querySelector('.neg')).not.toBeNull();
  });

  test('nested crafted node with its own added value', () => {
    view(5);
    expect(within(tree('Fire Oil Test')).getByTestId('added')).toHaveTextContent('+4s 75c');
    expect(within(tree('Profitable Potion')).getAllByTestId('added')[0]).toHaveTextContent('+6s 65c'); // Oil Flask makes item 100
    expect(within(tree('Fire Oil Test')).getByTestId('tree-Peacebloom')).toBeInTheDocument();
  });

  test('missing prices name the items', () => {
    view(3);
    expect(screen.getByText(/breakdown needs prices for: mystery herb/i)).toBeInTheDocument();
  });
});

test('loss case: legend percentages match the bar, never over 100%', () => {
  view(2);
  const legend = screen.getByTestId('legend');
  expect(legend).toHaveTextContent('Herbs (bought) 100%');
  expect(legend).toHaveTextContent(/of material value/i);
});

test('price input has steppers starting from the market price', async () => {
  view(1);
  await userEvent.click(screen.getByRole('button', { name: 'Increase Price Peacebloom' }));
  // starts from the shown market price (1s), steps by its largest coin: 2s
  expect(screen.getByLabelText('Price Peacebloom')).toHaveValue('2s');
});

describe('how to learn', () => {
  test('trainer recipe', () => {
    view(1);
    expect(screen.getByTestId('how-to-learn')).toHaveTextContent('Learned from an alchemy trainer');
  });

  test('vendor recipe: wiki text, Classic label, link, not on AH', () => {
    view(2);
    const box = screen.getByTestId('how-to-learn');
    expect(box).toHaveTextContent('Vendor');
    expect(box).toHaveTextContent('Sold by Hagrus in Durotar for 20s.');
    expect(box).toHaveTextContent('Classic source');
    expect(within(box).getByRole('link', { name: /warcraft.wiki.gg/ })).toHaveAttribute('href', fxSources[500].url);
    expect(box).toHaveTextContent('Recipe: Losing Potion is not listed on this auction house');
  });

  test('drop recipe on the AH shows its price and count, Forever label', () => {
    view(3);
    const box = screen.getByTestId('how-to-learn');
    expect(box).toHaveTextContent('Forever');
    expect(box).not.toHaveTextContent('Classic source');
    expect(box).toHaveTextContent('Recipe: Unlisted Potion on this AH: 3 listed at 2g 50s');
  });
});

describe('selling', () => {
  test('vendor beats the AH: output sold to vendor at its price', () => {
    view(2);
    const out = screen.getByTestId('output-Losing Potion');
    expect(within(out).getByTestId('vendor-price')).toHaveTextContent('6s');
    expect(within(out).getByTestId('sold-to')).toHaveTextContent('Vendor');
    expect(screen.getByTestId('total-return')).toHaveTextContent('6s');
  });

  test('expected deposit loss shown on the output and in totals', () => {
    // 300 listed, 50 sold a day = 6 days on 24h listings → 5 expiries × 60% of 20c = 60c
    const ctx = context(fxRecipes, snap(fxPrices), { 3372: 40 }, { sellPrices: { 100: 20 }, depositRate: 0.6 });
    view(1, fxMarket({ ctx }));
    const out = screen.getByTestId('output-Profitable Potion');
    expect(within(out).getByTestId('sold-to')).toHaveTextContent('AH');
    expect(within(out).getByTestId('deposit')).toHaveTextContent('60c');
    expect(screen.getByTestId('total-return')).toHaveTextContent('8s 90c');
  });
});

test('skill levels with your skill-up chance', () => {
  view(4, fxMarket({ settings: { ...DEFAULT_SETTINGS, alchemySkill: 120 } })); // Fire Oil Test 100/110/120/130
  const levels = screen.getByTestId('skill-levels');
  expect(levels).toHaveTextContent('Learn 100');
  expect(levels).toHaveTextContent('Grey 130');
  expect(levels).toHaveTextContent('50% skill-up chance at 120');
});

test('"I know this recipe" toggle', async () => {
  renderWithSettings(<RecipeDetail recipes={all} items={fxItems} sources={fxSources} />, DEFAULT_SETTINGS, '/recipe/2', '/recipe/:spellId');
  const box = screen.getByLabelText('I know this recipe');
  expect(box).not.toBeChecked();
  await userEvent.click(box);
  expect(box).toBeChecked();
});
