/**
 * @jest-environment node
 */
import type { SQLiteDatabase } from 'expo-sqlite';

import {
  addOccurrence,
  applyMerge,
  createActivity,
  createCategory,
  createEvent,
  deleteEvent,
  getActivityDetail,
  getEvent,
  getPreferenceSync,
  listCategories,
  readBackupData,
  saveBackupAccount,
  setActivityArchived,
  setPreference,
  snoozeBackupReminder,
  updateCategory,
  updateEvent,
  type ActivityInput,
  type EventInput,
} from '@/services/database';
import { openMigratedTestDatabase } from '@/services/database/testing/node-sqlite';

import { BACKUP_VERSION, BackupFileError, coverNameOf, encodeBackup, readBackup } from '../backup-file';
import { describeRestored, hasAnythingToBackUp, isEmptyMerge, planMerge } from '../backup-merge';

jest.mock('@/services/database/ids', () => ({ newId: () => globalThis.crypto.randomUUID() }));

const monday = new Date('2026-12-07T09:00:00.000Z');
const tuesday = new Date('2026-12-08T09:00:00.000Z');
const wednesday = new Date('2026-12-09T09:00:00.000Z');

const birthday: EventInput = {
  type: 'countdown',
  title: 'Aarti’s birthday 🎂 — जन्मदिन',
  eventDate: '1996-02-29',
  categoryId: 'birthday',
  icon: 'cake',
  colour: 'coral',
  coverImageUri: 'file:///data/covers/abc.png',
  recurrence: { frequency: 'yearly', interval: 1, endDate: null },
  reminders: { offsetsDays: [0, 7], time: '08:30' },
  isFavourite: true,
};

const haircut: ActivityInput = {
  title: 'Haircut',
  categoryId: null,
  icon: null,
  colour: null,
  targetInterval: { frequency: 'weekly', interval: 5 },
  reminders: null,
  isFavourite: false,
};

const backUpText = async (db: SQLiteDatabase) =>
  encodeBackup(await readBackupData(db), { at: wednesday.toISOString(), appVersion: '1.0.0' });

async function restoreInto(db: SQLiteDatabase, text: string) {
  const backup = readBackup(text);
  const plan = planMerge(backup.data, await readBackupData(db), await listCategories(db));
  await applyMerge(db, plan.merge);
  return { backup, plan };
}

/** A phone with one of everything. */
async function usedPhone() {
  const { db } = await openMigratedTestDatabase();
  const garden = await createCategory(db, { name: 'Garden', icon: 'park', colour: 'sage' }, monday);
  const event = await createEvent(db, birthday, monday);
  const activity = await createActivity(db, { ...haircut, categoryId: garden }, { occurrenceDate: '2026-11-01', note: 'Short' }, monday);
  await addOccurrence(db, activity, { occurrenceDate: '2026-12-06', note: null }, monday);
  await setActivityArchived(db, activity, true, monday);
  await setPreference(db, 'accent', 'sky');
  return { db, garden, event, activity };
}

const backupOf = (contents: object) => JSON.stringify(contents);
const contentsWith = (data: object) => ({ format: 'days-tracker-backup', version: 1, exportedAt: monday.toISOString(), data });

