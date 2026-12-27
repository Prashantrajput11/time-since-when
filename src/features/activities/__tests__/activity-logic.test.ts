import type { Activity } from '@/domain/models';
import { formatFullDate } from '@/lib/format-date';

import {
  draftFirstLog,
  draftFromActivity,
  draftToActivityInput,
  emptyActivityDraft,
  previewActivity,
  validateActivityDraft,
  validateLog,
  type ActivityDraft,
} from '../activity-draft';
import { describeActivity } from '../activity-view';

const TODAY = '2026-12-11';
const STAMP = new Date(2026, 10, 20, 12).toISOString();

function activity(overrides: Partial<Activity> = {}): Activity {
  return {
    id: 'a1',
    title: 'Haircut',
    categoryId: null,
    icon: null,
    colour: null,
    targetInterval: null,
    reminders: null,
    isFavourite: false,
    isArchived: false,
    createdAt: STAMP,
    updatedAt: STAMP,
    ...overrides,
  };
}

const logs = (last: string | null, count = last ? 1 : 0, first = last) => ({ count, first, last });

describe('describeActivity', () => {
  it('counts days since the last log', () => {
    const view = describeActivity(activity(), logs('2026-11-29'), TODAY);
    expect(view).toMatchObject({ value: '12', unit: 'days since', lastLine: `Last done ${formatFullDate('2026-11-29')}`, due: null, targetProgress: null });
    expect(view.summary).toBe(`Haircut, 12 days since, last done ${formatFullDate('2026-11-29')}`);
  });

  it('says one day, and Today on the day', () => {
    expect(describeActivity(activity(), logs('2026-12-10'), TODAY)).toMatchObject({ value: '1', unit: 'day since' });
    const today = describeActivity(activity(), logs(TODAY), TODAY);
    expect(today).toMatchObject({ value: 'Today', unit: '' });
    expect(today.summary).toBe('Haircut, done today');
  });

  it('handles an activity that was never done', () => {
    const view = describeActivity(activity({ targetInterval: { frequency: 'weekly', interval: 2 } }), logs(null), TODAY);
    expect(view).toMatchObject({ value: 'Not yet', unit: '', lastLine: 'Waiting for the first log', due: null, targetProgress: null });
    expect(view.targetText).toBe('Every 2 weeks');
    expect(view.summary).toBe('Haircut, not logged yet');
  });

  it('shows when it is due against the target', () => {
    const target = { targetInterval: { frequency: 'weekly' as const, interval: 2 } };
    const due = describeActivity(activity(target), logs('2026-12-04'), TODAY);
    expect(due.due).toEqual({ kind: 'upcoming', days: 7, text: 'Due in 7 days' });
    expect(due.targetProgress).toBe(0.5);
    expect(due.summary).toBe(`Haircut, 7 days since, last done ${formatFullDate('2026-12-04')}, due in 7 days`);

    expect(describeActivity(activity(target), logs('2026-11-28'), TODAY).due?.text).toBe('Due tomorrow');
    expect(describeActivity(activity(target), logs('2026-11-27'), TODAY).due).toEqual({ kind: 'today', days: 0, text: 'Due today' });

    const overdue = describeActivity(activity(target), logs('2026-11-26'), TODAY);
    expect(overdue.due).toEqual({ kind: 'overdue', days: 1, text: 'Overdue by 1 day' });
    expect(overdue.targetProgress).toBe(1);
  });

  it('puts when it is due on the strip, else the target, else the last time', () => {
    const target = { targetInterval: { frequency: 'weekly' as const, interval: 2 } };
    expect(describeActivity(activity(target), logs('2026-12-04'), TODAY).stripLabel).toBe('Due in 7 days');
    expect(describeActivity(activity(target), logs('2026-11-26'), TODAY).stripLabel).toBe('Overdue by 1 day');
    expect(describeActivity(activity(target), logs(null), TODAY).stripLabel).toBe('Every 2 weeks');
    expect(describeActivity(activity(), logs('2026-11-29'), TODAY).stripLabel).toBe(`Last ${formatFullDate('2026-11-29')}`);
    expect(describeActivity(activity(), logs(null), TODAY).stripLabel).toBe('Not logged yet');
  });

  it('gives the average gap from all logs', () => {
    expect(describeActivity(activity(), logs('2026-12-01', 3, '2026-11-01'), TODAY).stats.averageIntervalDays).toBe(15);
  });
});

