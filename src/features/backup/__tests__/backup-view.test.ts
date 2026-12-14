import type { BackupAccount } from '@/services/database';

import { backupNotice, formatMoment } from '../backup-view';

const today = '2026-12-20';
const signedIn: BackupAccount = {
  email: 'someone@example.com',
  name: null,
  joinedBy: 'a',
  lastBackupAt: null,
  fingerprint: null,
  needsSignIn: false,
  failingSince: null,
};
/** Noon on that day, wherever the test runs. */
const noon = (day: number) => new Date(2026, 11, day, 12).toISOString();

describe('backupNotice', () => {
  it('offers the backup once there’s something to lose', () => {
    expect(backupNotice(null, { items: 2, snoozedOn: null, today })).toBeNull();
    expect(backupNotice(null, { items: 3, snoozedOn: null, today })).toEqual({ kind: 'offer' });
  });

  it('stays away for two weeks after Not now', () => {
    expect(backupNotice(null, { items: 9, snoozedOn: '2026-12-07', today })).toBeNull();
    expect(backupNotice(null, { items: 9, snoozedOn: '2026-12-06', today })).toEqual({ kind: 'offer' });
  });

  it('is quiet while the backup works, or has only just failed', () => {
    expect(backupNotice(signedIn, { items: 9, snoozedOn: null, today })).toBeNull();
    expect(backupNotice({ ...signedIn, failingSince: noon(14) }, { items: 9, snoozedOn: null, today })).toBeNull();
  });

  it('says when days aren’t being saved, whatever was snoozed', () => {
    const state = { items: 0, snoozedOn: today, today };
    expect(backupNotice({ ...signedIn, needsSignIn: true }, state)).toEqual({ kind: 'signIn' });
    expect(backupNotice({ ...signedIn, failingSince: noon(13) }, state)).toEqual({ kind: 'failing', days: 7 });
  });
});

describe('formatMoment', () => {
  it('names the last two days and dates the rest', () => {
    expect(formatMoment(noon(20), today)).toMatch(/^today at 12:00/);
    expect(formatMoment(noon(19), today)).toMatch(/^yesterday at 12:00/);
    expect(formatMoment(noon(3), today)).toMatch(/3.* at 12:00/);
  });
});
