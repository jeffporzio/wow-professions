import sourcesJson from './recipe-sources.json';
import { items as allItems } from './recipes';
import type { ItemInfo, Recipe } from './types';
import type { RecipeSource, SourceKind } from './wikiSource';

export const recipeSources = sourcesJson as Record<string, RecipeSource>;

export interface LearnedFrom {
  kind: SourceKind;
  /** The recipe item that teaches it; null for trainer recipes or when none is usable. */
  itemId: number | null;
  source: RecipeSource | null;
}

/** Recipe items Umbral lists that are leftovers in the game data, not real drops. */
const isPlaceholder = (name: string | undefined) => !name || /^(Deprecated |Item \d+$|UNUSED)/.test(name);

export function recipeSource(
  recipe: Recipe,
  sources: Record<number, RecipeSource> = recipeSources,
  items: Record<number, ItemInfo> = allItems,
): LearnedFrom {
  if (recipe.recipeItems.length === 0) return { kind: 'trainer', itemId: null, source: null };
  const usable = recipe.recipeItems.filter((id) => !isPlaceholder(items[id]?.name));
  const known = usable.find((id) => sources[id] && sources[id].kind !== 'unknown');
  const itemId = known ?? usable[0] ?? null;
  const source = itemId === null ? null : sources[itemId] ?? null;
  return { kind: source?.kind ?? 'unknown', itemId, source };
}
