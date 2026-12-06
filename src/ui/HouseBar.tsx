import type { Faction, PriceBasis, Region } from '../prices/types';
import { LISTING_HOURS, type ListingHours } from '../settings/settings';
import { useMarket } from './market';
import { SnapshotAge } from './SnapshotAge';

const FACTION_LABEL: Record<Faction, string> = { alliance: 'Alliance', horde: 'Horde', neutral: 'Neutral (Blackwater)' };
const BASIS_LABEL: Record<PriceBasis, string> = { mkt: 'Market', minp: 'Min buyout', med: 'Median' };

export function HouseBar() {
  const { settings, setSettings, houses, snapshot, stale, error, loading, refresh } = useMarket();
  const rulesets = [...new Map(houses.map((h) => [h.ruleset, h.label])).entries()];
  return (
    <div className="housebar">
      <div className="controls">
        <select aria-label="Region" value={settings.region}
          onChange={(e) => setSettings({ ...settings, region: e.target.value as Region })}>
          <option value="us">US</option>
          <option value="eu">EU</option>
        </select>
        <select aria-label="Ruleset" value={settings.ruleset}
          onChange={(e) => setSettings({ ...settings, ruleset: e.target.value })}>
          {rulesets.length === 0 && <option value={settings.ruleset}>{settings.ruleset}</option>}
          {rulesets.map(([key, label]) => <option key={key} value={key}>{label}</option>)}
        </select>
        <select aria-label="Faction" value={settings.faction}
          onChange={(e) => setSettings({ ...settings, faction: e.target.value as Faction })}>
          {(Object.keys(FACTION_LABEL) as Faction[]).map((f) => <option key={f} value={f}>{FACTION_LABEL[f]}</option>)}
        </select>
        <label>
          Price{' '}
          <select aria-label="Price basis" value={settings.basis}
            onChange={(e) => setSettings({ ...settings, basis: e.target.value as PriceBasis })}>
            {(Object.keys(BASIS_LABEL) as PriceBasis[]).map((b) => <option key={b} value={b}>{BASIS_LABEL[b]}</option>)}
          </select>
        </label>
        <label title="Longer listings cost a larger AH deposit, lost each time a listing expires">
          Listing{' '}
          <select aria-label="Listing length" value={settings.listingHours}
            onChange={(e) => setSettings({ ...settings, listingHours: Number(e.target.value) as ListingHours })}>
            {LISTING_HOURS.map((h) => <option key={h} value={h}>{h}h</option>)}
          </select>
        </label>
      </div>
      <div className="status">
        {loading && <span>Loading prices…</span>}
        {snapshot && <SnapshotAge snapshot={snapshot} />}
        <button type="button" onClick={refresh} disabled={loading}>Refresh</button>
      </div>
      {error && (
        <div className="banner" role="alert">
          Couldn't load prices: {error}.{stale && snapshot ? ' Showing cached prices.' : ''}
        </div>
      )}
    </div>
  );
}
