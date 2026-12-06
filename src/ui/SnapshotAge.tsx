import type { PriceSnapshot } from '../prices/types';

export function SnapshotAge({ snapshot, now = Date.now() }: { snapshot: PriceSnapshot; now?: number }) {
  const d = new Date(snapshot.ts * 1000);
  const mins = Math.max(0, Math.round((now / 1000 - snapshot.ts) / 60));
  const hhmm = d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  const ago = mins < 120 ? `${mins} min ago` : `${Math.round(mins / 60)} h ago`;
  return <span className="age">Prices from {hhmm} ({ago})</span>;
}
