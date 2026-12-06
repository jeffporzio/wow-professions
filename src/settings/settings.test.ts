import { DEFAULT_SETTINGS, loadSettings, saveSettings } from './settings';

beforeEach(() => localStorage.clear());

test('settings default and round-trip', () => {
  expect(loadSettings()).toEqual(DEFAULT_SETTINGS);
  expect(DEFAULT_SETTINGS).toEqual({ region: 'us', ruleset: 'normal', faction: 'alliance', basis: 'mkt', listingHours: 24 });
  saveSettings({ ...DEFAULT_SETTINGS, faction: 'neutral' });
  expect(loadSettings().faction).toBe('neutral');
});

test('corrupt settings fall back to defaults', () => {
  localStorage.setItem('settings', '{bad');
  expect(loadSettings()).toEqual(DEFAULT_SETTINGS);
  localStorage.setItem('settings', JSON.stringify({ region: 'kr', faction: 'pirates', basis: 'mkt' }));
  expect(loadSettings()).toEqual(DEFAULT_SETTINGS);
});

test('listing length defaults to 24h and rejects other values', () => {
  expect(DEFAULT_SETTINGS.listingHours).toBe(24);
  localStorage.setItem('settings', JSON.stringify({ listingHours: 8 }));
  expect(loadSettings().listingHours).toBe(8);
  localStorage.setItem('settings', JSON.stringify({ listingHours: 12 }));
  expect(loadSettings().listingHours).toBe(24);
});
