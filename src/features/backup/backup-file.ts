import { isCivilDate, isValidRule, isValidTarget, type RecurrenceRule, type TargetInterval } from '@/domain/calculations';
import {
  PALETTE_KEYS,
  type Activity,
  type ActivityOccurrence,
  type Category,
  type DayEvent,
  type PaletteKey,
  type ReminderSettings,
  type Timestamp,
} from '@/domain/models';
import { isPreference, isTimeOfDay, type BackupData } from '@/services/database';

/*
 * A backup is one JSON file with everything but the cover photos. In it, an
 * event's `coverImageUri` is only the photo's file name; the photos are kept
 * beside it, one file each, so a photo is sent once and not with every change.
 */

const FORMAT = 'days-tracker-backup';
/** Raise it only when older versions of the app couldn't read the file correctly. */
export const BACKUP_VERSION = 1;

/** A backup that can't be read. The message is for the user. */
export class BackupFileError extends Error {
  constructor(
    message: string,
    /** Made by a newer app: the file is fine and must be left alone. */
    readonly newer = false,
  ) {
    super(message);
  }
}

/** A photo's file name; null for anything that isn't a plain one. */
export function coverNameOf(uri: string | null): string | null {
  const name = uri?.split('/').pop() ?? '';
  return /^[\w-]{1,80}\.(jpg|jpeg|png|webp|heic)$/.test(name) ? name : null;
}

/**
 * `legacyUnlimited` says whether the installation is free of the active-item
 * limit; null, before the limit is on, leaves it out, and a backup without it
 * counts as made before the limit. Older apps ignore it.
 */
export function encodeBackup(data: BackupData, made: { at: Timestamp; appVersion: string; legacyUnlimited?: boolean | null }): string {
  const events = data.events.map((event) => ({ ...event, coverImageUri: coverNameOf(event.coverImageUri) }));
  const legacy = typeof made.legacyUnlimited === 'boolean' ? { legacyUnlimited: made.legacyUnlimited } : {};
  return JSON.stringify({
    format: FORMAT,
    version: BACKUP_VERSION,
    exportedAt: made.at,
    appVersion: made.appVersion,
    ...legacy,
    data: { ...data, events },
  });
}

export interface ReadBackup {
  exportedAt: Timestamp;
  /** Whether the installation that made it is free of the limit; null when made before the limit, so free of it too. */
  legacyUnlimited: boolean | null;
  /** Checked: only valid rows. An event's `coverImageUri` is a file name. */
  data: BackupData;
  /** Rows left out because they couldn't be read. */
  skipped: number;
}

/** Opens a backup and checks every row in it. Throws `BackupFileError` if it can't. */
export function readBackup(text: string): ReadBackup {
  const contents = parseContents(text);
  const exportedAt = toTimestamp(contents.exportedAt) ?? new Date(0).toISOString();
  const data = isRecord(contents.data) ? contents.data : {};

  let skipped = 0;
  const rows = <T extends { id: string }>(value: unknown, read: (row: Fields, fallback: Timestamp) => T | null): T[] => {
    const found = new Map<string, T>();
    for (const item of Array.isArray(value) ? value : []) {
      const row = isRecord(item) ? read(item, exportedAt) : null;
      if (row) found.set(row.id, row);
      else skipped += 1;
    }
    return [...found.values()];
  };

  return {
    exportedAt,
    legacyUnlimited: typeof contents.legacyUnlimited === 'boolean' ? contents.legacyUnlimited : null,
    data: {
      categories: rows(data.categories, readCategory),
      events: rows(data.events, readEvent),
      activities: rows(data.activities, readActivity),
      occurrences: rows(data.occurrences, readOccurrence),
      preferences: Object.fromEntries(
        Object.entries(isRecord(data.preferences) ? data.preferences : {}).filter(([key, value]) => isPreference(key, value)),
      ),
    },
    skipped,
  };
}

type Fields = Record<string, unknown>;
const isRecord = (value: unknown): value is Fields => typeof value === 'object' && value !== null && !Array.isArray(value);

