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
