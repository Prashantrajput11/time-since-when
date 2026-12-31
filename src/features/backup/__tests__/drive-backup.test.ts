/**
 * @jest-environment node
 */
import type { SQLiteDatabase } from 'expo-sqlite';

import {
  createEvent,
  deleteEvent,
  getBackupAccountSync,
  getPreferenceSync,
  listEvents,
  saveBackupAccount,
  setPreference,
  updateEvent,
  type BackupAccount,
  type EventInput,
} from '@/services/database';
import { decideInstallKind, getInstallKindSync } from '@/services/database/install';
import { openMigratedTestDatabase } from '@/services/database/testing/node-sqlite';
import { createDrive, DriveError, forgetGoogleToken, getGoogleToken, signInWithGoogle, type Drive, type DriveFile } from '@/services/google';

import { BACKUP_VERSION, readBackup } from '../backup-file';
import { getBackupPhone } from '../backup-phone';
import { deleteBackup, getBackupStatus, runBackup, signIn, signOut } from '../backup-runner';
import type { BackupPhone } from '../drive-backup';

jest.mock('@/services/database/ids', () => ({ newId: () => globalThis.crypto.randomUUID() }));
jest.mock('../backup-phone', () => ({ getBackupPhone: jest.fn() }));
jest.mock('@/services/google', () => ({
  DriveError: class extends Error {
    kind: string;
    constructor(kind: string, message: string) {
      super(message);
      this.kind = kind;
    }
  },
  createDrive: jest.fn(),
  forgetGoogleToken: jest.fn(async () => {}),
  getGoogleToken: jest.fn(),
  signInWithGoogle: jest.fn(),
}));

const event = (title: string, photo: string | null = null): EventInput => ({
  type: 'countdown',
  title,
  eventDate: '2027-01-01',
  categoryId: null,
  icon: null,
  colour: null,
  coverImageUri: photo,
  recurrence: null,
  reminders: null,
  isFavourite: false,
});

/** One Google account's hidden folder, kept in memory. */
class FakeDrive implements Drive {
  files = new Map<string, DriveFile & { body: string }>();
  email = 'someone@example.com';
  /** What was asked of it, e.g. 'uploadPhoto cover-a.jpg'. */
  calls: string[] = [];
  /** Makes the next call whose name starts with this fail. */
  failOn: { call: string; kind: DriveError['kind']; always?: boolean } | null = null;
  private clock = 0;

  private log(call: string) {
    this.calls.push(call);
    if (!this.failOn || !call.startsWith(this.failOn.call)) return;
    const { kind, always } = this.failOn;
    if (!always) this.failOn = null;
    throw new DriveError(kind, `Failed on purpose: ${call}`);
  }
  put(name: string, body: string, id = `id-${name}-${(this.clock += 1)}`) {
    this.files.set(id, { id, name, body, modifiedTime: new Date((this.clock += 1)).toISOString() });
  }
  names = () => [...this.files.values()].map(({ name }) => name).sort();
  titlesIn = (name: string) => {
    const file = [...this.files.values()].find((each) => each.name === name);
    return file ? readBackup(file.body).data.events.map(({ title }) => title).sort() : null;
  };

  async getUser() {
    this.log('getUser');
    return { email: this.email, name: 'Someone' };
  }
  async list() {
    this.log('list');
    return [...this.files.values()].map(({ id, name, modifiedTime }) => ({ id, name, modifiedTime }));
  }
  async readText(id: string) {
    this.log(`readText ${this.files.get(id)?.name}`);
    return this.files.get(id)?.body ?? '';
  }
  async writeText(name: string, text: string, existingId?: string) {
    this.log(`writeText ${name}`);
    this.put(name, text, existingId);
  }
  async uploadPhoto(name: string, uri: string) {
    this.log(`uploadPhoto ${name}`);
    this.put(name, `photo from ${uri}`);
  }
  async downloadPhoto(id: string, uri: string) {
    this.log(`downloadPhoto ${this.files.get(id)?.name}`);
    current.photos.add(uri);
  }
  async remove(id: string) {
    this.log(`remove ${this.files.get(id)?.name}`);
    this.files.delete(id);
  }
}

interface TestPhone extends BackupPhone {
  db: SQLiteDatabase;
  photos: Set<string>;
}

let drive: FakeDrive;
/** The phone in use now; `use` switches. */
let current: TestPhone;

async function newPhone(installId: string): Promise<TestPhone> {
  const { db } = await openMigratedTestDatabase();
  const photos = new Set<string>();
  const coverUri = (name: string) => `file:///${installId}/covers/${name}`;
  return {
    db,
    photos,
    installId,
    appVersion: '1.0.0',
    hash: async (text) => text,
    coverUri,
    hasCover: (name) => photos.has(coverUri(name)),
    deleteCover: (uri) => void photos.delete(uri),
  };
}

