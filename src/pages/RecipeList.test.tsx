import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { DEFAULT_SETTINGS } from '../settings/settings';
import { withPrice } from '../calc/fixtures';
import { fxItems, fxMarket, fxRecipes, fxSources, renderWithMarket, renderWithSettings } from '../test-utils';
import { RecipeList } from './RecipeList';

const view = (m = fxMarket()) => renderWithMarket(<RecipeList recipes={fxRecipes} items={fxItems} sources={fxSources} />, m);
const names = () => screen.getAllByTestId('recipe-row').map((r) => within(r).getByRole('link').textContent);

test('sorts by profit per craft desc by default, null profit last', () => {
  view();
  // Profitable: 950 − (200+40) = 710; Fire Oil: 2×300×.95=570 − 100 = 470; Losing: 475 − 1000 = −525; Unlisted: null
  expect(names()).toEqual(['Profitable Potion', 'Fire Oil Test', 'Losing Potion', 'Unlisted Potion']);
});

test('clicking Profit header reverses, nulls stay last', async () => {
  view();
  await userEvent.click(screen.getByRole('button', { name: /^profit\/craft/i }));
  expect(names()).toEqual(['Losing Potion', 'Fire Oil Test', 'Profitable Potion', 'Unlisted Potion']);
});

test('sorting by name', async () => {
  view();
  await userEvent.click(screen.getByRole('button', { name: /^recipe$/i }));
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
  await userEvent.type(screen.getByLabelText('Min skill'), '120');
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

test('invest is what one craft costs to buy; profit includes leftover sales', () => {
  const oilFlask = { ...fxRecipes[0], id: 5, name: 'Oil Flask', product: 100, reagents: [{ itemId: 103, count: 1 }] };
  renderWithMarket(<RecipeList recipes={[oilFlask]} items={fxItems} />);
  const row = screen.getByTestId('recipe-row');
  // Crafts 1 × Fire Oil Test from 1 Peacebloom (1s), uses 1, sells the leftover.
  expect(within(row).getByTestId('invest')).toHaveTextContent('1s');
  expect(within(row).getByTestId('profit')).toHaveTextContent('+11s 35c');
  expect(within(row).getByTestId('roi')).toHaveTextContent('1135%');
});

test('ROI = profit ÷ invest, sortable, null last', async () => {
  view();
  await userEvent.click(screen.getByRole('button', { name: /^roi/i }));
  // Fire Oil 470/100, Profitable 710/240, Losing −400/1000 (sold to vendor for 6s), Unlisted —
  expect(names()).toEqual(['Fire Oil Test', 'Profitable Potion', 'Losing Potion', 'Unlisted Potion']);
  const row = (n: string) => screen.getAllByTestId('recipe-row').find((r) => r.textContent!.includes(n))!;
  expect(within(row('Profitable Potion')).getByTestId('roi')).toHaveTextContent('296%');
  expect(within(row('Losing Potion')).getByTestId('roi')).toHaveTextContent('-40%');
  expect(within(row('Unlisted Potion')).getByTestId('roi')).toHaveTextContent('—');
});

test('ROI badge colour bands', () => {
  view();
  const row = (n: string) => screen.getAllByTestId('recipe-row').find((r) => r.textContent!.includes(n))!;
  expect(within(row('Profitable Potion')).getByTestId('roi').firstElementChild).toHaveClass('roi-high');
  expect(within(row('Losing Potion')).getByTestId('roi').firstElementChild).toHaveClass('roi-neg');
});

test('hide thin markets', async () => {
  view();
  await userEvent.click(screen.getByLabelText(/hide thin markets/i));
  expect(names()).toEqual(['Profitable Potion', 'Fire Oil Test']);
});

test('minimum sold per day', async () => {
  view();
  await userEvent.type(screen.getByLabelText('Min sold per day'), '60');
  expect(names()).toEqual(['Fire Oil Test', 'Unlisted Potion']);
});

describe('column filters', () => {
  test('min profit per craft (money input)', async () => {
    view();
    await userEvent.type(screen.getByLabelText('Min profit per craft'), '5s');
    expect(names()).toEqual(['Profitable Potion']);
  });

  test('min ROI %', async () => {
    view();
    await userEvent.type(screen.getByLabelText('Min ROI %'), '300');
    expect(names()).toEqual(['Fire Oil Test']);
  });

  test('max invest', async () => {
    view();
    await userEvent.type(screen.getByLabelText('Max invest'), '2s');
    expect(names()).toEqual(['Fire Oil Test']);
  });

  test('max sell', async () => {
    view();
    await userEvent.type(screen.getByLabelText('Max sell'), '9s');
    expect(names()).toEqual(['Fire Oil Test', 'Losing Potion', 'Unlisted Potion']);
  });

  test('max sold per day', async () => {
    view();
    await userEvent.type(screen.getByLabelText('Max sold per day'), '20');
    expect(names()).toEqual(['Losing Potion']);
  });

  test('unparseable money is flagged and ignored', async () => {
    view();
    const input = screen.getByLabelText('Min profit per craft');
    await userEvent.type(input, 'lots');
    expect(input).toHaveClass('invalid');
    expect(names()).toHaveLength(4);
  });

  test('clear filters resets every filter', async () => {
    view();
    await userEvent.type(screen.getByLabelText('Min ROI %'), '300');
    await userEvent.click(screen.getByLabelText(/hide thin markets/i));
    await userEvent.click(screen.getByRole('button', { name: /clear filters/i }));
    expect(names()).toHaveLength(4);
    expect(screen.getByLabelText('Min ROI %')).toHaveValue('');
  });
});

test('filter steppers: ROI up arrow steps by 5%', async () => {
  view();
  await userEvent.click(screen.getByRole('button', { name: 'Increase Min ROI %' }));
  expect(screen.getByLabelText('Min ROI %')).toHaveValue('5');
});

describe('churn', () => {
  const row = (n: string) => screen.getAllByTestId('recipe-row').find((r) => r.textContent!.includes(n))!;

  test('listed and days-to-sell columns', () => {
    view();
    expect(within(row('Profitable Potion')).getByTestId('listed')).toHaveTextContent('300');
    expect(within(row('Profitable Potion')).getByTestId('days')).toHaveTextContent('6');
    expect(within(row('Losing Potion')).getByTestId('days')).toHaveTextContent('30');
  });

  test('max days to sell filter', async () => {
    view();
    await userEvent.type(screen.getByLabelText('Max days to sell'), '5');
    expect(names()).toEqual(['Fire Oil Test', 'Unlisted Potion']);
  });

  test('sort by listed', async () => {
    view();
    await userEvent.click(screen.getByRole('button', { name: /^listed/i }));
    expect(names()).toHaveLength(4);
  });
});

test('source column: trainer, vendor, drop with an AH badge when the recipe is listed', () => {
  view();
  const src = (name: string) => within(screen.getAllByTestId('recipe-row').find((r) => r.textContent!.includes(name))!).getByTestId('source');
  expect(src('Profitable Potion')).toHaveTextContent('Trainer');
  expect(src('Losing Potion')).toHaveTextContent('Vendor');
  expect(src('Losing Potion')).not.toHaveTextContent('AH');
  expect(src('Unlisted Potion')).toHaveTextContent('Drop');
  expect(within(src('Unlisted Potion')).getByText('AH')).toHaveAttribute('title', expect.stringContaining('2g 50s'));
});

test('source filter', async () => {
  view();
  await userEvent.selectOptions(screen.getByLabelText('Source'), 'trainer');
  expect(names()).toEqual(['Profitable Potion', 'Fire Oil Test']);
  await userEvent.selectOptions(screen.getByLabelText('Source'), 'ah');
  expect(names()).toEqual(['Unlisted Potion']);
});

test('vendor column, highlighted when the vendor pays more', () => {
  view();
  const row = screen.getAllByTestId('recipe-row').find((r) => r.textContent!.includes('Losing Potion'))!;
  const v = within(row).getByTestId('vendor');
  expect(v).toHaveTextContent('6s');
  expect(v).toHaveClass('best');
  expect(within(row).getByTestId('profit')).toHaveTextContent('-4s');
});

describe('levelling', () => {
  // Fixture levels: Profitable learn 150; Losing yellow 210/grey 130; Unlisted 50/110/130; Fire Oil 100/110/130.
  const at = (skill: number) => view(fxMarket({ settings: { ...DEFAULT_SETTINGS, alchemySkill: skill } }));
  const cell = (name: string, id: string) =>
    within(screen.getAllByTestId('recipe-row').find((r) => r.textContent!.includes(name))!).getByTestId(id);

  test('skill badge coloured by your skill', () => {
    at(120);
    expect(cell('Profitable Potion', 'skill').querySelector('.skill-red')).not.toBeNull();
    expect(cell('Fire Oil Test', 'skill').querySelector('.skill-green')).not.toBeNull();
    expect(cell('Losing Potion', 'skill').querySelector('.skill-orange')).not.toBeNull(); // trainer recipe below yellow
  });

  test('profit per skill-up = profit per craft ÷ chance', () => {
    at(120);
    // Fire Oil profit 4s 70c at a 50% chance → 9s 40c per skill point
    expect(cell('Fire Oil Test', 'per-skill')).toHaveTextContent('9s 40c');
    expect(cell('Profitable Potion', 'per-skill')).toHaveTextContent('—');
  });

  test('only skill-ups filter', async () => {
    at(120);
    await userEvent.click(screen.getByLabelText('Only skill-ups'));
    expect(names()).toEqual(['Fire Oil Test', 'Losing Potion', 'Unlisted Potion']);
  });

  test('no skill entered: no colours, column blank, link to settings', () => {
    view();
    expect(cell('Fire Oil Test', 'per-skill')).toHaveTextContent('—');
    expect(screen.getByRole('link', { name: 'Alchemy not set' })).toHaveAttribute('href', '/settings');
  });
});

test('filters, search and sort survive a refresh', async () => {
  const { unmount } = view();
  await userEvent.type(screen.getByLabelText('Min ROI %'), '300');
  await userEvent.click(screen.getByLabelText(/hide thin markets/i));
  await userEvent.click(screen.getByRole('button', { name: /^roi/i }));
  unmount();
  view();
  expect(screen.getByLabelText('Min ROI %')).toHaveValue('300');
  expect(screen.getByLabelText(/hide thin markets/i)).toBeChecked();
  expect(names()).toEqual(['Fire Oil Test']);
});

describe('known recipes', () => {
  // At skill 120: trainer recipes Fire Oil (learn 100) known; Profitable (150) not; item recipes not.
  const at120 = () =>
    renderWithSettings(<RecipeList recipes={fxRecipes} items={fxItems} sources={fxSources} />, { ...DEFAULT_SETTINGS, alchemySkill: 120 });
  const box = (name: string) => screen.getByLabelText(`Know ${name}`);

  test('defaults from your skill and the recipe source', () => {
    at120();
    expect(box('Fire Oil Test')).toBeChecked();
    expect(box('Profitable Potion')).not.toBeChecked();
    expect(box('Losing Potion')).not.toBeChecked();
  });

  test('ticking a recipe marks it known; the Recipes filter follows', async () => {
    at120();
    await userEvent.click(box('Losing Potion'));
    expect(box('Losing Potion')).toBeChecked();
    await userEvent.selectOptions(screen.getByLabelText('Recipes'), 'known');
    expect(names()).toEqual(['Fire Oil Test', 'Losing Potion']);
    await userEvent.selectOptions(screen.getByLabelText('Recipes'), 'unknown');
    expect(names()).toEqual(['Profitable Potion', 'Unlisted Potion']);
  });

  test('recipe cost from the AH and payback in crafts', () => {
    const m = fxMarket();
    view(fxMarket({ ctx: withPrice(m.ctx!, 9, 100) }));
    const row = screen.getAllByTestId('recipe-row').find((r) => r.textContent!.includes('Unlisted Potion'))!;
    // Recipe 2g 50s; profit 800 × .95 − 100 = 660 → 38 crafts
    expect(within(row).getByTestId('cost')).toHaveTextContent('2g 50s');
    expect(within(row).getByTestId('payback')).toHaveTextContent('38 crafts');
  });
});

test('every header lines up with its cell', () => {
  view();
  const heads = [...document.querySelectorAll('thead th')].map((t) => t.textContent!.replace(/[▼▲]/g, '').trim());
  const row = screen.getAllByTestId('recipe-row')[0] as HTMLTableRowElement;
  const at = (id: string) => heads[[...row.cells].indexOf(within(row).getByTestId(id) as HTMLTableCellElement)];
  expect(at('vendor')).toBe('Vendor');
  expect(at('profit')).toBe('Profit/craft');
  expect(at('days')).toBe('Days to sell');
  expect(at('skill')).toBe('Skill');
  expect(at('per-skill')).toBe('Profit/skill-up');
  expect(at('source')).toBe('Source');
  expect(at('cost')).toBe('Recipe cost');
  expect(at('payback')).toBe('Payback');
});
