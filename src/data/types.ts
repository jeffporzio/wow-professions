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
}

export interface ItemInfo {
  name: string;
  icon: string;
  q: number;
}
