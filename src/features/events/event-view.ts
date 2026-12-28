import {
  addDays,
  countdownProgress,
  countdownState,
  nextOccurrence,
  previousOccurrence,
  sinceState,
  today as localToday,
  type CivilDate,
  type CountdownState,
  type RecurrenceRule,
  type SinceState,
} from '@/domain/calculations';
import type { DayEvent } from '@/domain/models';
import { dayUnit, formatCount, formatFullDate, formatInterval, formatLongDateWithYear, formatShortDate } from '@/lib/format-date';

/** How one event looks today: the numbers and words every card and screen shows. */
export interface EventView {
  event: DayEvent;
  state: CountdownState | SinceState;
  /** The big number or word: '14', '2,492', 'Today'. */
  value: string;
  /** Next to the number: 'days left', 'days', 'days ago'. */
  unit: string;
  /** 'Countdown' or 'Since'. */
  typeLabel: string;
  /** 'Fri, 25 Dec' or 'Since 14 Feb 2020'. */
  dateLine: string;
  /** On a page's coloured strip: the date without the repeat, 'Fri, 25 Dec' or 'Since 14 Feb 2020'. */
  stripLabel: string;
  /** 'Every year', or null when it doesn't repeat. Only countdowns say it. */
  repeatLabel: string | null;
  /** The date the counter is about: the next occurrence for countdowns, the start for since. */
  focusDate: CivilDate;
  isUpcoming: boolean;
  isDone: boolean;
  /** For screen readers: 'Goa trip, 14 days left, Fri, 25 Dec'. */
  summary: string;
}

/** 'Every year', 'Every 6 months', with ' until 1 Jun 2027' when it ends. */
export function describeRule(rule: RecurrenceRule): string {
  const base = formatInterval(rule);
  return rule.endDate ? `${base} until ${formatFullDate(rule.endDate)}` : base;
}

export function describeEvent(event: DayEvent, today: CivilDate): EventView {
  if (event.type === 'since') {
    const state = sinceState(event.eventDate, event.recurrence, today);
    const value = state.kind === 'elapsed' ? state.days : state.daysUntil;
    const unit = state.kind === 'elapsed' ? dayUnit(value) : `${dayUnit(value)} to go`;
    const dateLine = `Since ${formatFullDate(event.eventDate)}`;
    return {
      event,
      state,
      value: formatCount(value),
      unit,
      typeLabel: 'Since',
      dateLine,
      stripLabel: dateLine,
      repeatLabel: null,
      focusDate: event.eventDate,
      isUpcoming: false,
      isDone: false,
      summary: `${event.title}, ${formatCount(value)} ${unit}, ${dateLine}`,
    };
  }

  const state = countdownState(event.eventDate, event.recurrence, today);
  const repeatLabel = event.recurrence ? describeRule(event.recurrence) : null;
  const stripLabel = formatShortDate(state.target);
  const dateLine = repeatLabel ? `${stripLabel} · ${repeatLabel.toLowerCase()}` : stripLabel;
  const [value, unit] =
    state.kind === 'upcoming'
      ? [formatCount(state.daysLeft), `${dayUnit(state.daysLeft)} left`]
      : state.kind === 'today'
        ? ['Today', '']
        : [formatCount(state.daysAgo), `${dayUnit(state.daysAgo)} ago`];
  return {
    event,
    state,
    value,
    unit,
    typeLabel: 'Countdown',
    dateLine,
    stripLabel,
    repeatLabel,
    focusDate: state.target,
    isUpcoming: state.kind !== 'done',
    isDone: state.kind === 'done',
    summary: `${event.title}, ${state.kind === 'today' ? 'today' : `${value} ${unit}`}${state.kind === 'done' ? ', done' : ''}, ${dateLine}`,
  };
}

/** The local date an event was created on. */
export function createdOn(event: DayEvent): CivilDate {
  return localToday(new Date(event.createdAt));
}

/**
 * How much of the wait for a countdown has passed: since the previous
 * occurrence for repeating events, since creation otherwise. Null when there's
 * no meaningful span or the countdown isn't upcoming.
 */
export function waitProgress(view: EventView, today: CivilDate): number | null {
  if (view.event.type !== 'countdown' || view.state.kind !== 'upcoming') return null;
  const created = createdOn(view.event);
  const previous = view.event.recurrence
    ? previousOccurrence(view.event.eventDate, view.event.recurrence, addDays(view.state.target, -1))
    : null;
  const start = previous && previous > created ? previous : created;
  const progress = countdownProgress(start, view.state.target, today);
  // Nothing has passed yet on the day it was created: a 0% bar says nothing.
  return progress === 0 ? null : progress;
}

const YEARLY: RecurrenceRule = { frequency: 'yearly', interval: 1, endDate: null };

/**
 * Whether today gets a little celebration on the detail screen: a countdown's
 * day, or for a since day its anniversary (or its own repeat, say every
 * month) and every 100th day. The same days the calendar marks, bar day one.
 */
export function celebrates({ event, state }: EventView, today: CivilDate): boolean {
  if (state.kind === 'today') return true;
  if (state.kind !== 'elapsed' || state.days === 0) return false;
  return state.days % 100 === 0 || nextOccurrence(event.eventDate, event.recurrence ?? YEARLY, today) === today;
}

/** Under the big number on the detail screen and a shared card: 'Friday, 25 December 2026', 'Since Friday, 14 February 2020'. */
export function longDateLine({ event, focusDate }: EventView): string {
  return event.type === 'since' ? `Since ${formatLongDateWithYear(event.eventDate)}` : formatLongDateWithYear(focusDate);
}

/**
 * What's sent with the card, or on its own when there's no image:
 * 'Goa trip: 14 days left, Friday, 25 December 2026', 'Quit sugar: 120 days since Friday, 14 August 2026'.
 */
export function shareText(view: EventView): string {
  const { event } = view;
  const count = view.state.kind === 'today' ? 'today' : `${view.value} ${view.unit}`;
  return event.type === 'since'
    ? `${event.title}: ${count} since ${formatLongDateWithYear(event.eventDate)}`
    : `${event.title}: ${count}, ${formatLongDateWithYear(view.focusDate)}`;
}