describe('a backup', () => {
  it('brings everything back on a fresh install', async () => {
    const old = await usedPhone();
    const { db } = await openMigratedTestDatabase();
    const { backup, plan } = await restoreInto(db, await backUpText(old.db));

    const before = await readBackupData(old.db);
    const after = await readBackupData(db);
    expect(after).toEqual({ ...before, events: before.events.map((event) => ({ ...event, coverImageUri: 'abc.png' })) });
    expect(after.events[0]).toMatchObject({ title: birthday.title, recurrence: birthday.recurrence, reminders: birthday.reminders });
    expect((await getActivityDetail(db, old.activity))?.occurrences.map(({ note }) => note)).toEqual([null, 'Short']);
    expect(getPreferenceSync(db, 'accent')).toBe('sky');
    expect(backup.skipped).toBe(0);
    expect(plan).toMatchObject({ addedItems: 2, addedLogs: 2, updatedItems: 0 });
  });

  it('keeps who is signed in out of it', async () => {
    const { db } = await usedPhone();
    await saveBackupAccount(db, { email: 'someone@example.com', name: null, joinedBy: 'a', lastBackupAt: null, fingerprint: null, needsSignIn: false, failingSince: null });
    await snoozeBackupReminder(db, '2026-12-09');
    expect(Object.keys((await readBackupData(db)).preferences)).toEqual(['accent']);
  });

  it('refuses what it can’t read', () => {
    for (const text of ['', 'Just some text', '[]', '{"format":', backupOf({ format: 'something-else', version: 1 })]) {
      expect(() => readBackup(text)).toThrow(BackupFileError);
    }
  });

  it('takes only plain photo names', () => {
    expect(coverNameOf('file:///data/covers/0f-1.jpg')).toBe('0f-1.jpg');
    for (const uri of [null, '', 'covers/', 'covers/..', 'covers/a.exe', 'covers/a b.jpg', 'covers/.jpg']) expect(coverNameOf(uri)).toBeNull();
  });

  it('asks for an update when the backup is from a newer app', () => {
    expect(() => readBackup(backupOf({ ...contentsWith({}), version: BACKUP_VERSION + 1 }))).toThrow('Update the app');
  });

  it('keeps the good rows when some are broken', async () => {
    const good = { id: 'a', title: 'Trip', type: 'countdown', eventDate: '2027-01-01' };
    const { data, skipped } = readBackup(
      backupOf(
        contentsWith({
          events: [
            { ...good, colour: 'neon', coverImageUri: '../../etc/passwd', recurrence: { frequency: 'hourly', interval: 1 }, reminders: { offsetsDays: [1], time: '25:00' } },
            { ...good, id: 'b', eventDate: '2027-02-30' },
            { ...good, id: 'c', title: '  ' },
            { ...good, id: 'd', type: 'party' },
            'nonsense',
          ],
          activities: [{ id: 'x', title: 'Run', targetInterval: { frequency: 'daily', interval: -2 } }],
          occurrences: [{ id: 'l', activityId: 'x', occurrenceDate: 'yesterday' }],
          preferences: { accent: 'neon', weekStart: 'sunday', hacked: 'yes' },
        }),
      ),
    );
    expect(skipped).toBe(5);
    expect(data.events).toEqual([
      expect.objectContaining({ id: 'a', colour: null, coverImageUri: null, recurrence: null, reminders: null, updatedAt: monday.toISOString() }),
    ]);
    expect(data.activities[0].targetInterval).toBeNull();
    expect(data.occurrences).toEqual([]);
    expect(data.preferences).toEqual({ weekStart: 'sunday' });
  });
});

