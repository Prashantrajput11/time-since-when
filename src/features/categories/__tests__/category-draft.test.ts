import type { Category } from '@/domain/models';

import { draftToCategoryInput, emptyCategoryDraft, validateCategoryDraft } from '../category-draft';

const STAMP = '2026-11-20T12:00:00.000Z';
const category = (id: string, name: string): Category => ({
  id,
  name,
  icon: 'star',
  colour: 'sky',
  isCustom: true,
  sortOrder: 0,
  createdAt: STAMP,
  updatedAt: STAMP,
});
const categories = [category('a', 'Travel'), category('b', 'Café')];
const draft = (name: string) => ({ ...emptyCategoryDraft(), name });

describe('validateCategoryDraft', () => {
  it('needs a name of at most 30 characters', () => {
    expect(validateCategoryDraft(draft('  '), categories).name).toBe('Give it a name.');
    expect(validateCategoryDraft(draft('x'.repeat(31)), categories).name).toBe('Keep it under 30 characters.');
    expect(validateCategoryDraft(draft('x'.repeat(30)), categories)).toEqual({});
  });

  it('refuses a name already used, ignoring case and accents', () => {
    expect(validateCategoryDraft(draft(' travel '), categories).name).toMatch(/already/);
    expect(validateCategoryDraft(draft('CAFE'), categories).name).toMatch(/already/);
  });

  it('lets a category keep its own name', () => {
    expect(validateCategoryDraft(draft('TRAVEL'), categories, 'a')).toEqual({});
  });

  it('trims the name it saves', () => {
    expect(draftToCategoryInput(draft('  Gym  '))).toEqual({ name: 'Gym', icon: 'star', colour: 'sky' });
  });
});
