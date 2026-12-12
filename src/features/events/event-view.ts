import {
  addDays,
  countdownProgress,
  countdownState,
  previousOccurrence,
  sinceState,
  today as localToday,
  type CivilDate,
  type CountdownState,
  type RecurrenceRule,
  type SinceState,
} from '@/domain/calculations';
import type { DayEvent } from '@/domain/models';
import { dayUnit, formatCount, formatFullDate, formatInterval, formatShortDate } from '@/lib/format-date';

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
      focusDate: event.eventDate,
      isUpcoming: false,
      isDone: false,
      summary: `${event.title}, ${formatCount(value)} ${unit}, ${dateLine}`,
    };
  }

  const state = countdownState(event.eventDate, event.recurrence, today);
  const repeat = event.recurrence ? ` · ${describeRule(event.recurrence).toLowerCase()}` : '';
  const dateLine = `${formatShortDate(state.target)}${repeat}`;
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
