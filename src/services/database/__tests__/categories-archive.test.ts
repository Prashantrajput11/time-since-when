/**
 * @jest-environment node
 */
import { addOccurrence, createActivity, listActivities, listOccurrencesBetween, setActivityArchived, type ActivityInput } from '../activities';
import { createCategory, deleteCategory, listCategories, updateCategory } from '../categories';
import { DEFAULT_CATEGORIES } from '../default-categories';
import { createEvent, getEvent, listArchivedEvents, listEvents, setEventArchived, type EventInput } from '../events';
import { getPreferenceSync, setPreference } from '../preferences';
import { openMigratedTestDatabase } from '../testing/node-sqlite';

jest.mock('../ids', () => ({ newId: () => globalThis.crypto.randomUUID() }));

const trip: EventInput = {
  type: 'countdown',
  title: 'Goa trip',
  eventDate: '2026-12-25',
  categoryId: 'travel',
  icon: 'flight',
  colour: 'sky',
  coverImageUri: null,
  recurrence: null,
  reminders: null,
  isFavourite: false,
};

const gym: ActivityInput = {
  title: 'Gym',
  categoryId: null,
  icon: 'fitness_center',
  colour: 'mint',
  targetInterval: null,
  reminders: null,
  isFavourite: false,
};

describe('custom categories', () => {
  it('adds them after the built-in ones', async () => {
    const { db } = await openMigratedTestDatabase();
    const id = await createCategory(db, { name: '  Plants  ', icon: 'local_florist', colour: 'mint' });
    const categories = await listCategories(db);
    expect(categories).toHaveLength(DEFAULT_CATEGORIES.length + 1);
    expect(categories.at(-1)).toMatchObject({ id, name: 'Plants', icon: 'local_florist', colour: 'mint', isCustom: true });
  });

  it('edits a custom category', async () => {
    const { db } = await openMigratedTestDatabase();
    const id = await createCategory(db, { name: 'Plants', icon: 'local_florist', colour: 'mint' });
    await updateCategory(db, id, { name: 'Garden', icon: 'park', colour: 'sage' });
    expect((await listCategories(db)).find((c) => c.id === id)).toMatchObject({ name: 'Garden', icon: 'park', colour: 'sage' });
  });

  it('refuses to change or delete a built-in category', async () => {
    const { db } = await openMigratedTestDatabase();
    await expect(updateCategory(db, 'travel', { name: 'Trips', icon: 'flight', colour: 'sky' })).rejects.toThrow('Built-in');
    await expect(deleteCategory(db, 'travel')).rejects.toThrow('Built-in');
  });

  it('keeps the items of a deleted category, without a category', async () => {
    const { db } = await openMigratedTestDatabase();
    const id = await createCategory(db, { name: 'Plants', icon: 'local_florist', colour: 'mint' });
    const eventId = await createEvent(db, { ...trip, categoryId: id });
    await createActivity(db, { ...gym, categoryId: id });

    await deleteCategory(db, id);
    expect((await getEvent(db, eventId))?.categoryId).toBeNull();
    expect((await listActivities(db))[0].activity.categoryId).toBeNull();
    expect((await listCategories(db)).some((c) => c.id === id)).toBe(false);
  });

  it('needs a name', async () => {
    const { db } = await openMigratedTestDatabase();
    await expect(createCategory(db, { name: ' ', icon: 'star', colour: 'sky' })).rejects.toThrow('needs a name');
  });
});

describe('archive', () => {
  it('moves events and activities out of the main lists and back', async () => {
    const { db } = await openMigratedTestDatabase();
    const eventId = await createEvent(db, trip);
    const activityId = await createActivity(db, gym, { occurrenceDate: '2026-12-01', note: null });

    await setEventArchived(db, eventId, true);
    await setActivityArchived(db, activityId, true);
    expect(await listEvents(db)).toEqual([]);
    expect(await listActivities(db)).toEqual([]);
    expect((await listArchivedEvents(db)).map((e) => e.id)).toEqual([eventId]);
    const [archived] = await listActivities(db, { archived: true });
    expect(archived.activity).toMatchObject({ id: activityId, isArchived: true });
    expect(archived.logs.count).toBe(1);
    expect((await getEvent(db, eventId))?.isArchived).toBe(true);

    await setEventArchived(db, eventId, false);
    await setActivityArchived(db, activityId, false);
    expect((await listEvents(db)).map((e) => e.id)).toEqual([eventId]);
    expect(await listActivities(db, { archived: true })).toEqual([]);
  });
});

describe('listOccurrencesBetween', () => {
  it('returns logs in the range, oldest first, leaving out archived activities', async () => {
    const { db } = await openMigratedTestDatabase();
    const gymId = await createActivity(db, gym, { occurrenceDate: '2026-11-30', note: null });
    await addOccurrence(db, gymId, { occurrenceDate: '2026-12-31', note: 'last' });
    await addOccurrence(db, gymId, { occurrenceDate: '2026-12-01', note: 'first' });
    await addOccurrence(db, gymId, { occurrenceDate: '2027-01-01', note: null });
    const hiddenId = await createActivity(db, { ...gym, title: 'Hidden' }, { occurrenceDate: '2026-12-10', note: null });
    await setActivityArchived(db, hiddenId, true);

    const logs = await listOccurrencesBetween(db, '2026-12-01', '2026-12-31');
    expect(logs.map((log) => [log.occurrenceDate, log.note])).toEqual([
      ['2026-12-01', 'first'],
      ['2026-12-31', 'last'],
    ]);
  });
});

describe('preferences', () => {
  it('stores Home sort and week start, falling back to defaults', async () => {
    const { db } = await openMigratedTestDatabase();
    expect(getPreferenceSync(db, 'homeSort')).toBe('smart');
    expect(getPreferenceSync(db, 'weekStart')).toBe('monday');
    await setPreference(db, 'homeSort', 'name');
    await setPreference(db, 'weekStart', 'sunday');
    expect(getPreferenceSync(db, 'homeSort')).toBe('name');
    expect(getPreferenceSync(db, 'weekStart')).toBe('sunday');
  });
});
