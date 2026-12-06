export interface Reagent {
  itemId: number;
  count: number;
}

export interface Recipe {
  /** Spell id of the craft. */
  id: number;
  name: string;
  product: number;
  qty: number;
  reagents: Reagent[];
  skill: number | null;
  yellow: number | null;
  grey: number | null;
  /** Items that teach this recipe; empty means a trainer teaches it. */
  recipeItems: number[];
}

export interface ItemInfo {
  name: string;
  icon: string;
  q: number;
  /** Blizzard item class/subclass; Trade Goods (7) / Herb (9) marks a herb. null when unknown. */
  cls: number | null;
  sub: number | null;
}
