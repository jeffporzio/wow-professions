import { isHerb, items as allItems } from '../data/recipes';
import type { ItemInfo } from '../data/types';
import type { CalcContext, CalcResult, ReagentLine } from './types';

/**
 * Where a recipe's value comes from: what its materials would net if sold raw
 * (opportunity cost) versus what each crafting step adds on top. All values are net
 * of the AH cut, so `materials + craftingAdded === net`.
 */

export type LeafKind = 'herb' | 'material' | 'vendor';

export interface BreakdownNode {
  itemId: number;
  kind: 'product' | 'crafted' | 'leaf';
  /** Units used (product: units produced). */
  qty: number;
  /** Net value this node contributes, including its subtree. */
  value: number;
  /** Value added by this crafting step; null for leaves. */
  added: number | null;
  leafKind: LeafKind | null;
  /** Units the user already has. */
  gathered: number;
  noMarketPrice: boolean;
  children: BreakdownNode[];
}

export type SegmentKey = 'herbGathered' | 'herbBought' | 'material' | 'vendor' | 'crafting';

export interface Segment {
  key: SegmentKey;
  value: number;
  share: number;
}

export type Breakdown =
  | { ok: true; root: BreakdownNode; net: number; materials: number; craftingAdded: number; cut: number;
      /** Expected deposit lost to expired listings, already taken off net. */
      deposit: number; segments: Segment[] }
  | { ok: false; missing: number[] };

interface Acc {
  sums: Record<SegmentKey, number>;
  missing: Set<number>;
  /** Net value of leftover intermediates, at the same price their step uses. */
  leftover: number;
  /** Net value per leftover unit by item, as the calculation sold it (AH or vendor). */
  leftoverUnit: Map<number, number>;
}

function kindOf(line: ReagentLine, items: Record<number, ItemInfo>): LeafKind {
  if (line.source === 'vendor') return 'vendor';
  return isHerb(line.itemId, items) ? 'herb' : 'material';
}

/** Credit `units` of a line at `unitValue` to the material segments, split gathered/bought. */
function creditMaterial(acc: Acc, kind: LeafKind, owned: number, bought: number, unitValue: number) {
  if (kind === 'vendor') acc.sums.vendor += (owned + bought) * unitValue;
  else if (kind === 'herb') {
    acc.sums.herbGathered += owned * unitValue;
    acc.sums.herbBought += bought * unitValue;
  } else acc.sums.material += (owned + bought) * unitValue;
}

function node(line: ReagentLine, ctx: CalcContext, items: Record<number, ItemInfo>, acc: Acc): BreakdownNode {
  const kind = kindOf(line, items);
  const factor = line.tax ? 1 - ctx.ahCut : 1;

  if (!(line.crafting && line.sub)) {
    if (line.unitPrice === null) acc.missing.add(line.itemId);
    const unitValue = (line.unitPrice ?? 0) * factor;
    creditMaterial(acc, kind, line.owned, line.bought, unitValue);
    return {
      itemId: line.itemId, kind: 'leaf', qty: line.needed, value: line.needed * unitValue, added: null,
      leafKind: kind, gathered: line.owned, noMarketPrice: false, children: [],
    };
  }

  const children = line.sub.lines.map((l) => node(l, ctx, items, acc));
  const childValue = children.reduce((a, c) => a + c.value, 0);
  if (line.unitPrice === null) {
    // No market price for the intermediate: its step can't be valued, so it adds nothing.
    if (line.owned > 0) acc.missing.add(line.itemId);
    return {
      itemId: line.itemId, kind: 'crafted', qty: line.needed, value: childValue, added: 0,
      leafKind: null, gathered: line.owned, noMarketPrice: true, children,
    };
  }
  const netPrice = line.unitPrice * (1 - ctx.ahCut);
  // Owned units follow the line's Tax box, like any material you could sell instead.
  creditMaterial(acc, kind === 'vendor' ? 'material' : kind, line.owned, 0, line.unitPrice * factor);
  const leftoverValue = (acc.leftoverUnit.get(line.itemId) ?? netPrice) * line.sub.leftover;
  const added = netPrice * line.bought + leftoverValue - childValue;
  const ownedValue = line.unitPrice * factor * line.owned;
  acc.sums.crafting += added;
  acc.leftover += leftoverValue;
  return {
    itemId: line.itemId, kind: 'crafted', qty: line.needed,
    // What the parent sees: the units it uses. The leftover's value stays in this step.
    value: ownedValue + netPrice * line.bought, added,
    leafKind: null, gathered: line.owned, noMarketPrice: false, children,
  };
}

export function breakdown(result: CalcResult, ctx: CalcContext, items: Record<number, ItemInfo> = allItems): Breakdown {
  const acc: Acc = {
    sums: { herbGathered: 0, herbBought: 0, material: 0, vendor: 0, crafting: 0 },
    missing: new Set(),
    leftover: 0,
    leftoverUnit: new Map(
      result.outputs.filter((o) => o.kind === 'leftover' && o.produced > 0).map((o) => [o.itemId, (o.total ?? 0) / o.produced]),
    ),
  };
  const product = result.outputs[0];
  if (product.total === null) acc.missing.add(product.itemId);
  const children = result.reagents.map((l) => node(l, ctx, items, acc));
  if (acc.missing.size > 0) return { ok: false, missing: [...acc.missing].sort((a, b) => a - b) };

  const productNet = product.total!;
  const finalAdded = productNet - children.reduce((a, c) => a + c.value, 0);
  acc.sums.crafting += finalAdded;

  // Leftovers are valued at their step's price so materials + crafting === net exactly.
  const net = productNet + acc.leftover;
  const onAh = result.outputs.filter((o) => o.soldTo === 'ah');
  const cut = Math.round(onAh.reduce((a, o) => a + (o.unitPrice ?? 0) * o.produced, 0) * ctx.ahCut);
  const deposit = onAh.reduce((a, o) => a + o.deposit, 0);
  const materials = acc.sums.herbGathered + acc.sums.herbBought + acc.sums.material + acc.sums.vendor;
  const craftingAdded = acc.sums.crafting;
  const segments = (Object.keys(acc.sums) as SegmentKey[])
    .map((key) => ({ key, value: acc.sums[key], share: net > 0 ? acc.sums[key] / net : 0 }))
    .filter((s) => s.value !== 0);

  return {
    ok: true,
    root: {
      itemId: product.itemId, kind: 'product', qty: product.produced, value: net, added: finalAdded,
      leafKind: null, gathered: 0, noMarketPrice: false, children,
    },
    net, materials, craftingAdded, cut, deposit, segments,
  };
}
