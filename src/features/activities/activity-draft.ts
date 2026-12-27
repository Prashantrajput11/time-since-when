import { compareDates, isCivilDate, MAX_INTERVAL, type CivilDate, type Frequency } from '@/domain/calculations';
import type { Activity, Category, IconName, PaletteKey, ReminderSettings } from '@/domain/models';
import { DEFAULT_LOOK, resolveLook, TITLE_MAX_LENGTH } from '@/features/common/look';
import type { ReminderSource } from '@/features/reminders/reminder-plan';
import type { ActivityInput, OccurrenceInput } from '@/services/database';

/** What the activity form holds while the user types. */
export interface ActivityDraft {
  title: string;
  categoryId: string | null;
  icon: IconName;
  colour: PaletteKey;
  /** Only when creating: becomes the first log. Null for "not done yet". */
  lastDone: CivilDate | null;
  hasTarget: boolean;
  frequency: Frequency;
  interval: number;
  /** Saved only with a target: reminders count back from the due date. */
  reminders: ReminderSettings | null;
  isFavourite: boolean;
}

export const LOG_NOTE_MAX_LENGTH = 200;

export function emptyActivityDraft(today: CivilDate): ActivityDraft {
  return {
    title: '',
    categoryId: null,
    ...DEFAULT_LOOK.activity,
    lastDone: today,
    hasTarget: false,
    frequency: 'weekly',
    interval: 1,
    reminders: null,
    isFavourite: false,
  };
}

export function draftFromActivity(activity: Activity, categories: readonly Category[] = []): ActivityDraft {
  const look = resolveLook(activity, 'activity', categories.find((c) => c.id === activity.categoryId));
  return {
    title: activity.title,
    categoryId: activity.categoryId,
    ...look,
    lastDone: null,
    hasTarget: activity.targetInterval !== null,
    frequency: activity.targetInterval?.frequency ?? 'weekly',
    interval: activity.targetInterval?.interval ?? 1,
    reminders: activity.reminders,
    isFavourite: activity.isFavourite,
  };
}

/** The draft as reminders see it. `lastDone` is the latest log when editing. */
export function draftReminderSource(draft: ActivityDraft, lastDone: CivilDate | null, id = 'draft'): ReminderSource {
  return {
    kind: 'activity',
    id,
    title: draft.title.trim() || 'Untitled',
    targetInterval: draft.hasTarget ? { frequency: draft.frequency, interval: draft.interval } : null,
    lastDone,
    reminders: draft.reminders,
  };
}

export function draftToActivityInput(draft: ActivityDraft): ActivityInput {
  return {
    title: draft.title.trim(),
    categoryId: draft.categoryId,
    icon: draft.icon,
    colour: draft.colour,
    targetInterval: draft.hasTarget ? { frequency: draft.frequency, interval: draft.interval } : null,
    reminders: draft.hasTarget ? draft.reminders : null,
    isFavourite: draft.isFavourite,
  };
}

/** The activity as it would be saved, for the form's live preview. `title` stands in while the name is empty. */
export function previewActivity(draft: ActivityDraft, { id, createdAt, title }: { id: string; createdAt: string; title: string }): Activity {
  const input = draftToActivityInput(draft);
  return { ...input, title: input.title || title, id, isArchived: false, createdAt, updatedAt: createdAt };
}

/** The log a new activity starts with, if the user has done it before. */
export function draftFirstLog(draft: ActivityDraft): OccurrenceInput | null {
  return draft.lastDone ? { occurrenceDate: draft.lastDone, note: null } : null;
}

export type ActivityDraftErrors = Partial<Record<'title' | 'lastDone' | 'interval' | 'reminders', string>>;

export function validateActivityDraft(draft: ActivityDraft, today: CivilDate): ActivityDraftErrors {
  const errors: ActivityDraftErrors = {};
  if (!draft.title.trim()) errors.title = 'Give it a name.';
  else if (draft.title.trim().length > TITLE_MAX_LENGTH) errors.title = `Keep it under ${TITLE_MAX_LENGTH} characters.`;

  if (draft.lastDone !== null) {
    if (!isCivilDate(draft.lastDone)) errors.lastDone = 'Pick a date.';
    else if (compareDates(draft.lastDone, today) > 0) errors.lastDone = 'Pick today or an earlier day.';
  }

  if (draft.hasTarget && (!Number.isInteger(draft.interval) || draft.interval < 1 || draft.interval > MAX_INTERVAL)) {
    errors.interval = `Use a whole number from 1 to ${MAX_INTERVAL}.`;
  }
  if (draft.hasTarget && draft.reminders?.offsetsDays.length === 0) errors.reminders = 'Pick at least one, or turn reminders off.';
  return errors;
}

export type LogErrors = Partial<Record<'date' | 'note', string>>;

/** A log is for something already done: today or earlier. */
export function validateLog(log: OccurrenceInput, today: CivilDate): LogErrors {
  const errors: LogErrors = {};
  if (!isCivilDate(log.occurrenceDate)) errors.date = 'Pick a date.';
  else if (compareDates(log.occurrenceDate, today) > 0) errors.date = 'Pick today or an earlier day.';
  if ((log.note?.trim().length ?? 0) > LOG_NOTE_MAX_LENGTH) errors.note = `Keep it under ${LOG_NOTE_MAX_LENGTH} characters.`;
  return errors;
}
