import { DEFAULT_SETTINGS, loadSettings, saveSettings } from './settings';

beforeEach(() => localStorage.clear());

test('settings default and round-trip', () => {
  expect(loadSettings()).toEqual(DEFAULT_SETTINGS);
  expect(DEFAULT_SETTINGS).toEqual({ region: 'us', ruleset: 'normal', faction: 'alliance', basis: 'mkt' });
  saveSettings({ ...DEFAULT_SETTINGS, faction: 'neutral' });
  expect(loadSettings().faction).toBe('neutral');
});

test('corrupt settings fall back to defaults', () => {
  localStorage.setItem('settings', '{bad');
  expect(loadSettings()).toEqual(DEFAULT_SETTINGS);
  localStorage.setItem('settings', JSON.stringify({ region: 'kr', faction: 'pirates', basis: 'mkt' }));
  expect(loadSettings()).toEqual(DEFAULT_SETTINGS);
});