function use(phone: TestPhone) {
  current = phone;
  jest.mocked(getBackupPhone).mockReturnValue(phone);
  return phone;
}

const titles = async (phone: TestPhone) => (await listEvents(phone.db)).map(({ title }) => title).sort();
const account = (phone: TestPhone) => getBackupAccountSync(phone.db) as BackupAccount;

async function addWithPhoto(phone: TestPhone, title: string, photo: string) {
  phone.photos.add(phone.coverUri(photo));
  return createEvent(phone.db, event(title, phone.coverUri(photo)));
}

beforeEach(() => {
  drive = new FakeDrive();
  jest.mocked(createDrive).mockImplementation(() => drive);
  jest.mocked(getGoogleToken).mockResolvedValue('token');
  jest.mocked(signInWithGoogle).mockResolvedValue('token');
  jest.mocked(forgetGoogleToken).mockClear();
  jest.spyOn(console, 'warn').mockImplementation(() => {});
});

describe('signing in', () => {
  it('saves this phone’s days and photos', async () => {
    const phone = use(await newPhone('a'));
    await addWithPhoto(phone, 'Trip', 'trip.jpg');
    expect(await signIn(phone.db)).toEqual({ kind: 'done', restored: [] });
    expect(drive.names()).toEqual(['cover-trip.jpg', 'data-a.json']);
    expect(account(phone)).toMatchObject({ email: 'someone@example.com', name: 'Someone', joinedBy: 'a', failingSince: null });
    expect(account(phone).lastBackupAt).not.toBeNull();
  });

  it('brings everything back on a new phone, and only then tidies the old backup', async () => {
    const old = use(await newPhone('a'));
    await addWithPhoto(old, 'Trip', 'trip.jpg');
    await setPreference(old.db, 'accent', 'sky');
    await signIn(old.db);

    const phone = use(await newPhone('b'));
    const result = await signIn(phone.db);
    expect(result).toMatchObject({ kind: 'done', restored: [{ addedItems: 1 }] });
    expect((await listEvents(phone.db))[0]).toMatchObject({ title: 'Trip', coverImageUri: 'file:///b/covers/trip.jpg' });
    expect(phone.photos).toEqual(new Set(['file:///b/covers/trip.jpg']));
    expect(getPreferenceSync(phone.db, 'accent')).toBe('sky');
    expect(drive.names()).toEqual(['cover-trip.jpg', 'data-b.json']);
    const last = (call: string) => drive.calls.lastIndexOf(call);
    expect(last('writeText data-b.json')).toBeLessThan(last('remove data-a.json'));
    expect(drive.calls.filter((call) => call.startsWith('uploadPhoto'))).toHaveLength(1);
  });

  it('never replaces a backup with an empty phone', async () => {
    drive.put('data-a.json', 'damaged');
    const phone = use(await newPhone('b'));
    expect(await signIn(phone.db)).toEqual({ kind: 'done', restored: [] });
    expect(drive.names()).toEqual(['data-a.json']);
    expect(account(phone).lastBackupAt).toBeNull();
  });

  it('leaves a damaged backup and its photos alone', async () => {
    drive.put('data-a.json', 'damaged');
    drive.put('cover-old.jpg', 'photo');
    const phone = use(await newPhone('b'));
    await createEvent(phone.db, event('New'));
    await signIn(phone.db);
    expect(drive.names()).toEqual(['cover-old.jpg', 'data-a.json', 'data-b.json']);
  });

  it('writes nothing when the backup is from a newer app', async () => {
    drive.put('data-a.json', JSON.stringify({ format: 'days-tracker-backup', version: BACKUP_VERSION + 1, data: {} }));
    const phone = use(await newPhone('b'));
    await createEvent(phone.db, event('New'));
    expect(await signIn(phone.db)).toEqual({ kind: 'backupFailed', reason: expect.stringContaining('Update the app') });
    expect(drive.names()).toEqual(['data-a.json']);
    expect(account(phone).joinedBy).toBeNull();
  });

  it('starts over for the part that failed, without losing or repeating anything', async () => {
    const old = use(await newPhone('a'));
    await addWithPhoto(old, 'Trip', 'trip.jpg');
    await signIn(old.db);

    const phone = use(await newPhone('b'));
    await createEvent(phone.db, event('Already here'));
    drive.failOn = { call: 'downloadPhoto', kind: 'offline' };
    expect(await signIn(phone.db)).toMatchObject({ kind: 'backupFailed' });
    expect(await titles(phone)).toEqual(['Already here']);
    expect(drive.names()).toEqual(['cover-trip.jpg', 'data-a.json']);

    await runBackup(phone.db);
    expect(await titles(phone)).toEqual(['Already here', 'Trip']);
    expect(drive.titlesIn('data-b.json')).toEqual(['Already here', 'Trip']);
    expect(account(phone)).toMatchObject({ joinedBy: 'b', failingSince: null });
  });

  it('does nothing when Google’s window is closed', async () => {
    const phone = use(await newPhone('a'));
    jest.mocked(signInWithGoogle).mockResolvedValue(null);
    expect(await signIn(phone.db)).toEqual({ kind: 'cancelled' });
    expect(getBackupAccountSync(phone.db)).toBeNull();
  });

  it('isn’t signed in when Google doesn’t say who it is', async () => {
    const phone = use(await newPhone('a'));
    drive.failOn = { call: 'getUser', kind: 'offline' };
    await expect(signIn(phone.db)).rejects.toThrow();
    expect(getBackupAccountSync(phone.db)).toBeNull();
    expect(getBackupStatus().running).toBe(false);
  });

  it('starts fresh with another account', async () => {
    const phone = use(await newPhone('a'));
    await createEvent(phone.db, event('Trip'));
    await signIn(phone.db);
    const first = drive;
    drive = new FakeDrive();
    drive.email = 'other@example.com';
    await signIn(phone.db);
    expect(account(phone).email).toBe('other@example.com');
    expect(drive.titlesIn('data-a.json')).toEqual(['Trip']);
    expect(first.titlesIn('data-a.json')).toEqual(['Trip']);
  });
});

