import { iconUrl, items } from '../data/recipes';

export function ItemIcon({ itemId, count }: { itemId: number; count?: number }) {
  const info = items[itemId];
  const name = info?.name ?? `Item ${itemId}`;
  return (
    <span className="item-icon" title={name}>
      <img src={iconUrl(info?.icon ?? 'inv_misc_questionmark')} alt={name} width={24} height={24} loading="lazy" />
      {count !== undefined && <span className="count">{count}</span>}
    </span>
  );
}

export function ThinIcon() {
  return (
    <span className="thin" title="Few listed or no listings: price may not be reliable" aria-label="thin market">
      ⚠
    </span>
  );
}
