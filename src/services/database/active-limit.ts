import type { SQLiteDatabase } from 'expo-sqlite';

/** A create, duplicate or restore from the archive would take the active items past the limit. Nothing was saved. */
export class ActiveLimitError extends Error {
  constructor(readonly limit: number) {
    super(`You can track ${limit} active days for free. Archive one or unlock unlimited days.`);
    this.name = 'ActiveLimitError';
  }
}

/** How many countdowns, since days and activities aren't archived. */
export const ACTIVE_COUNT_SQL =
  '(SELECT COUNT(*) FROM events WHERE is_archived = 0) + (SELECT COUNT(*) FROM activities WHERE is_archived = 0)';

/**
 * A condition for the statement that adds the item, so the count and the
 * change are one statement and two saves at once can't both slip in. Binds
 * the limit twice: `...limitParams(limit)`. A null limit always passes.
 */
export const UNDER_LIMIT_SQL = `(? IS NULL OR ${ACTIVE_COUNT_SQL} < ?)`;

export const limitParams = (limit: number | null) => [limit, limit] as const;

export async function countActive(db: SQLiteDatabase): Promise<number> {
  const row = await db.getFirstAsync<{ count: number }>(`SELECT ${ACTIVE_COUNT_SQL} AS count`);
  return row?.count ?? 0;
}