describe('the active-item limit', () => {
  // `use` isn't a hook here, but the hooks lint can't tell inside a helper.
  const choose = use;
  const restoreFrom = async (made: (phone: TestPhone) => Promise<void>) => {
    const old = choose(await newPhone('a'));
    await made(old);
    await addWithPhoto(old, 'Trip', 'trip.jpg');
    await signIn(old.db);
    const phone = choose(await newPhone('b'));
    await decideInstallKind(phone.db, 0); // a brand-new installation, limited
    await signIn(phone.db);
    return getInstallKindSync(phone.db)?.legacyUnlimited;
  };

  it('carries freedom from the limit to a new phone', async () => {
    expect(await restoreFrom((old) => decideInstallKind(old.db, 2))).toBe(true);
  });

  it('counts a backup made before the limit as free of it', async () => {
    expect(await restoreFrom(async () => {})).toBe(true);
  });

  it('doesn’t free a phone from a limited installation’s backup', async () => {
    expect(await restoreFrom((old) => decideInstallKind(old.db, 0))).toBe(false);
  });

  it('writes the flag only once it’s decided', async () => {
    const phone = use(await newPhone('a'));
    await addWithPhoto(phone, 'Trip', 'trip.jpg');
    await signIn(phone.db);
    expect(JSON.parse([...drive.files.values()].find(({ name }) => name === 'data-a.json')!.body)).not.toHaveProperty('legacyUnlimited');
  });
});