describe('activity drafts', () => {
  const valid: ActivityDraft = { ...emptyActivityDraft(TODAY), title: 'Haircut' };

  it('starts as done today, without a target', () => {
    expect(emptyActivityDraft(TODAY)).toMatchObject({ lastDone: TODAY, hasTarget: false, icon: 'restart_alt', colour: 'sage' });
    expect(validateActivityDraft(valid, TODAY)).toEqual({});
  });

  it('needs a name', () => {
    expect(validateActivityDraft({ ...valid, title: '  ' }, TODAY).title).toBe('Give it a name.');
  });

  it('refuses a last-done date in the future, and allows none', () => {
    expect(validateActivityDraft({ ...valid, lastDone: '2026-12-12' }, TODAY).lastDone).toBe('Pick today or an earlier day.');
    expect(validateActivityDraft({ ...valid, lastDone: null }, TODAY)).toEqual({});
  });

  it('checks the target only when it is on', () => {
    expect(validateActivityDraft({ ...valid, interval: 0 }, TODAY)).toEqual({});
    expect(validateActivityDraft({ ...valid, hasTarget: true, interval: 0 }, TODAY).interval).toBeDefined();
  });

  it('turns into stored input and a first log', () => {
    const draft = { ...valid, title: ' Haircut ', hasTarget: true, frequency: 'weekly' as const, interval: 4 };
    expect(draftToActivityInput(draft)).toEqual({
      title: 'Haircut',
      categoryId: null,
      icon: 'restart_alt',
      colour: 'sage',
      targetInterval: { frequency: 'weekly', interval: 4 },
      reminders: null,
      isFavourite: false,
    });
    expect(draftFirstLog(draft)).toEqual({ occurrenceDate: TODAY, note: null });
    expect(draftFirstLog({ ...draft, lastDone: null })).toBeNull();
  });

  it('round-trips an activity, using its category look when it has none of its own', () => {
    const category = {
      id: 'health',
      name: 'Health',
      icon: 'favorite',
      colour: 'rose' as const,
      isCustom: false,
      sortOrder: 0,
      createdAt: STAMP,
      updatedAt: STAMP,
    };
    const draft = draftFromActivity(activity({ categoryId: 'health', targetInterval: { frequency: 'monthly', interval: 6 } }), [category]);
    expect(draft).toMatchObject({ icon: 'favorite', colour: 'rose', hasTarget: true, frequency: 'monthly', interval: 6 });
  });
});

describe('validateLog', () => {
  it('accepts today and earlier days', () => {
    expect(validateLog({ occurrenceDate: TODAY, note: null }, TODAY)).toEqual({});
    expect(validateLog({ occurrenceDate: '2020-02-29', note: 'leap' }, TODAY)).toEqual({});
  });

  it('refuses the future, bad dates and long notes', () => {
    expect(validateLog({ occurrenceDate: '2026-12-12', note: null }, TODAY).date).toBe('Pick today or an earlier day.');
    expect(validateLog({ occurrenceDate: '2026-02-30', note: null }, TODAY).date).toBe('Pick a date.');
    expect(validateLog({ occurrenceDate: TODAY, note: 'x'.repeat(201) }, TODAY).note).toBeDefined();
  });
});

describe('activity reminders', () => {
  const reminders = { offsetsDays: [0], time: '18:30' };
  const base = { ...emptyActivityDraft('2026-12-11'), title: 'Haircut', reminders };

  it('saves reminders only with a target, which they count back from', () => {
    expect(draftToActivityInput(base).reminders).toBeNull();
    expect(draftToActivityInput({ ...base, hasTarget: true }).reminders).toEqual(reminders);
  });

  it('needs at least one day when reminders are on', () => {
    const empty = { ...base, hasTarget: true, reminders: { offsetsDays: [], time: '18:30' } };
    expect(validateActivityDraft(empty, '2026-12-11').reminders).toMatch(/at least one/);
    expect(validateActivityDraft({ ...empty, hasTarget: false }, '2026-12-11').reminders).toBeUndefined();
  });
});

describe('previewActivity', () => {
  it('is the activity as it would be saved, with a stand-in name', () => {
    const basis = { id: 'preview', createdAt: new Date(2026, 11, 1, 12).toISOString(), title: 'e.g. Haircut' };
    const draft = { ...emptyActivityDraft('2026-12-11'), hasTarget: true, frequency: 'weekly' as const, interval: 4 };
    const preview = previewActivity(draft, basis);
    expect(preview).toMatchObject({ id: 'preview', title: 'e.g. Haircut', targetInterval: { frequency: 'weekly', interval: 4 } });
    expect(previewActivity({ ...draft, title: 'Haircut', hasTarget: false }, basis)).toMatchObject({ title: 'Haircut', targetInterval: null });
  });
});
