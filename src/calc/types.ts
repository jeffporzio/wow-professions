import type { Recipe } from '../data/types';
import type { PriceBasis, PriceSnapshot } from '../prices/types';

export interface LineOverride {
  have?: number;
  customPrice?: number;
  tax?: boolean;
  craft?: boolean;
}

export interface RecipeOverrides {
  crafts?: number;
  reagents?: Record<number, LineOverride>;
  output?: { customPrice?: number; keep?: boolean };
}

export interface CalcContext {
  recipesByProduct: Map<number, Recipe>;
  snapshot: PriceSnapshot;
  basis: PriceBasis;
  vendorPrices: Record<number, number>;
  ahCut: number;
  thinThreshold: number;
  /** What a vendor pays for each item (copper). Floor for outputs; basis of the AH deposit. */
  sellPrices: Record<number, number>;
  /** AH deposit per listing as a share of the vendor sell price (duration and house included). */
  depositRate: number;
  listingHours: number;
}

export type PriceSourceKind = 'custom' | 'vendor' | 'ah' | 'none';

export interface SubCraft {
  recipe: Recipe;
  crafts: number;
  lines: ReagentLine[];
  leftover: number;
}

export interface ReagentLine {
  itemId: number;
  needed: number;
  owned: number;
  bought: number;
  unitPrice: number | null;
  source: PriceSourceKind;
  tax: boolean;
  taxApplicable: boolean;
  thin: boolean;
  craftable: boolean;
  crafting: boolean;
  sub: SubCraft | null;
  total: number | null;
}

export interface OutputLine {
  itemId: number;
  kind: 'product' | 'leftover';
  produced: number;
  unitPrice: number | null;
  keep: boolean;
  thin: boolean;
  /** What a vendor pays per unit; null when unknown. */
  vendorPrice: number | null;
  /** Where the line is valued: the better of the AH (after cut and deposit) and a vendor. */
  soldTo: 'ah' | 'vendor' | 'keep' | null;
  /** Expected deposit lost to expired listings for the whole line (AH only). */
  deposit: number;
  total: number | null;
}

export interface CalcResult {
  crafts: number;
  reagents: ReagentLine[];
  outputs: OutputLine[];
  cost: number | null;
  ret: number | null;
  profit: number | null;
  profitPerCraft: number | null;
}
