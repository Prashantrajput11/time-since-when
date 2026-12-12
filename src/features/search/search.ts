import type { Category } from '@/domain/models';
import type { ItemKind } from '@/features/common/look';
import { compareItems, type HomeItem } from '@/features/home/home-list';

export type SearchType = 'all' | ItemKind;

/** Lower case, accents and extra spaces removed, so 'Café' finds 'cafe'. */
export function normalise(text: string): string {
  let plain = text;
  try {
    plain = text.normalize('NFD').replace(/[̀-ͯ]/g, '');
  } catch {
    // Without Unicode normalisation, match as typed.
  }
  return plain.toLowerCase().replace(/\s+/g, ' ').trim();
}

/** Spaces in place of punctuation, so every word can be found by its start. */
const words = (text: string) => ` ${text.replace(/[\s!-/:-@[-`{-~‐-‟]+/g, ' ')}`;

/**
 * How well an item matches, lower is better: the title starts with the query,
 * a word in it does, the title contains it, or every word of the query is in
 * the title or the category name. Null when it doesn't match.
 */
function score(title: string, categoryName: string, query: string): number | null {
  if (title.startsWith(query)) return 0;
  if (words(title).includes(words(query).trimEnd())) return 1;
  if (title.includes(query)) return 2;
  const haystack = `${title} ${categoryName}`;
  return query.split(' ').every((part) => haystack.includes(part)) ? 3 : null;
}

export interface CategoryMatch {
  category: Category;
  /** Items in it, of the type being searched. */
  count: number;
}

export interface SearchResults {
  /** Categories whose name matches and that hold something, to narrow the search to one. Empty once one is picked. */
  categories: CategoryMatch[];
  items: HomeItem[];
}

export interface SearchInput {
  /** Archived items are left out before they get here. */
  items: readonly HomeItem[];
  categories: readonly Category[];
  query: string;
  type: SearchType;
  categoryId: string | null;
}

/** With neither a query nor a category there is nothing to show. */
export function search({ items, categories, query, type, categoryId }: SearchInput): SearchResults {
  const q = normalise(query);
  const ofType = items.filter((item) => type === 'all' || item.itemKind === type);
  const names = new Map(categories.map((category) => [category.id, normalise(category.name)]));

  // Categories by the start of a word in their name ('fit' finds Health & Fitness), only those with something in them.
  const matchingCategories: CategoryMatch[] =
    q && categoryId === null
      ? categories
          .filter((category) => words(names.get(category.id) ?? '').includes(words(q).trimEnd()))
          .map((category) => ({ category, count: ofType.filter((item) => item.categoryId === category.id).length }))
          .filter(({ count }) => count > 0)
          .sort(
            (a, b) =>
              Number(!(names.get(a.category.id) ?? '').startsWith(q)) - Number(!(names.get(b.category.id) ?? '').startsWith(q)) ||
              a.category.sortOrder - b.category.sortOrder,
          )
      : [];

  if (!q && categoryId === null) return { categories: [], items: [] };
  const inCategory = ofType.filter((item) => categoryId === null || item.categoryId === categoryId);
  if (!q) return { categories: [], items: [...inCategory].sort(compareItems) };

  const scored = inCategory
    .map((item) => ({ item, score: score(normalise(item.title), names.get(item.categoryId ?? '') ?? '', q) }))
    .filter((entry): entry is { item: HomeItem; score: number } => entry.score !== null)
    .sort((a, b) => a.score - b.score || compareItems(a.item, b.item));
  return { categories: matchingCategories, items: scored.map((entry) => entry.item) };
}
