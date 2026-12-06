import { recipeSource } from './sources';
import type { RecipeSource } from './wikiSource';
import type { ItemInfo, Recipe } from './types';

const r = (recipeItems: number[]): Recipe => ({ id: 1, name: 'X', product: 9, qty: 1, reagents: [], skill: null, yellow: null, grey: null, recipeItems });
const it = (name: string): ItemInfo => ({ name, icon: '', q: 1, cls: null, sub: null });
const src = (kind: RecipeSource['kind']): RecipeSource => ({ kind, text: kind, url: 'u', forever: false });
const items = { 1: it('Deprecated Recipe: X'), 2: it('Recipe: X'), 3: it('Item 3'), 4: it('Recipe: Y') };

test('no recipe item means a trainer recipe', () => {
  expect(recipeSource(r([]), {}, items)).toEqual({ kind: 'trainer', itemId: null, source: null });
});

test('deprecated and placeholder items are skipped; known source preferred', () => {
  const s = { 1: src('vendor'), 2: src('unknown'), 3: src('drop'), 4: src('drop') };
  expect(recipeSource(r([1, 2, 3, 4]), s, items)).toMatchObject({ kind: 'drop', itemId: 4 });
});

test('a real recipe item with no known source is unknown but keeps the item', () => {
  expect(recipeSource(r([1, 2]), { 2: src('unknown') }, items)).toMatchObject({ kind: 'unknown', itemId: 2 });
});
