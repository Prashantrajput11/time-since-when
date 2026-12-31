/**
 * @jest-environment node
 */
import { initDatabase } from '../index';
import { migrate } from '../migrations';
import {
  decideOnboarding,
  dismissStudioIntro,
  getOnboardingSync,
  getStudioIntroDismissedSync,
  parseOnboarding,
  saveOnboarding,
} from '../onboarding';
import { readBackupData } from '../backup';
import { openTestDatabase } from '../testing/node-sqlite';

describe('who gets the first-run tour', () => {
  it('gives it to a brand-new database', async () => {
    const { db } = openTestDatabase();
    await initDatabase(db);
    expect(getOnboardingSync(db)).toEqual({ status: 'notStarted' });
  });

  it('never gives it to a database an older app made, even an empty one', async () => {
    const { db } = openTestDatabase();
    await migrate(db); // what 0.1 to 0.3 left behind
    await initDatabase(db);
    expect(getOnboardingSync(db)).toEqual({ status: 'existing' });
  });

  it('decides once, whatever the Pro switch', async () => {
    const { db } = openTestDatabase();
    await initDatabase(db, { decideInstallKind: true });
    await saveOnboarding(db, { status: 'inProgress', step: 'intent', itemKey: null });
    await initDatabase(db);
    await decideOnboarding(db, 0);
    expect(getOnboardingSync(db)).toEqual({ status: 'inProgress', step: 'intent', itemKey: null });
  });

  it('keeps the step and the first day', async () => {
    const { db } = openTestDatabase();
    await initDatabase(db);
    await saveOnboarding(db, { status: 'inProgress', step: 'widget', itemKey: 'event:abc' });
    expect(getOnboardingSync(db)).toEqual({ status: 'inProgress', step: 'widget', itemKey: 'event:abc' });
    await saveOnboarding(db, { status: 'completed', at: '2027-01-01T09:00:00.000Z' });
    expect(getOnboardingSync(db)).toEqual({ status: 'completed', at: '2027-01-01T09:00:00.000Z' });
  });

  it('is never part of a backup', async () => {
    const { db } = openTestDatabase();
    await initDatabase(db);
    await dismissStudioIntro(db);
    const data = await readBackupData(db);
    expect(Object.keys(data.preferences)).not.toContain('onboarding');
    expect(Object.keys(data.preferences)).not.toContain('widgetStudioIntro');
  });
});

describe('reading what was stored', () => {
  it('reads anything it doesn’t understand as no tour, so Home is never blocked', () => {
    expect(parseOnboarding(null)).toEqual({ status: 'existing' });
    expect(parseOnboarding('not json')).toEqual({ status: 'existing' });
    expect(parseOnboarding(JSON.stringify({ v: 2, status: 'notStarted' }))).toEqual({ status: 'existing' });
    expect(parseOnboarding(JSON.stringify({ v: 1, status: 'somethingNew' }))).toEqual({ status: 'existing' });
  });

  it('falls back to the first step and no day when those are damaged', () => {
    expect(parseOnboarding(JSON.stringify({ v: 1, status: 'inProgress', step: 'later', itemKey: 'nope' }))).toEqual({
      status: 'inProgress',
      step: 'welcome',
      itemKey: null,
    });
  });
});

describe('the Meet Widget Studio card', () => {
  it('stays away once put away', async () => {
    const { db } = openTestDatabase();
    await initDatabase(db);
    expect(getStudioIntroDismissedSync(db)).toBe(false);
    await dismissStudioIntro(db);
    expect(getStudioIntroDismissedSync(db)).toBe(true);
  });
});