function parseContents(text: string): Fields {
  let contents: unknown = null;
  try {
    contents = JSON.parse(text);
  } catch {
    // Reported below.
  }
  if (!isRecord(contents) || contents.format !== FORMAT || typeof contents.version !== 'number') {
    throw new BackupFileError('A backup in your Google Drive is damaged and can’t be read.');
  }
  if (contents.version > BACKUP_VERSION) {
    throw new BackupFileError('Your backup was made by a newer version of Days Tracker. Update the app to use it.', true);
  }
  return contents;
}

const toText = (value: unknown): string | null => (typeof value === 'string' && value.trim() ? value.trim() : null);
const toColour = (value: unknown): PaletteKey | null => PALETTE_KEYS.find((key) => key === value) ?? null;

/** Always written the same way, so two can be compared as text. */
function toTimestamp(value: unknown): Timestamp | null {
  const time = typeof value === 'string' ? Date.parse(value) : NaN;
  return Number.isNaN(time) ? null : new Date(time).toISOString();
}

const times = (row: Fields, fallback: Timestamp) => ({
  createdAt: toTimestamp(row.createdAt) ?? fallback,
  updatedAt: toTimestamp(row.updatedAt) ?? fallback,
});

function toReminders(value: unknown): ReminderSettings | null {
  if (!isRecord(value) || !Array.isArray(value.offsetsDays) || typeof value.time !== 'string' || !isTimeOfDay(value.time)) return null;
  const offsetsDays = value.offsetsDays.filter((n): n is number => Number.isInteger(n) && n >= 0);
  return offsetsDays.length > 0 ? { offsetsDays, time: value.time } : null;
}

function toRule(value: unknown, start: string): RecurrenceRule | null {
  if (!isRecord(value)) return null;
  const rule = { frequency: value.frequency, interval: value.interval, endDate: value.endDate ?? null } as RecurrenceRule;
  return isValidRule(rule, start) ? rule : null;
}

function toTarget(value: unknown): TargetInterval | null {
  if (!isRecord(value)) return null;
  const target = { frequency: value.frequency, interval: value.interval } as TargetInterval;
  return isValidTarget(target) ? target : null;
}

function readCategory(row: Fields, fallback: Timestamp): Category | null {
  const id = toText(row.id);
  const name = toText(row.name);
  if (!id || !name) return null;
  return {
    id,
    name,
    icon: toText(row.icon) ?? 'category',
    colour: toColour(row.colour) ?? 'stone',
    isCustom: true,
    sortOrder: 0, // set when it's merged
    ...times(row, fallback),
  };
}

function readEvent(row: Fields, fallback: Timestamp): DayEvent | null {
  const id = toText(row.id);
  const title = toText(row.title);
  const { type, eventDate } = row;
  if (!id || !title || (type !== 'countdown' && type !== 'since') || !isCivilDate(eventDate)) return null;
  return {
    id,
    title,
    type,
    categoryId: toText(row.categoryId),
    eventDate,
    icon: toText(row.icon),
    colour: toColour(row.colour),
    coverImageUri: coverNameOf(toText(row.coverImageUri)),
    recurrence: toRule(row.recurrence, eventDate),
    reminders: toReminders(row.reminders),
    isFavourite: row.isFavourite === true,
    isArchived: row.isArchived === true,
    ...times(row, fallback),
  };
}

function readActivity(row: Fields, fallback: Timestamp): Activity | null {
  const id = toText(row.id);
  const title = toText(row.title);
  if (!id || !title) return null;
  return {
    id,
    title,
    categoryId: toText(row.categoryId),
    icon: toText(row.icon),
    colour: toColour(row.colour),
    targetInterval: toTarget(row.targetInterval),
    reminders: toReminders(row.reminders),
    isFavourite: row.isFavourite === true,
    isArchived: row.isArchived === true,
    ...times(row, fallback),
  };
}

function readOccurrence(row: Fields, fallback: Timestamp): ActivityOccurrence | null {
  const id = toText(row.id);
  const activityId = toText(row.activityId);
  const { occurrenceDate } = row;
  if (!id || !activityId || !isCivilDate(occurrenceDate)) return null;
  return { id, activityId, occurrenceDate, note: toText(row.note), ...times(row, fallback) };
}
