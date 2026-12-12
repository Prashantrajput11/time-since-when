import type { IconName, PaletteKey } from '@/domain/models';

/** Built-in categories (PRD §7). Fixed ids, so code can refer to them; custom ones get UUIDs. */
export const DEFAULT_CATEGORIES: readonly { id: string; name: string; icon: IconName; colour: PaletteKey }[] = [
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
