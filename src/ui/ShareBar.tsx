import type { Breakdown, SegmentKey } from '../calc/breakdown';
import { formatCopper } from '../money/format';
import { Money } from './Money';

const LABEL: Record<SegmentKey, string> = {
  herbGathered: 'Herbs (gathered)',
  herbBought: 'Herbs (bought)',
  material: 'Other materials',
  vendor: 'Vendor items',
  crafting: 'Crafting',
};

const pct = (x: number) => `${Math.round(x * 100)}%`;

export function ShareBar({ b, ahCut }: { b: Extract<Breakdown, { ok: true }>; ahCut: number }) {
  const positive = b.segments.filter((s) => s.value > 0);
  const total = positive.reduce((a, s) => a + s.value, 0);
  // Shares are of the bar's total so legend and bar agree. With crafting profitable that
  // total is the net sale; with a loss it is the material value.
  const share = (v: number) => (total > 0 ? v / total : 0);
  const loss = b.craftingAdded < 0;
  return (
    <section className="sharebar" aria-label="Value breakdown">
      <div className="headline">
        {b.craftingAdded >= 0 ? (
          <span data-testid="crafting-adds">
            Crafting adds <Money c={Math.round(b.craftingAdded)} /> ({pct(b.net > 0 ? b.craftingAdded / b.net : 0)})
            <span className="muted"> over selling the materials raw</span>
          </span>
        ) : (
          <span className="loss" data-testid="crafting-adds">
            Crafting loses {formatCopper(Math.round(-b.craftingAdded))}: selling the materials raw pays more
          </span>
        )}
        {b.deposit > 0 && (
          <span className="muted"> · expected deposit loss: −{formatCopper(b.deposit)}</span>
        )}
        {b.cut > 0 && (
          <span className="muted"> · after {Math.round(ahCut * 100)}% AH cut: −{formatCopper(b.cut)}</span>
        )}
      </div>
      <div className="bar">
        {positive.map((s) => (
          <span
            key={s.key} data-testid={`segment-${s.key}`} className={`seg seg-${s.key}`}
            style={{ width: `${(s.value / total) * 100}%` }}
            title={`${LABEL[s.key]}: ${formatCopper(Math.round(s.value))} (${pct(share(s.value))})`}
          />
        ))}
      </div>
      <div className="legend" data-testid="legend">
        {positive.map((s) => (
          <span key={s.key}>
            <i className={`swatch seg-${s.key}`} /> {LABEL[s.key]} {pct(share(s.value))}
          </span>
        ))}
        {loss && <span className="muted">(% of material value)</span>}
      </div>
    </section>
  );
}
