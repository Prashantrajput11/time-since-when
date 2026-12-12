/**
 * @jest-environment node
 */
import { createEvent, deleteEvent, getEvent, listEvents, setEventFavourite, updateEvent, type EventInput } from '../events';
import { openMigratedTestDatabase } from '../testing/node-sqlite';

jest.mock('../ids', () => ({ newId: () => globalThis.crypto.randomUUID() }));

const trip: EventInput = {
  type: 'countdown',
  title: '  Goa trip  ',
  eventDate: '2026-12-25',
  categoryId: 'travel',
  icon: 'flight',
  colour: 'sky',
  coverImageUri: null,
  recurrence: null,
  reminders: null,
  isFavourite: false,
};

const created = new Date('2026-12-11T09:00:00.000Z');

describe('events', () => {
  it('creates and reads back an event', async () => {
    const { db } = await openMigratedTestDatabase();
    const id = await createEvent(db, trip, created);
    expect(await getEvent(db, id)).toEqual({
      ...trip,
      id,
      title: 'Goa trip',
      isArchived: false,
      createdAt: created.toISOString(),
      updatedAt: created.toISOString(),
    });
  });

  it('stores repeat rules', async () => {
    const { db } = await openMigratedTestDatabase();
    const id = await createEvent(db, { ...trip, recurrence: { frequency: 'monthly', interval: 6, endDate: '2028-12-25' } });
    expect((await getEvent(db, id))?.recurrence).toEqual({ frequency: 'monthly', interval: 6, endDate: '2028-12-25' });
  });

  it('treats an unreadable stored rule as no repeat', async () => {
    const { raw, db } = await openMigratedTestDatabase();
    const id = await createEvent(db, trip);
    raw.prepare('UPDATE events SET recurrence_rule = ?, colour = ? WHERE id = ?').run('{not json', 'neon', id);
    const event = await getEvent(db, id);
    expect(event?.recurrence).toBeNull();
    expect(event?.colour).toBeNull();
  });

  it('updates, favourites and deletes', async () => {
    const { db } = await openMigratedTestDatabase();
    const id = await createEvent(db, trip, created);
    const later = new Date('2026-12-12T10:00:00.000Z');
    await updateEvent(db, id, { ...trip, title: 'Goa!', eventDate: '2026-12-26' }, later);
    await setEventFavourite(db, id, true, later);

    const event = await getEvent(db, id);
    expect(event).toMatchObject({ title: 'Goa!', eventDate: '2026-12-26', isFavourite: true, updatedAt: later.toISOString() });
    expect(event?.createdAt).toBe(created.toISOString());

    await deleteEvent(db, id);
    expect(await getEvent(db, id)).toBeNull();
  });

  it('lists only events that are not archived', async () => {
    const { raw, db } = await openMigratedTestDatabase();
    const kept = await createEvent(db, trip);
    const archived = await createEvent(db, { ...trip, title: 'Old' });
    raw.prepare('UPDATE events SET is_archived = 1 WHERE id = ?').run(archived);
    expect((await listEvents(db)).map((e) => e.id)).toEqual([kept]);
  });

  it('refuses bad input', async () => {
    const { db } = await openMigratedTestDatabase();
    await expect(createEvent(db, { ...trip, title: '   ' })).rejects.toThrow('needs a name');
    await expect(createEvent(db, { ...trip, eventDate: '2026-02-30' })).rejects.toThrow('Not a valid date');
    await expect(createEvent(db, { ...trip, recurrence: { frequency: 'weekly', interval: 0 } })).rejects.toThrow('repeat');
  });
});
