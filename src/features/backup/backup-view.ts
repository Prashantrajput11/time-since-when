import { daysBetween, today as dateOf, type CivilDate } from '@/domain/calculations';
import type { Timestamp } from '@/domain/models';
import { formatRelative, formatShortDate, formatTime } from '@/lib/format-date';
import type { BackupAccount } from '@/services/database';

/** Enough days that losing them would hurt. */
const OFFER_FROM_ITEMS = 3;
const SNOOZE_DAYS = 14;
const FAILING_DAYS = 7;

export type BackupNotice =
  /** Nobody is signed in, and there's something to lose. */
  | { kind: 'offer' }
  /** Google wants the user to sign in again. */
  | { kind: 'signIn' }
  /** Signed in, but nothing has been saved for this many days. */
  | { kind: 'failing'; days: number };

/** What Home should say about the backup; null when there's no need to. */
export function backupNotice(
  account: BackupAccount | null,
  { items, snoozedOn, today }: { items: number; snoozedOn: CivilDate | null; today: CivilDate },
): BackupNotice | null {
  if (!account) {
    const snoozed = snoozedOn !== null && daysBetween(snoozedOn, today) < SNOOZE_DAYS;
    return items >= OFFER_FROM_ITEMS && !snoozed ? { kind: 'offer' } : null;
  }
  if (account.needsSignIn) return { kind: 'signIn' };
  const days = account.failingSince ? daysBetween(dateOf(new Date(account.failingSince)), today) : 0;
  return days >= FAILING_DAYS ? { kind: 'failing', days } : null;
}

/** 'today at 9:41 PM', 'yesterday at 9:41 PM', 'Thu, 3 Dec at 9:41 PM', in the phone's time zone. */
export function formatMoment(at: Timestamp, today: CivilDate): string {
  const moment = new Date(at);
  const date = dateOf(moment);
  const days = daysBetween(today, date);
  const time = formatTime(`${moment.getHours()}:${moment.getMinutes()}`);
  return `${days === 0 || days === -1 ? formatRelative(days) : formatShortDate(date)} at ${time}`;
}
