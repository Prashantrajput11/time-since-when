/**
 * @jest-environment node
 */
import {
  addOccurrence,
  createActivity,
  deleteActivity,
  deleteOccurrence,
  getActivity,
  getActivityDetail,
  listActivities,
  setActivityFavourite,
  updateActivity,
  updateOccurrence,
  type ActivityInput,
} from '../activities';
import { openMigratedTestDatabase } from '../testing/node-sqlite';

jest.mock('../ids', () => ({ newId: () => globalThis.crypto.randomUUID() }));

const haircut: ActivityInput = {
  title: '  Haircut  ',
  categoryId: 'personal',
  icon: 'content_cut',
  colour: 'sand',
  targetInterval: { frequency: 'weekly', interval: 4 },
  reminders: null,
  isFavourite: false,
};

const created = new Date('2026-12-11T09:00:00.000Z');

describe('activities', () => {
  it('creates an activity with its first log', async () => {
    const { db } = await openMigratedTestDatabase();
    const id = await createActivity(db, haircut, { occurrenceDate: '2026-11-20', note: '  short  ' }, created);

    const detail = await getActivityDetail(db, id);
    expect(detail?.activity).toEqual({
      ...haircut,
      id,
      title: 'Haircut',
      isArchived: false,
      createdAt: created.toISOString(),
      updatedAt: created.toISOString(),
    });
    expect(detail?.occurrences).toEqual([
      {
        id: expect.any(String),
        activityId: id,
        occurrenceDate: '2026-11-20',
        note: 'short',
        createdAt: created.toISOString(),
        updatedAt: created.toISOString(),
      },
    ]);
  });

  it('creates an activity that has never been done', async () => {
    const { db } = await openMigratedTestDatabase();
    const id = await createActivity(db, { ...haircut, targetInterval: null });
    expect((await getActivityDetail(db, id))?.occurrences).toEqual([]);
    expect((await listActivities(db))[0].logs).toEqual({ count: 0, first: null, last: null });
  });

  it('does not create the activity if its first log is invalid', async () => {
    const { db } = await openMigratedTestDatabase();
    await expect(createActivity(db, haircut, { occurrenceDate: '2026-02-30', note: null })).rejects.toThrow('Not a valid date');
    expect(await listActivities(db)).toEqual([]);
  });

  it('summarises logs for Home', async () => {
    const { db } = await openMigratedTestDatabase();
    const id = await createActivity(db, haircut, { occurrenceDate: '2026-10-01', note: null });
    await addOccurrence(db, id, { occurrenceDate: '2026-12-01', note: null });
    await addOccurrence(db, id, { occurrenceDate: '2026-11-01', note: '' });
    await addOccurrence(db, id, { occurrenceDate: '2026-11-01', note: 'again' });

    const [summary] = await listActivities(db);
    expect(summary.logs).toEqual({ count: 4, first: '2026-10-01', last: '2026-12-01' });
  });

  it('lists the history newest first, same-day logs by when they were recorded', async () => {
    const { db } = await openMigratedTestDatabase();
    const id = await createActivity(db, haircut, null);
    await addOccurrence(db, id, { occurrenceDate: '2026-11-01', note: 'first' }, new Date('2026-11-01T08:00:00Z'));
    await addOccurrence(db, id, { occurrenceDate: '2026-12-01', note: 'latest' }, new Date('2026-12-01T08:00:00Z'));
    await addOccurrence(db, id, { occurrenceDate: '2026-11-01', note: 'second' }, new Date('2026-11-01T18:00:00Z'));

    const notes = (await getActivityDetail(db, id))?.occurrences.map((o) => o.note);
    expect(notes).toEqual(['latest', 'second', 'first']);
  });

  it('edits and deletes a log', async () => {
    const { db } = await openMigratedTestDatabase();
    const id = await createActivity(db, haircut, { occurrenceDate: '2026-11-20', note: null });
    const [log] = (await getActivityDetail(db, id))!.occurrences;

    await updateOccurrence(db, log.id, { occurrenceDate: '2026-11-21', note: 'moved' }, new Date('2026-12-11T10:00:00Z'));
    const [edited] = (await getActivityDetail(db, id))!.occurrences;
    expect(edited).toMatchObject({ occurrenceDate: '2026-11-21', note: 'moved', updatedAt: '2026-12-11T10:00:00.000Z' });

    await deleteOccurrence(db, log.id);
    expect((await getActivityDetail(db, id))?.occurrences).toEqual([]);
  });

  it('updates and favourites an activity without touching its logs', async () => {
    const { db } = await openMigratedTestDatabase();
    const id = await createActivity(db, haircut, { occurrenceDate: '2026-11-20', note: null }, created);
    const later = new Date('2026-12-12T10:00:00.000Z');
    await updateActivity(db, id, { ...haircut, title: 'Trim', targetInterval: null }, later);
    await setActivityFavourite(db, id, true, later);

    const detail = await getActivityDetail(db, id);
    expect(detail?.activity).toMatchObject({ title: 'Trim', targetInterval: null, isFavourite: true, updatedAt: later.toISOString() });
    expect(detail?.occurrences).toHaveLength(1);
  });

  it('deletes an activity with its logs', async () => {
    const { raw, db } = await openMigratedTestDatabase();
    const id = await createActivity(db, haircut, { occurrenceDate: '2026-11-20', note: null });
    await deleteActivity(db, id);
    expect(await getActivity(db, id)).toBeNull();
    expect(raw.prepare('SELECT COUNT(*) AS n FROM activity_occurrences').get()).toEqual({ n: 0 });
  });

  it('treats an unreadable stored target as no target', async () => {
    const { raw, db } = await openMigratedTestDatabase();
    const id = await createActivity(db, haircut);
    raw.prepare('UPDATE activities SET target_interval = ?, colour = ? WHERE id = ?').run('{"frequency":"hourly","interval":2}', 'neon', id);
    const activity = await getActivity(db, id);
    expect(activity?.targetInterval).toBeNull();
    expect(activity?.colour).toBeNull();
  });

  it('refuses an activity without a name', async () => {
    const { db } = await openMigratedTestDatabase();
    await expect(createActivity(db, { ...haircut, title: '   ' })).rejects.toThrow('needs a name');
  });
});
