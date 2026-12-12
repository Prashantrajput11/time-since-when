import type { Category, IconName, PaletteKey } from '@/domain/models';
import type { CategoryInput } from '@/services/database';

export const CATEGORY_NAME_MAX_LENGTH = 30;

/** What the category form holds while the user types. */
export interface CategoryDraft {
  name: string;
  icon: IconName;
  colour: PaletteKey;
}

export const emptyCategoryDraft = (): CategoryDraft => ({ name: '', icon: 'star', colour: 'sky' });

export const draftFromCategory = ({ name, icon, colour }: Category): CategoryDraft => ({ name, icon, colour });

export const draftToCategoryInput = (draft: CategoryDraft): CategoryInput => ({
  name: draft.name.trim(),
  icon: draft.icon,
  colour: draft.colour,
});

export type CategoryDraftErrors = Partial<Record<'name', string>>;

/** Names are unique, ignoring case and accents: 'Travel' and 'travel' would be the same chip. */
export function validateCategoryDraft(
  draft: CategoryDraft,
  categories: readonly Category[],
  editingId: string | null = null,
): CategoryDraftErrors {
  const name = draft.name.trim();
  if (!name) return { name: 'Give it a name.' };
  if (name.length > CATEGORY_NAME_MAX_LENGTH) return { name: `Keep it under ${CATEGORY_NAME_MAX_LENGTH} characters.` };
  const taken = categories.some(
    (category) => category.id !== editingId && category.name.trim().localeCompare(name, undefined, { sensitivity: 'base' }) === 0,
  );
  return taken ? { name: 'You already have a category with this name.' } : {};
}
