import type { SQLiteDatabase } from 'expo-sqlite';

import type { Category } from '@/domain/models';

import { newId } from './ids';
import { isPaletteKey } from './parse';

interface CategoryRow {
  id: string;
  name: string;
  icon: string;
  colour: string;
  is_custom: number;
  sort_order: number;
  created_at: string;
  updated_at: string;
}

/** What the user sets on a custom category. */
export type CategoryInput = Pick<Category, 'name' | 'icon' | 'colour'>;

function rowToCategory(row: CategoryRow): Category {
  return {
    id: row.id,
    name: row.name,
    icon: row.icon,
    colour: isPaletteKey(row.colour) ? row.colour : 'stone',
    isCustom: row.is_custom === 1,
    sortOrder: row.sort_order,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

/** Built-in categories first, in their fixed order, then custom ones in the order they were made. */
export async function listCategories(db: SQLiteDatabase): Promise<Category[]> {
  const rows = await db.getAllAsync<CategoryRow>('SELECT * FROM categories ORDER BY sort_order, name');
  return rows.map(rowToCategory);
}

function checkCategory(input: CategoryInput) {
  if (!input.name.trim()) throw new Error('A category needs a name.');
  if (!input.icon) throw new Error('A category needs an icon.');
}

async function requireCustom(db: SQLiteDatabase, id: string) {
  const row = await db.getFirstAsync<{ is_custom: number }>('SELECT is_custom FROM categories WHERE id = ?', id);
  if (!row) throw new Error('That category no longer exists.');
  if (row.is_custom !== 1) throw new Error('Built-in categories can’t be changed.');
}

export async function createCategory(db: SQLiteDatabase, input: CategoryInput, now: Date = new Date()): Promise<string> {
  checkCategory(input);
  const id = newId();
  const timestamp = now.toISOString();
  await db.runAsync(
    `INSERT INTO categories (id, name, icon, colour, is_custom, sort_order, created_at, updated_at)
     VALUES (?, ?, ?, ?, 1, (SELECT COALESCE(MAX(sort_order), -1) + 1 FROM categories), ?, ?)`,
    id,
    input.name.trim(),
    input.icon,
    input.colour,
    timestamp,
    timestamp,
  );
  return id;
}

/** Only custom categories can be edited. */
export async function updateCategory(db: SQLiteDatabase, id: string, input: CategoryInput, now: Date = new Date()): Promise<void> {
  checkCategory(input);
  await requireCustom(db, id);
  await db.runAsync(
    'UPDATE categories SET name = ?, icon = ?, colour = ?, updated_at = ? WHERE id = ?',
    input.name.trim(),
    input.icon,
    input.colour,
    now.toISOString(),
    id,
  );
}

/**
 * Only custom categories can be deleted. Items in it are kept, without a
 * category. The foreign keys would do that too, but explicit updates make sure
 * the live screens hear about the change.
 */
export async function deleteCategory(db: SQLiteDatabase, id: string): Promise<void> {
  await requireCustom(db, id);
  await db.withTransactionAsync(async () => {
    await db.runAsync('UPDATE events SET category_id = NULL WHERE category_id = ?', id);
    await db.runAsync('UPDATE activities SET category_id = NULL WHERE category_id = ?', id);
    await db.runAsync('DELETE FROM categories WHERE id = ?', id);
  });
}
