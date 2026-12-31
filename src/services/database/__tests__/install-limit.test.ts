/**
 * @jest-environment node
 */
import { ActiveLimitError, countActive } from '../active-limit';
import { createActivity, listActivities, setActivityArchived, type ActivityInput } from '../activities';
import { createEvent, listEvents, setEventArchived, type EventInput } from '../events';
import { initDatabase } from '../index';
import { decideInstallKind, getInstallKindSync, grantLegacyUnlimited } from '../install';
import { migrate } from '../migrations';
import { openMigratedTestDatabase, openTestDatabase } from '../testing/node-sqlite';

jest.mock('../ids', () => ({ newId: () => globalThis.crypto.randomUUID() }));

const trip = (title = 'Trip'): EventInput => ({
  type: 'countdown',
  title,
  eventDate: '2027-01-01',
  categoryId: null,
  icon: null,
  colour: null,
  coverImageUri: null,
  recurrence: null,
  reminders: null,
  isFavourite: false,
});

const haircut: ActivityInput = {
  title: 'Haircut',
  categoryId: null,
  icon: null,
  colour: null,
  targetInterval: null,
  reminders: null,
  isFavourite: false,
};

const now = new Date('2027-01-01T09:00:00.000Z');

describe('telling old installations from new ones', () => {
  it('calls a brand-new database new', async () => {
    const { db } = openTestDatabase();
    await initDatabase(db, { decideInstallKind: true });
    expect(getInstallKindSync(db)).toMatchObject({ legacyUnlimited: false, decidedBy: 'newInstall' });
  });

  it('calls a database an older app made old, even an empty one', async () => {
    const { db } = openTestDatabase();
    await migrate(db); // what 0.1 to 0.3 left behind
    await initDatabase(db, { decideInstallKind: true });
    expect(getInstallKindSync(db)).toMatchObject({ legacyUnlimited: true, decidedBy: 'existingData' });
  });

  it('decides once: later launches change nothing', async () => {
    const { db } = openTestDatabase();
    await initDatabase(db, { decideInstallKind: true });
    await initDatabase(db, { decideInstallKind: true });
    await decideInstallKind(db, 2);
    expect(getInstallKindSync(db)?.legacyUnlimited).toBe(false);
  });

  it('decides nothing while the limit is off', async () => {
    const { db } = openTestDatabase();
    await initDatabase(db);
    expect(getInstallKindSync(db)).toBeNull();
  });

  it('only ever turns on from a backup', async () => {
    const { db } = openTestDatabase();
    await initDatabase(db, { decideInstallKind: true });
    await grantLegacyUnlimited(db, now);
    expect(getInstallKindSync(db)).toMatchObject({ legacyUnlimited: true, decidedBy: 'backup' });

    const old = openTestDatabase().db;
    await migrate(old);
    await initDatabase(old, { decideInstallKind: true });
    await grantLegacyUnlimited(old, now);
    expect(getInstallKindSync(old)?.decidedBy).toBe('existingData');
  });
});

describe('the active-item limit', () => {
  it('allows the fifth item and stops the sixth, countdowns and activities together', async () => {
    const { db } = await openMigratedTestDatabase();
    for (const title of ['A', 'B', 'C']) await createEvent(db, trip(title), now, 5);
    await createActivity(db, haircut, null, now, 5);
    await createActivity(db, { ...haircut, title: 'Plants' }, null, now, 5);
    await expect(createEvent(db, trip('F'), now, 5)).rejects.toThrow(ActiveLimitError);
    await expect(createActivity(db, haircut, { occurrenceDate: '2026-12-01', note: null }, now, 5)).rejects.toThrow(
      'You can track 5 active days for free.',
    );
    expect(await countActive(db)).toBe(5);
    // The blocked activity's first log went nowhere either.
    expect(await db.getFirstAsync('SELECT COUNT(*) AS logs FROM activity_occurrences')).toEqual({ logs: 0 });
    expect(await listActivities(db)).toHaveLength(2);
  });

  it('doesn’t count archived items, and stops bringing one back past the limit', async () => {
    const { db } = await openMigratedTestDatabase();
    const ids = [];
    for (const title of ['A', 'B', 'C', 'D', 'E']) ids.push(await createEvent(db, trip(title), now, 5));
    await setEventArchived(db, ids[0], true, now, 5);
    const sixth = await createEvent(db, trip('F'), now, 5);
    expect(sixth).toBeTruthy();
    await expect(setEventArchived(db, ids[0], false, now, 5)).rejects.toThrow(ActiveLimitError);
    expect((await listEvents(db)).map(({ title }) => title).sort()).toEqual(['B', 'C', 'D', 'E', 'F']);

    // Archiving is never limited, and makes room.
    await setEventArchived(db, sixth, true, now, 5);
    await setEventArchived(db, ids[0], false, now, 5);
    expect(await countActive(db)).toBe(5);
  });

  it('limits bringing back an activity the same way', async () => {
    const { db } = await openMigratedTestDatabase();
    const id = await createActivity(db, haircut, null, now, 5);
    await setActivityArchived(db, id, true, now, 5);
    for (const title of ['A', 'B', 'C', 'D', 'E']) await createEvent(db, trip(title), now, 5);
    await expect(setActivityArchived(db, id, false, now, 5)).rejects.toThrow(ActiveLimitError);
    await expect(setActivityArchived(db, id, false, now, null)).resolves.toBeUndefined();
  });

  it('lets two saves at once through only while there’s room', async () => {
    const { db } = await openMigratedTestDatabase();
    for (const title of ['A', 'B', 'C', 'D']) await createEvent(db, trip(title), now, 5);
    const results = await Promise.allSettled([createEvent(db, trip('X'), now, 5), createEvent(db, trip('Y'), now, 5)]);
    expect(results.map(({ status }) => status).sort()).toEqual(['fulfilled', 'rejected']);
    expect(await countActive(db)).toBe(5);
  });

  it('keeps everything past the limit and only stops adding', async () => {
    const { db } = await openMigratedTestDatabase();
    for (let i = 0; i < 8; i += 1) await createEvent(db, trip(`T${i}`), now, null);
    await expect(createEvent(db, trip('More'), now, 5)).rejects.toThrow(ActiveLimitError);
    expect(await countActive(db)).toBe(8);
  });

  it('has no limit without one', async () => {
    const { db } = await openMigratedTestDatabase();
    for (let i = 0; i < 12; i += 1) await createEvent(db, trip(`T${i}`), now);
    expect(await countActive(db)).toBe(12);
  });
});
