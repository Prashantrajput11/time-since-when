import { addDays, addYears, formatDate, parseDate, type CivilDate } from '@/domain/calculations';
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
      id: 'example-rent',
      title: 'Rent',
      type: 'countdown',
      categoryId: 'home-bills',
      eventDate: addDays(today, 6),
      icon: 'home',
      colour: 'butter',
      recurrence: { frequency: 'monthly', interval: 1 },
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

/** A made-up activity: a yearly vaccination, last done almost a year ago, so it's due in 12 days. */
export function exampleActivity(today: CivilDate): ActivityWithLogs {
  const last = addYears(addDays(today, 12), -1);
  const created = parseDate(addYears(last, -2));
  const createdAt = new Date(created.year, created.month - 1, created.day, 12).toISOString();
  return {
    activity: {
      id: 'example-vaccination',
      title: 'Bruno’s vaccination',
      categoryId: 'pets',
      icon: 'vaccines',
      colour: 'mint',
      targetInterval: { frequency: 'yearly', interval: 1 },
      reminders: null,
      isFavourite: false,
      isArchived: false,
      createdAt,
      updatedAt: createdAt,
    },
    logs: { count: 3, first: addYears(last, -2), last },
  };
}