describe('backing up by itself', () => {
  it('does nothing when signed out, and asks Google nothing when nothing changed', async () => {
    const phone = use(await newPhone('a'));
    await createEvent(phone.db, event('Trip'));
    await runBackup(phone.db);
    expect(drive.calls).toEqual([]);
    await signIn(phone.db);
    drive.calls = [];
    jest.mocked(getGoogleToken).mockClear();
    await runBackup(phone.db);
    expect(drive.calls).toEqual([]);
    expect(getGoogleToken).not.toHaveBeenCalled();
    await runBackup(phone.db, { force: true });
    expect(drive.calls).toContain('writeText data-a.json');
  });

  it('keeps one file, sends a photo once, and removes it when it’s no longer used', async () => {
    const phone = use(await newPhone('a'));
    const trip = await addWithPhoto(phone, 'Trip', 'trip.jpg');
    await signIn(phone.db);
    await createEvent(phone.db, event('Exam'));
    await runBackup(phone.db);
    expect(drive.names()).toEqual(['cover-trip.jpg', 'data-a.json']);
    expect(drive.calls.filter((call) => call.startsWith('uploadPhoto'))).toHaveLength(1);

    await deleteEvent(phone.db, trip);
    await runBackup(phone.db);
    expect(drive.names()).toEqual(['data-a.json']);
    expect(drive.titlesIn('data-a.json')).toEqual(['Exam']);
  });

  it('keeps the last backup when everything is deleted', async () => {
    const phone = use(await newPhone('a'));
    const trip = await createEvent(phone.db, event('Trip'));
    await signIn(phone.db);
    await deleteEvent(phone.db, trip);
    await runBackup(phone.db, { force: true });
    expect(drive.titlesIn('data-a.json')).toEqual(['Trip']);
  });

  it('never loses another phone’s changes', async () => {
    const a = use(await newPhone('a'));
    const trip = await addWithPhoto(a, 'Trip', 'trip.jpg');
    await signIn(a.db);
    const b = use(await newPhone('b'));
    await signIn(b.db);

    use(a);
    await updateEvent(a.db, trip, event('Trip, renamed', a.coverUri('trip.jpg')));
    await runBackup(a.db);
    use(b);
    await deleteEvent(b.db, (await listEvents(b.db))[0].id);
    await createEvent(b.db, event('From b'));
    await runBackup(b.db);
    expect(drive.names()).toEqual(['cover-trip.jpg', 'data-a.json', 'data-b.json']);

    const c = use(await newPhone('c'));
    await signIn(c.db);
    expect(await titles(c)).toEqual(['From b', 'Trip, renamed']);
  });

  it('joins first on a phone that Android set up from another one’s data', async () => {
    const a = use(await newPhone('a'));
    await createEvent(a.db, event('Trip'));
    await signIn(a.db);
    const stale = account(a);
    await createEvent(a.db, event('Added later'));
    await runBackup(a.db);

    const b = use(await newPhone('b'));
    await saveBackupAccount(b.db, stale);
    await runBackup(b.db);
    expect(await titles(b)).toEqual(['Added later', 'Trip']);
  });

  it('remembers when it started failing, and forgets once it works', async () => {
    const phone = use(await newPhone('a'));
    await createEvent(phone.db, event('Trip'));
    await signIn(phone.db);
    await createEvent(phone.db, event('Exam'));
    drive.failOn = { call: 'writeText', kind: 'full', always: true };
    await runBackup(phone.db);
    const since = account(phone).failingSince;
    expect(since).not.toBeNull();
    expect(getBackupStatus()).toEqual({ running: false, error: expect.stringContaining('storage is full') });
    await runBackup(phone.db);
    expect(account(phone).failingSince).toBe(since);
    expect(drive.titlesIn('data-a.json')).toEqual(['Trip']);

    drive.failOn = null;
    await runBackup(phone.db);
    expect(account(phone).failingSince).toBeNull();
    expect(getBackupStatus().error).toBeNull();
    expect(drive.titlesIn('data-a.json')).toEqual(['Exam', 'Trip']);
  });

  it('gets a new token when Google refuses the old one', async () => {
    const phone = use(await newPhone('a'));
    await createEvent(phone.db, event('Trip'));
    await signIn(phone.db);
    drive.failOn = { call: 'list', kind: 'unauthorised' };
    await runBackup(phone.db, { force: true });
    expect(forgetGoogleToken).toHaveBeenCalledTimes(1);
    expect(account(phone).needsSignIn).toBe(false);
    expect(getBackupStatus().error).toBeNull();
  });

  it('asks for a new sign-in when Google wants one, and goes on after it', async () => {
    const phone = use(await newPhone('a'));
    await createEvent(phone.db, event('Trip'));
    await signIn(phone.db);
    await createEvent(phone.db, event('Exam'));
    jest.mocked(getGoogleToken).mockResolvedValue(null);
    await runBackup(phone.db);
    expect(account(phone).needsSignIn).toBe(true);

    expect(await signIn(phone.db)).toEqual({ kind: 'done', restored: [] });
    expect(account(phone).needsSignIn).toBe(false);
    expect(drive.titlesIn('data-a.json')).toEqual(['Exam', 'Trip']);
  });
});

describe('signing out', () => {
  it('keeps the days on the phone and in Drive, even during a backup', async () => {
    const phone = use(await newPhone('a'));
    await createEvent(phone.db, event('Trip'));
    await signIn(phone.db);
    await Promise.all([runBackup(phone.db, { force: true }), signOut(phone.db)]);
    expect(getBackupAccountSync(phone.db)).toBeNull();
    expect(await titles(phone)).toEqual(['Trip']);
    expect(drive.names()).toEqual(['data-a.json']);
  });

  it('can delete the backup too, and stays signed in if that fails', async () => {
    const phone = use(await newPhone('a'));
    await addWithPhoto(phone, 'Trip', 'trip.jpg');
    await signIn(phone.db);
    drive.failOn = { call: 'remove', kind: 'offline' };
    await expect(deleteBackup(phone.db)).rejects.toThrow();
    expect(getBackupAccountSync(phone.db)).not.toBeNull();

    await deleteBackup(phone.db);
    expect(drive.names()).toEqual([]);
    expect(getBackupAccountSync(phone.db)).toBeNull();
    expect(await titles(phone)).toEqual(['Trip']);
  });
});