describe('restoring into a phone already in use', () => {
  it('adds without removing or repeating anything', async () => {
    const phone = await usedPhone();
    const text = await backUpText(phone.db);
    const trip = await createEvent(phone.db, { ...birthday, title: 'Goa trip' }, tuesday);

    const again = await restoreInto(phone.db, text);
    expect(isEmptyMerge(again.plan)).toBe(true);
    expect((await readBackupData(phone.db)).events).toHaveLength(2);
    expect(await getEvent(phone.db, trip)).not.toBeNull();
  });

  it('brings back what was deleted since', async () => {
    const phone = await usedPhone();
    const text = await backUpText(phone.db);
    await deleteEvent(phone.db, phone.event);
    const { plan } = await restoreInto(phone.db, text);
    expect(plan.addedItems).toBe(1);
    expect(await getEvent(phone.db, phone.event)).toMatchObject({ title: birthday.title });
  });

  it('keeps the newer version of an item, whichever side it’s on', async () => {
    const phone = await usedPhone();
    const early = await backUpText(phone.db);
    await updateEvent(phone.db, phone.event, { ...birthday, title: 'Renamed' }, tuesday);
    const late = await backUpText(phone.db);

    await restoreInto(phone.db, early);
    expect((await getEvent(phone.db, phone.event))?.title).toBe('Renamed');

    const other = (await openMigratedTestDatabase()).db;
    await restoreInto(other, early);
    const { plan } = await restoreInto(other, late);
    expect(plan).toMatchObject({ addedItems: 0, updatedItems: 1 });
    expect((await getEvent(other, phone.event))?.title).toBe('Renamed');
  });

  it('keeps an activity’s logs when the activity is updated', async () => {
    const phone = await usedPhone();
    const other = (await openMigratedTestDatabase()).db;
    await restoreInto(other, await backUpText(phone.db));
    await addOccurrence(other, phone.activity, { occurrenceDate: '2026-12-08', note: 'Only here' }, tuesday);

    await setActivityArchived(phone.db, phone.activity, false, wednesday);
    await restoreInto(other, await backUpText(phone.db));
    const detail = await getActivityDetail(other, phone.activity);
    expect(detail?.activity.isArchived).toBe(false);
    expect(detail?.occurrences).toHaveLength(3);
  });

  it('uses the category of the same name instead of making a second one', async () => {
    const phone = await usedPhone();
    const { db } = await openMigratedTestDatabase();
    const mine = await createCategory(db, { name: 'gárden', icon: 'yard', colour: 'mint' }, monday);
    await restoreInto(db, await backUpText(phone.db));
    expect((await listCategories(db)).filter(({ isCustom }) => isCustom)).toHaveLength(1);
    expect((await getActivityDetail(db, phone.activity))?.activity.categoryId).toBe(mine);
  });

  it('doesn’t rename a category to a name already taken', async () => {
    const phone = await usedPhone();
    const { db } = await openMigratedTestDatabase();
    await restoreInto(db, await backUpText(phone.db));
    await createCategory(db, { name: 'Plants', icon: 'yard', colour: 'mint' }, monday);
    await updateCategory(phone.db, phone.garden, { name: 'Plants', icon: 'park', colour: 'sage' }, tuesday);
    await restoreInto(db, await backUpText(phone.db));
    expect((await listCategories(db)).filter(({ isCustom }) => isCustom).map(({ name }) => name)).toEqual(['Garden', 'Plants']);
  });

  it('keeps settings already chosen here', async () => {
    const phone = await usedPhone();
    const { db } = await openMigratedTestDatabase();
    await setPreference(db, 'accent', 'sage');
    await restoreInto(db, await backUpText(phone.db));
    expect(getPreferenceSync(db, 'accent')).toBe('sage');
  });

  it('drops a category it can’t find and logs without an activity', async () => {
    const { db } = await openMigratedTestDatabase();
    const text = backupOf(
      contentsWith({
        events: [{ id: 'a', title: 'Trip', type: 'countdown', eventDate: '2027-01-01', categoryId: 'gone' }],
        occurrences: [{ id: 'l', activityId: 'gone', occurrenceDate: '2026-12-01' }],
      }),
    );
    const { plan } = await restoreInto(db, text);
    expect(plan.addedLogs).toBe(0);
    expect((await getEvent(db, 'a'))?.categoryId).toBeNull();
  });

  it('changes nothing when it fails part way', async () => {
    const phone = await usedPhone();
    const before = await readBackupData(phone.db);
    const merge = { ...before, categories: [], events: [{ ...before.events[0], id: 'new' }], activities: [], occurrences: [{ ...before.occurrences[0], id: 'bad', activityId: 'gone' }] };
    await expect(applyMerge(phone.db, merge)).rejects.toThrow();
    expect(await readBackupData(phone.db)).toEqual(before);
  });
});

describe('the words', () => {
  it('says what came back', () => {
    const merge = { categories: [], events: [], activities: [], occurrences: [], preferences: {} };
    const plan = { merge, addedItems: 1, updatedItems: 0, addedLogs: 0 };
    expect(describeRestored([plan, { ...plan, addedItems: 2, updatedItems: 1, addedLogs: 40 }])).toBe('3 items and 40 logs added. 1 item updated.');
    expect(describeRestored([plan])).toBe('1 item added.');
    expect(describeRestored([{ ...plan, addedItems: 0 }])).toBe('');
    expect(describeRestored([])).toBe('');
  });

  it('knows when there’s nothing to back up', async () => {
    const { db } = await openMigratedTestDatabase();
    await setPreference(db, 'accent', 'sky');
    expect(hasAnythingToBackUp(await readBackupData(db))).toBe(false);
  });
});
