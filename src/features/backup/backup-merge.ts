import type { Category } from '@/domain/models';
import { formatCount } from '@/lib/format-date';
import type { BackupData, BackupMerge } from '@/services/database';

export interface MergePlan {
  /** What to write. Rows already here and no older than the backup's are left out. */
  merge: BackupMerge;
  /** Countdowns, since days and activities that aren't on this phone. */
  addedItems: number;
  /** Ones that are, but in an older version. */
  updatedItems: number;
  addedLogs: number;
}

const sameName = (a: string, b: string) => a.trim().localeCompare(b.trim(), undefined, { sensitivity: 'base' }) === 0;

/** Splits incoming rows into new ones and newer versions of current ones. On a tie, what's here stays. */
function compareRows<T extends { id: string; updatedAt: string }>(incoming: readonly T[], current: readonly T[]) {
  const here = new Map(current.map((row) => [row.id, row]));
  const added = incoming.filter((row) => !here.has(row.id));
  const updated = incoming.filter((row) => {
    const existing = here.get(row.id);
    return existing !== undefined && row.updatedAt > existing.updatedAt;
  });
  return { added, updated };
}

/**
 * Works out how to bring a backup into what's already here. Nothing here is
 * ever removed: new items are added, and where both have an item the newer
 * version wins.
 *
 * @param categories every category on this phone, built-in ones included
 */
export function planMerge(backup: BackupData, current: BackupData, categories: readonly Category[]): MergePlan {
  const known = [...categories];
  const categoryWrites: Category[] = [];
  /** Backup category id → the id it has here. */
  const categoryIds = new Map(categories.map((category) => [category.id, category.id]));

  for (const category of backup.categories) {
    const index = known.findIndex(({ id }) => id === category.id);
    const namesake = known.find(({ id, name }) => id !== category.id && sameName(name, category.name));
    if (index >= 0) {
      const existing = known[index];
      // Names are unique, so a rename that would clash is left alone.
      if (existing.isCustom && !namesake && category.updatedAt > existing.updatedAt) {
        known[index] = { ...category, sortOrder: existing.sortOrder };
        categoryWrites.push(known[index]);
      }
    } else if (namesake) {
      categoryIds.set(category.id, namesake.id);
    } else {
      const added = { ...category, sortOrder: Math.max(-1, ...known.map(({ sortOrder }) => sortOrder)) + 1 };
      known.push(added);
      categoryWrites.push(added);
      categoryIds.set(category.id, category.id);
    }
  }

  const withCategory = <T extends { categoryId: string | null }>(row: T): T => ({
    ...row,
    categoryId: row.categoryId === null ? null : (categoryIds.get(row.categoryId) ?? null),
  });

  const events = compareRows(backup.events, current.events);
  const activities = compareRows(backup.activities, current.activities);
  const activityIds = new Set([...current.activities, ...backup.activities].map(({ id }) => id));
  const logs = compareRows(
    backup.occurrences.filter(({ activityId }) => activityIds.has(activityId)),
    current.occurrences,
  );

  return {
    merge: {
      categories: categoryWrites,
      events: [...events.added, ...events.updated].map(withCategory),
      activities: [...activities.added, ...activities.updated].map(withCategory),
      occurrences: [...logs.added, ...logs.updated],
      preferences: Object.fromEntries(Object.entries(backup.preferences).filter(([key]) => !(key in current.preferences))),
    },
    addedItems: events.added.length + activities.added.length,
    updatedItems: events.updated.length + activities.updated.length,
    addedLogs: logs.added.length,
  };
}

/** True when the backup has nothing this phone is missing. */
export const isEmptyMerge = ({ merge }: MergePlan) =>
  merge.categories.length + merge.events.length + merge.activities.length + merge.occurrences.length === 0 &&
  Object.keys(merge.preferences).length === 0;

export const hasAnythingToBackUp = (data: BackupData) => data.categories.length + data.events.length + data.activities.length > 0;

const count = (n: number, one: string, many: string) => (n === 0 ? [] : [`${formatCount(n)} ${n === 1 ? one : many}`]);

const joinWords = (parts: readonly string[]) =>
  parts.length < 2 ? (parts[0] ?? '') : `${parts.slice(0, -1).join(', ')} and ${parts[parts.length - 1]}`;

/** '3 items and 40 logs added. 1 item updated.' Empty when only categories and settings came back. */
export function describeRestored(plans: readonly MergePlan[]): string {
  const total = (pick: (plan: MergePlan) => number) => plans.reduce((sum, plan) => sum + pick(plan), 0);
  const added = joinWords([
    ...count(total((plan) => plan.addedItems), 'item', 'items'),
    ...count(total((plan) => plan.addedLogs), 'log', 'logs'),
  ]);
  const updated = count(total((plan) => plan.updatedItems), 'item', 'items');
  return [added && `${added} added.`, updated.length > 0 && `${updated[0]} updated.`].filter(Boolean).join(' ');
}
