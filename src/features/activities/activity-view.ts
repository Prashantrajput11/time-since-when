import { daysBetween, statsFromSummary, type ActivityStats, type CivilDate, type LogSummary } from '@/domain/calculations';
import type { Activity } from '@/domain/models';
import { dayUnit, formatCount, formatFullDate, formatInterval } from '@/lib/format-date';

/** Where an activity stands against its target. */
export interface DueStatus {
  kind: 'upcoming' | 'today' | 'overdue';
  /** Days until due, or days overdue; 0 on the day. */
  days: number;
  /** 'Due in 3 days', 'Due today', 'Overdue by 2 days'. */
  text: string;
}

/** How one activity looks today: the numbers and words every card and screen shows. */
export interface ActivityView {
  activity: Activity;
  stats: ActivityStats;
  /** The big number or word: '12', 'Today', 'Not yet'. */
  value: string;
  /** Next to the number: 'days since', or empty. */
  unit: string;
  typeLabel: 'Activity';
  /** 'Last done 29 Nov 2026' or 'Waiting for the first log'. */
  lastLine: string;
  /** 'Every 2 weeks', or null without a target. */
  targetText: string | null;
  /** Null without a target or before the first log. */
  due: DueStatus | null;
  /** On a page's coloured strip: when it's due, else the target, else when it was last done. */
  stripLabel: string;
  /** How much of the target gap has passed, 0 to 1. Null when there's no due date. */
  targetProgress: number | null;
  /** For screen readers: 'Haircut, 12 days since, last done 29 Nov 2026, due in 2 days'. */
  summary: string;
}

function dueStatus(stats: ActivityStats): DueStatus | null {
  const days = stats.dueInDays;
  if (days === null) return null;
  if (days === 0) return { kind: 'today', days: 0, text: 'Due today' };
  if (days > 0) return { kind: 'upcoming', days, text: days === 1 ? 'Due tomorrow' : `Due in ${formatCount(days)} days` };
  return { kind: 'overdue', days: -days, text: `Overdue by ${formatCount(-days)} ${dayUnit(-days)}` };
}

export function describeActivity(activity: Activity, logs: LogSummary, today: CivilDate): ActivityView {
  const stats = statsFromSummary(logs, today, activity.targetInterval);
  const due = dueStatus(stats);
  const targetText = activity.targetInterval ? formatInterval(activity.targetInterval) : null;

  let value: string;
  let unit: string;
  let spoken: string;
  if (stats.daysSince === null || stats.lastDate === null) {
    [value, unit, spoken] = ['Not yet', '', 'not logged yet'];
  } else if (stats.daysSince <= 0) {
    // A log dated in the future (only possible from stored data) also reads as today.
    [value, unit, spoken] = ['Today', '', 'done today'];
  } else {
    value = formatCount(stats.daysSince);
    unit = `${dayUnit(stats.daysSince)} since`;
    spoken = `${value} ${unit}`;
  }

  const lastLine = stats.lastDate ? `Last done ${formatFullDate(stats.lastDate)}` : 'Waiting for the first log';
  const stripLabel = due?.text ?? targetText ?? (stats.lastDate ? `Last ${formatFullDate(stats.lastDate)}` : 'Not logged yet');
  const targetGap = stats.lastDate && stats.nextDue ? daysBetween(stats.lastDate, stats.nextDue) : 0;
  const targetProgress =
    stats.daysSince !== null && targetGap > 0 ? Math.min(1, Math.max(0, stats.daysSince / targetGap)) : null;

  const summaryParts = [activity.title, spoken];
  if (stats.lastDate && value !== 'Today') summaryParts.push(`last done ${formatFullDate(stats.lastDate)}`);
  if (due) summaryParts.push(due.text.toLowerCase());

  return {
    activity,
    stats,
    value,
    unit,
    typeLabel: 'Activity',
    lastLine,
    targetText,
    due,
    stripLabel,
    targetProgress,
    summary: summaryParts.join(', '),
  };
}

/**
 * Activities with a target first, most overdue first; then those without one,
 * longest since first; then those never done.
 */
export function activityRank(view: ActivityView): [group: number, key: number] {
  const { stats } = view;
  if (stats.daysSince === null) return [2, 0];
  if (stats.dueInDays !== null) return [0, stats.dueInDays];
  return [1, -stats.daysSince];
}
