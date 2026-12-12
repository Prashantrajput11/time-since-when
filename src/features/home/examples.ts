import { addDays, formatDate, parseDate, type CivilDate } from '@/domain/calculations';
import type { DayEvent } from '@/domain/models';
import type { ActivityWithLogs } from '@/services/database';

/**
 * Made-up events that show what Home will look like before anything is added.
 * Dates are relative to today and go through the real date engine and cards.
 */
export function exampleEvents(today: CivilDate): DayEvent[] {
  const created = parseDate(addDays(today, -21));
  const createdAt = new Date(created.year, created.month - 1, created.day, 12).toISOString();
  const base = {
    coverImageUri: null,
    reminders: null,
    isFavourite: false,
    isArchived: false,
    createdAt,
    updatedAt: createdAt,
  };
  // A birthday 46 days from now, first celebrated in 1968 (a leap year, so 29 Feb works too).
  const { month, day } = parseDate(addDays(today, 46));
  return [
    {
      ...base,
      id: 'example-trip',
      title: 'Goa trip',
      type: 'countdown',
      categoryId: 'travel',
      eventDate: addDays(today, 14),
      icon: 'flight',
      colour: 'sky',
      recurrence: null,
    },
    {
      ...base,
      id: 'example-birthday',
      title: 'Mum’s birthday',
      type: 'countdown',
      categoryId: 'birthday',
      eventDate: formatDate({ year: 1968, month, day }),
      icon: 'cake',
      colour: 'coral',
      recurrence: { frequency: 'yearly', interval: 1 },
    },
    {
      ...base,
      id: 'example-together',
      title: 'Together',
      type: 'since',
      categoryId: 'relationships',
      eventDate: '2020-02-14',
      icon: 'favorite',
      colour: 'rose',
      recurrence: { frequency: 'yearly', interval: 1 },
    },
  ];
}

/** A made-up activity: a haircut every four weeks, last done 24 days ago, so it's due in 4. */
export function exampleActivity(today: CivilDate): ActivityWithLogs {
  const created = parseDate(addDays(today, -140));
  const createdAt = new Date(created.year, created.month - 1, created.day, 12).toISOString();
  return {
    activity: {
      id: 'example-haircut',
      title: 'Haircut',
      categoryId: 'personal',
      icon: 'content_cut',
      colour: 'sand',
      targetInterval: { frequency: 'weekly', interval: 4 },
      reminders: null,
      isFavourite: false,
      isArchived: false,
      createdAt,
      updatedAt: createdAt,
    },
    logs: { count: 5, first: addDays(today, -24 - 4 * 29), last: addDays(today, -24) },
  };
}
