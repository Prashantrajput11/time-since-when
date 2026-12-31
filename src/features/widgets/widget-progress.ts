import { compareDates, countdownProgress, daysBetween, type CivilDate } from '@/domain/calculations';

import type { WidgetItem } from './widget-snapshot';

/*
 * How far along an item is, for the Orbit ring and the Journey grid. Worked out
 * from a widget's item (the snapshot), because the widgets do it themselves in
 * Kotlin (WidgetStyles.kt, `progressOf`) on days the app doesn't run. The same
 * rules as the app's bars: waitProgress in event-view.ts and targetProgress in
 * activity-view.ts. Cases in widget-parity.json hold the two together.
 */

/**
 * 0 to 1, or null when there's no honest answer, in which case the designs show
 * a neutral ring or grid and no percentage:
 * - countdown: from the previous date of a repeat (or the day it was added) to
 *   the next date; null once every date has passed, or on its first day;
 * - activity: from the last log to when the target says it's due; null without
 *   a log or a target;
 * - since day: always null, as there's nothing to count towards.
 */
export function widgetProgress(item: WidgetItem, today: CivilDate): number | null {
  switch (item.kind) {
    case 'since':
      return null;
    case 'activity': {
      if (item.lastDone === null || item.due === null) return null;
      const gap = daysBetween(item.lastDone, item.due);
      if (gap <= 0) return null;
      return Math.min(1, Math.max(0, daysBetween(item.lastDone, today) / gap));
    }
    case 'countdown': {
      const next = item.dates.find((date) => compareDates(date, today) >= 0);
      if (next === undefined || item.createdOn === null) return null;
      // The date before `next`: an earlier one in the list, or the last one before the snapshot.
      const earlier = [...item.dates, ...(item.last ? [item.last] : [])].filter((date) => compareDates(date, next) < 0);
      const previous = earlier.reduce<CivilDate | null>((latest, date) => (latest === null || compareDates(date, latest) > 0 ? date : latest), null);
      const start = previous !== null && compareDates(previous, item.createdOn) > 0 ? previous : item.createdOn;
      const progress = countdownProgress(start, next, today);
      // Nothing has passed yet on the day it was added: an empty ring says nothing.
      return progress === 0 ? null : progress;
    }
  }
}
