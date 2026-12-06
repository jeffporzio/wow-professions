import type { LearnedFrom } from '../data/sources';
import type { ItemInfo } from '../data/types';
import { formatCopper } from '../money/format';
import { ItemIcon } from './ItemIcon';
import { useMarket } from './market';

const LABEL: Record<LearnedFrom['kind'], string> = {
  trainer: 'Trainer', vendor: 'Vendor', drop: 'Drop', quest: 'Quest', unknown: 'Source unknown',
};

/** Where to learn the recipe: trainer, or the recipe item's source and its price on this AH. */
export function HowToLearn({ learned, items }: { learned: LearnedFrom; items: Record<number, ItemInfo> }) {
  const { ctx } = useMarket();
  if (learned.kind === 'trainer') {
    return (
      <div className="how-to-learn" data-testid="how-to-learn">
        <span className="source-tag source-trainer">Trainer</span> Learned from an alchemy trainer.
      </div>
    );
  }
  const { itemId, source } = learned;
  const itemName = itemId === null ? null : items[itemId]?.name ?? `Item ${itemId}`;
  const rec = itemId === null || !ctx ? undefined : ctx.snapshot.prices.get(itemId);
  const listed = rec && rec.qty > 0 ? rec : null;
  return (
    <div className="how-to-learn" data-testid="how-to-learn">
      <div>
        <span className={`source-tag source-${learned.kind}`}>{LABEL[learned.kind]}</span>{' '}
        {source?.text
          ? <>{source.text} <span className="muted">{source.forever ? 'Forever' : 'Classic source'}</span></>
          : <span className="muted">No source found yet; it may be new in Forever.</span>}
        {source?.url && <> · <a href={source.url} target="_blank" rel="noreferrer">warcraft.wiki.gg</a></>}
      </div>
      {itemId !== null && ctx && (
        <div className="muted">
          <ItemIcon itemId={itemId} />{' '}
          {listed
            ? `${itemName} on this AH: ${listed.qty} listed at ${formatCopper(listed[ctx.basis] ?? listed.minp)}`
            : `${itemName} is not listed on this auction house`}
        </div>
      )}
    </div>
  );
}
