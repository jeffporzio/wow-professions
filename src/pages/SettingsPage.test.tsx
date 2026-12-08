import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { DEFAULT_SETTINGS } from '../settings/settings';
import { fxItems, fxRecipes, fxSources, renderWithSettings } from '../test-utils';
import { SettingsPage } from './SettingsPage';

const view = (alchemySkill: number | null = 120) =>
  renderWithSettings(<SettingsPage recipes={fxRecipes} items={fxItems} sources={fxSources} />, { ...DEFAULT_SETTINGS, alchemySkill });
const rows = () => screen.getAllByTestId('known-row').map((r) => within(r).getByRole('link').textContent);

test('skills are set here', async () => {
  view(null);
  await userEvent.type(screen.getByLabelText('Herbalism skill'), '175');
  expect(screen.getByLabelText('Herbalism skill')).toHaveValue('175');
  expect(screen.getByText(/0 of 4/)).toBeInTheDocument();
  await userEvent.type(screen.getByLabelText('Alchemy skill'), '120');
  expect(screen.getByText(/1 of 4/)).toBeInTheDocument(); // Fire Oil (learn 100) is now known
});

test('recipes listed by level; ticking marks one as set', async () => {
  view();
  expect(rows()).toEqual(['Unlisted Potion', 'Fire Oil Test', 'Profitable Potion', 'Losing Potion']);
  await userEvent.click(screen.getByLabelText('Know Losing Potion'));
  const losing = screen.getAllByTestId('known-row').find((r) => r.textContent!.includes('Losing Potion'))!;
  expect(within(losing).getByText('set')).toBeInTheDocument();
  expect(screen.getByText(/2 of 4/)).toBeInTheDocument();
});

test('show filter, mark all, reset', async () => {
  view();
  await userEvent.selectOptions(screen.getByLabelText('Show recipes'), 'unknown');
  expect(rows()).toEqual(['Unlisted Potion', 'Profitable Potion', 'Losing Potion']);
  await userEvent.click(screen.getByRole('button', { name: 'Mark all known' }));
  expect(screen.queryAllByTestId('known-row')).toHaveLength(0);
  await userEvent.click(screen.getByRole('button', { name: 'Reset to defaults' }));
  expect(rows()).toHaveLength(3);
});
