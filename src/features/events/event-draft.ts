import { compareDates, isCivilDate, MAX_INTERVAL, nextOccurrence, type CivilDate, type Frequency } from '@/domain/calculations';
import type { Category, DayEvent, EventType, IconName, PaletteKey, ReminderSettings } from '@/domain/models';
import { DEFAULT_LOOK, resolveLook, TITLE_MAX_LENGTH } from '@/features/common/look';
import { reminderBlocker, type ReminderSource } from '@/features/reminders/reminder-plan';
import type { EventInput } from '@/services/database';

/** What the create/edit form holds while the user types. */
export interface EventDraft {
  type: EventType;
  title: string;
  eventDate: CivilDate;
  categoryId: string | null;
  icon: IconName;
  colour: PaletteKey;
  coverImageUri: string | null;
  repeats: boolean;
  frequency: Frequency;
  interval: number;
  endDate: CivilDate | null;
  /** Kept while the form is open even when the type or Repeats rules them out; saved only when they apply. */
  reminders: ReminderSettings | null;
  isFavourite: boolean;
}

export function emptyDraft(type: EventType, today: CivilDate): EventDraft {
  return {
    type,
    title: '',
    eventDate: today,
    categoryId: null,
    ...DEFAULT_LOOK[type],
    coverImageUri: null,
    repeats: false,
    frequency: 'yearly',
    interval: 1,
    endDate: null,
    reminders: null,
    isFavourite: false,
  };
}

export function draftFromEvent(event: DayEvent, categories: readonly Category[] = []): EventDraft {
  const look = resolveLook(event, event.type, categories.find((c) => c.id === event.categoryId));
  return {
    type: event.type,
    title: event.title,
    eventDate: event.eventDate,
    categoryId: event.categoryId,
    ...look,
    coverImageUri: event.coverImageUri,
    repeats: event.recurrence !== null,
    frequency: event.recurrence?.frequency ?? 'yearly',
    interval: event.recurrence?.interval ?? 1,
    endDate: event.recurrence?.endDate ?? null,
    reminders: event.reminders,
    isFavourite: event.isFavourite,
  };
}

/** The draft as reminders see it, for the form's reminder section. */
export function draftReminderSource(draft: EventDraft, id = 'draft'): ReminderSource {
  return {
    kind: draft.type,
    id,
    title: draft.title.trim() || 'Untitled',
    eventDate: draft.eventDate,
    recurrence: draft.repeats ? { frequency: draft.frequency, interval: draft.interval, endDate: draft.endDate } : null,
    reminders: draft.reminders,
  };
}

/** Reminders as they'll be saved: none when the item can't have them. */
const savedReminders = (draft: EventDraft) => (reminderBlocker(draftReminderSource(draft)) ? null : draft.reminders);

export function draftToInput(draft: EventDraft): EventInput {
  return {
    type: draft.type,
    title: draft.title.trim(),
    eventDate: draft.eventDate,
    categoryId: draft.categoryId,
    icon: draft.icon,
    colour: draft.colour,
    coverImageUri: draft.coverImageUri,
    recurrence: draft.repeats ? { frequency: draft.frequency, interval: draft.interval, endDate: draft.endDate } : null,
    reminders: savedReminders(draft),
    isFavourite: draft.isFavourite,
  };
}

/** What a preview needs besides the draft: the item's id and created time, and a name while it has none. */
export interface PreviewBasis {
  id: string;
  createdAt: string;
  /** Stands in for an empty name, e.g. 'Goa trip'. */
  title: string;
}

/**
 * The event as it would be saved, for the form's live preview. A repeat the
 * form shows as wrong is left out, so the preview never counts with it.
 */
export function previewEvent(draft: EventDraft, { id, createdAt, title }: PreviewBasis, errors: DraftErrors = {}): DayEvent {
  const ruleIsWrong = Boolean(errors.interval || errors.endDate);
  const input = draftToInput(ruleIsWrong ? { ...draft, repeats: false } : draft);
  return { ...input, title: input.title || title, id, isArchived: false, createdAt, updatedAt: createdAt };
}

export type DraftErrors = Partial<Record<'title' | 'eventDate' | 'interval' | 'endDate' | 'reminders', string>>;

/**
 * Problems that would stop the draft from saving. `originalDate` is the stored
 * date when editing, so an event whose day has passed can still be renamed.
 */
export function validateDraft(draft: EventDraft, today: CivilDate, originalDate?: CivilDate): DraftErrors {
  const errors: DraftErrors = {};
  if (!draft.title.trim()) errors.title = 'Give it a name.';
  else if (draft.title.trim().length > TITLE_MAX_LENGTH) errors.title = `Keep it under ${TITLE_MAX_LENGTH} characters.`;

  if (!isCivilDate(draft.eventDate)) {
    errors.eventDate = 'Pick a date.';
    return errors;
  }
  const dateChanged = draft.eventDate !== originalDate;
  if (draft.type === 'since' && compareDates(draft.eventDate, today) > 0) {
    errors.eventDate = 'A day you count from has to be today or earlier.';
  } else if (draft.type === 'countdown' && !draft.repeats && dateChanged && compareDates(draft.eventDate, today) < 0) {
    errors.eventDate = 'Pick today or a later date, or turn on Repeats.';
  }

  if (savedReminders(draft)?.offsetsDays.length === 0) errors.reminders = 'Pick at least one, or turn reminders off.';

  if (draft.repeats) {
    if (!Number.isInteger(draft.interval) || draft.interval < 1 || draft.interval > MAX_INTERVAL) {
      errors.interval = `Use a whole number from 1 to ${MAX_INTERVAL}.`;
    } else if (draft.endDate !== null) {
      if (compareDates(draft.endDate, draft.eventDate) < 0) {
        errors.endDate = 'The end date has to be on or after the start date.';
      } else if (
        draft.type === 'countdown' &&
        nextOccurrence(draft.eventDate, { frequency: draft.frequency, interval: draft.interval, endDate: draft.endDate }, today) === null
      ) {
        errors.endDate = 'This series has already ended. Pick a later end date.';
      }
    }
  }
  return errors;
}

export const hasErrors = (errors: DraftErrors) => Object.keys(errors).length > 0;
