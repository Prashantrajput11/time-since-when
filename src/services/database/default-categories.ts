import type { IconName, PaletteKey } from '@/domain/models';

/** A built-in category. Fixed ids, so code can refer to them; custom ones get UUIDs. */
export interface BuiltInCategory {
  id: string;
  name: string;
  icon: IconName;
  colour: PaletteKey;
}

/** The first version's categories (PRD §7), in order. Migration 1 adds these, so never edit them: add a migration. */
export const FIRST_CATEGORIES: readonly BuiltInCategory[] = [
  { id: 'personal', name: 'Personal', icon: 'person', colour: 'sage' },
  { id: 'relationships', name: 'Relationships', icon: 'favorite', colour: 'rose' },
  { id: 'birthday', name: 'Birthday', icon: 'cake', colour: 'coral' },
  { id: 'family', name: 'Family', icon: 'family_restroom', colour: 'peach' },
  { id: 'travel', name: 'Travel', icon: 'flight', colour: 'sky' },
  { id: 'work', name: 'Work', icon: 'work', colour: 'stone' },
  { id: 'education', name: 'Education', icon: 'school', colour: 'lavender' },
  { id: 'health-fitness', name: 'Health & Fitness', icon: 'fitness_center', colour: 'mint' },
  { id: 'lifestyle', name: 'Lifestyle', icon: 'spa', colour: 'butter' },
  { id: 'finance', name: 'Finance', icon: 'savings', colour: 'sand' },
  { id: 'other', name: 'Other', icon: 'category', colour: 'stone' },
];

/** Added by migration 2, just before Other. Never edit these either. */
export const EVERYDAY_CATEGORIES: readonly BuiltInCategory[] = [
  { id: 'home-bills', name: 'Home & Bills', icon: 'receipt_long', colour: 'butter' },
  { id: 'pets', name: 'Pets', icon: 'pets', colour: 'peach' },
  { id: 'health', name: 'Health', icon: 'medical_services', colour: 'rose' },
];

/** Every built-in category, in the order the app lists them. */
export const DEFAULT_CATEGORIES: readonly BuiltInCategory[] = [
  ...FIRST_CATEGORIES.slice(0, -1),
  ...EVERYDAY_CATEGORIES,
  ...FIRST_CATEGORIES.slice(-1),
];
