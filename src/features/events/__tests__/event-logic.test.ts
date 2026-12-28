import type { DayEvent } from '@/domain/models';

import { draftFromEvent, draftToInput, emptyDraft, previewEvent, validateDraft, type EventDraft } from '../event-draft';
import { celebrates, describeEvent, describeRule, longDateLine, shareText, waitProgress } from '../event-view';

const TODAY = '2026-12-11';

function event(overrides: Partial<DayEvent>): DayEvent {
  return {
    id: overrides.title ?? 'id',
    title: 'Event',
    type: 'countdown',
    categoryId: null,
    eventDate: '2026-12-25',
    icon: null,
    colour: null,
    coverImageUri: null,
    recurrence: null,
    reminders: null,
    isFavourite: false,
    isArchived: false,
    // Local noon, so the created day is the same in every time zone.
    createdAt: new Date(2026, 10, 20, 12).toISOString(),
    updatedAt: new Date(2026, 10, 20, 12).toISOString(),
    ...overrides,
  };
}

describe('describeRule', () => {
  it('reads naturally', () => {
    expect(describeRule({ frequency: 'yearly', interval: 1 })).toBe('Every year');
    expect(describeRule({ frequency: 'monthly', interval: 6 })).toBe('Every 6 months');
    expect(describeRule({ frequency: 'daily', interval: 1, endDate: '2027-06-01' })).toMatch(/^Every day until /);
  });
});

describe('describeEvent', () => {
  it('counts down', () => {
    const view = describeEvent(event({ title: 'Trip' }), TODAY);
    expect(view).toMatchObject({ value: '14', unit: 'days left', typeLabel: 'Countdown', isUpcoming: true, isDone: false });
    expect(view.focusDate).toBe('2026-12-25');
  });

  it('uses the singular for one day', () => {
    expect(describeEvent(event({ eventDate: '2026-12-12' }), TODAY).unit).toBe('day left');
  });

  it('says Today on the day', () => {
    expect(describeEvent(event({ eventDate: TODAY }), TODAY)).toMatchObject({ value: 'Today', unit: '', isUpcoming: true });
  });

  it('shows a passed one-off countdown as done', () => {
    expect(describeEvent(event({ eventDate: '2026-12-01' }), TODAY)).toMatchObject({
      value: '10',
      unit: 'days ago',
      isUpcoming: false,
      isDone: true,
    });
  });

  it('counts up for since days', () => {
    const view = describeEvent(event({ type: 'since', eventDate: '2020-02-14' }), TODAY);
    expect(view).toMatchObject({ value: '2,492', unit: 'days', typeLabel: 'Since', isUpcoming: false });
    expect(view.dateLine).toMatch(/^Since /);
    expect(view.stripLabel).toBe(view.dateLine);
    expect(view.repeatLabel).toBeNull();
  });

  it('mentions the repeat on countdowns', () => {
    const view = describeEvent(event({ eventDate: '1990-12-25', recurrence: { frequency: 'yearly', interval: 1 } }), TODAY);
    expect(view.dateLine).toMatch(/every year$/);
    expect(view.focusDate).toBe('2026-12-25');
  });

  it('puts the date alone on the strip, and the repeat apart', () => {
    const once = describeEvent(event({}), TODAY);
    expect(once.stripLabel).toBe(once.dateLine);
    expect(once.repeatLabel).toBeNull();

    const yearly = describeEvent(event({ eventDate: '1990-12-25', recurrence: { frequency: 'yearly', interval: 1 } }), TODAY);
    expect(yearly.stripLabel).toBe(once.stripLabel);
    expect(yearly.repeatLabel).toBe('Every year');
    expect(yearly.dateLine).toBe(`${yearly.stripLabel} · every year`);
  });

  it('keeps the date on the strip on the day and after it', () => {
    const today = describeEvent(event({ eventDate: TODAY }), TODAY);
    expect(today.value).toBe('Today');
    expect(today.stripLabel).toBe(today.dateLine);
    expect(describeEvent(event({ eventDate: '2026-12-01' }), TODAY).stripLabel).toBe(describeEvent(event({ eventDate: '2026-12-01' }), TODAY).dateLine);
  });
});

describe('sharing', () => {
  it('says how long is left, with the full date', () => {
    const view = describeEvent(event({ title: 'Goa trip' }), TODAY);
    expect(longDateLine(view)).toMatch(/2026/);
    expect(shareText(view)).toBe(`Goa trip: 14 days left, ${longDateLine(view)}`);
  });

  it('says today on the day', () => {
    expect(shareText(describeEvent(event({ title: 'Trip', eventDate: TODAY }), TODAY))).toMatch(/^Trip: today, /);
  });

  it('counts a since day from its start', () => {
    const view = describeEvent(event({ title: 'Quit sugar', type: 'since', eventDate: '2026-12-01' }), TODAY);
    expect(longDateLine(view)).toMatch(/^Since .*2026$/);
    expect(shareText(view)).toMatch(/^Quit sugar: 10 days since .*2026$/);
  });
});

describe('celebrates', () => {
  const on = (overrides: Partial<DayEvent>) => celebrates(describeEvent(event(overrides), TODAY), TODAY);

  it('marks a countdown on its day, and not before', () => {
    expect(on({ eventDate: TODAY })).toBe(true);
    expect(on({ eventDate: '2026-12-12' })).toBe(false);
  });

  it('marks a since day every 100th day and on its anniversary', () => {
    // 2026-09-02 is 100 days before 2026-12-11.
    expect(on({ type: 'since', eventDate: '2026-09-02' })).toBe(true);
    expect(on({ type: 'since', eventDate: '2026-09-03' })).toBe(false);
    expect(on({ type: 'since', eventDate: '2020-12-11' })).toBe(true);
    // Day one is the calendar's, not a celebration.
    expect(on({ type: 'since', eventDate: TODAY })).toBe(false);
  });

  it('follows a since day’s own repeat', () => {
    expect(on({ type: 'since', eventDate: '2026-10-11', recurrence: { frequency: 'monthly', interval: 1, endDate: null } })).toBe(true);
    expect(on({ type: 'since', eventDate: '2026-10-11' })).toBe(false);
  });
});

describe('waitProgress', () => {
  it('measures from creation for one-off countdowns', () => {
    // Created 20 Nov, due 25 Dec: 21 of 35 days have passed.
    expect(waitProgress(describeEvent(event({}), TODAY), TODAY)).toBeCloseTo(0.6);
  });

  it('measures from the previous occurrence for repeating ones', () => {
    const view = describeEvent(
      event({ eventDate: '2026-12-01', recurrence: { frequency: 'monthly', interval: 1 }, createdAt: '2026-01-01T12:00:00.000Z' }),
      TODAY,
    );
    // Previous 1 Dec, next 1 Jan: 10 of 31 days.
    expect(waitProgress(view, TODAY)).toBeCloseTo(10 / 31);
  });

  it('is null on the day a countdown was created', () => {
    const createdToday = new Date(2026, 11, 11, 12).toISOString();
    expect(waitProgress(describeEvent(event({ createdAt: createdToday }), TODAY), TODAY)).toBeNull();
  });

  it('is null for since days and finished countdowns', () => {
    expect(waitProgress(describeEvent(event({ type: 'since', eventDate: '2020-01-01' }), TODAY), TODAY)).toBeNull();
    expect(waitProgress(describeEvent(event({ eventDate: '2026-12-01' }), TODAY), TODAY)).toBeNull();
  });
});

describe('drafts', () => {
  const valid: EventDraft = { ...emptyDraft('countdown', TODAY), title: 'Trip', eventDate: '2026-12-25' };

  it('accepts a valid countdown', () => {
    expect(validateDraft(valid, TODAY)).toEqual({});
  });

  it('needs a name', () => {
    expect(validateDraft({ ...valid, title: '  ' }, TODAY).title).toBeDefined();
  });

  it('keeps one-off countdowns in the future, unless the date is unchanged', () => {
    expect(validateDraft({ ...valid, eventDate: '2026-12-01' }, TODAY).eventDate).toBeDefined();
    expect(validateDraft({ ...valid, eventDate: '2026-12-01' }, TODAY, '2026-12-01')).toEqual({});
    expect(validateDraft({ ...valid, eventDate: '1990-12-01', repeats: true }, TODAY)).toEqual({});
  });

  it('keeps since days in the past', () => {
    const since = { ...emptyDraft('since', TODAY), title: 'Job' };
    expect(validateDraft(since, TODAY)).toEqual({});
    expect(validateDraft({ ...since, eventDate: '2026-12-12' }, TODAY).eventDate).toBeDefined();
  });

  it('checks the repeat settings', () => {
    const repeating = { ...valid, repeats: true, frequency: 'monthly' as const };
    expect(validateDraft({ ...repeating, interval: 0 }, TODAY).interval).toBeDefined();
    expect(validateDraft({ ...repeating, endDate: '2026-12-24' }, TODAY).endDate).toMatch(/on or after/);
    expect(validateDraft({ ...repeating, eventDate: '2026-01-05', endDate: '2026-06-30' }, TODAY).endDate).toMatch(/already ended/);
  });

  it('round-trips through an event', () => {
    const input = draftToInput({ ...valid, repeats: true, frequency: 'yearly', interval: 2, title: ' Trip ' });
    expect(input).toMatchObject({ title: 'Trip', recurrence: { frequency: 'yearly', interval: 2, endDate: null } });
    const back = draftFromEvent(event({ ...input, id: 'x' }));
    expect(back).toMatchObject({ title: 'Trip', repeats: true, frequency: 'yearly', interval: 2 });
    expect(draftToInput({ ...valid, repeats: false }).recurrence).toBeNull();
  });

  it('falls back to the category look', () => {
    const draft = draftFromEvent(event({ categoryId: 'travel', icon: null, colour: null }), [
      { id: 'travel', name: 'Travel', icon: 'flight', colour: 'sky', isCustom: false, sortOrder: 0, createdAt: '', updatedAt: '' },
    ]);
    expect(draft).toMatchObject({ icon: 'flight', colour: 'sky' });
  });
});

describe('event reminders', () => {
  const reminders = { offsetsDays: [0, 7], time: '09:00' };

  it('keeps reminders through editing', () => {
    expect(draftFromEvent(event({ reminders })).reminders).toEqual(reminders);
    expect(draftToInput({ ...emptyDraft('countdown', TODAY), title: 'Goa', reminders }).reminders).toEqual(reminders);
  });

  it('drops them for a since day that doesn’t repeat, since there is no anniversary to count to', () => {
    const since = { ...emptyDraft('since', TODAY), title: 'Moved', reminders };
    expect(draftToInput(since).reminders).toBeNull();
    expect(draftToInput({ ...since, repeats: true }).reminders).toEqual(reminders);
  });

  it('needs at least one day when reminders are on', () => {
    const draft = { ...emptyDraft('countdown', TODAY), title: 'Goa', eventDate: '2026-12-25', reminders: { offsetsDays: [], time: '09:00' } };
    expect(validateDraft(draft, TODAY).reminders).toMatch(/at least one/);
    expect(validateDraft({ ...draft, type: 'since', eventDate: '2020-01-01' }, TODAY).reminders).toBeUndefined();
  });
});

describe('previewEvent', () => {
  const basis = { id: 'preview', createdAt: new Date(2026, 11, 1, 12).toISOString(), title: 'e.g. Goa trip' };

  it('is the event as it would be saved, with a stand-in name', () => {
    const draft = { ...emptyDraft('countdown', TODAY), eventDate: '2026-12-25' };
    const preview = describeEvent(previewEvent(draft, basis), TODAY);
    expect(preview.event.title).toBe('e.g. Goa trip');
    expect(preview.value).toBe('14');
    expect(describeEvent(previewEvent({ ...draft, title: ' Goa ' }, basis), TODAY).event.title).toBe('Goa');
  });

  it('leaves out a repeat the form says is wrong', () => {
    const draft = { ...emptyDraft('countdown', TODAY), repeats: true, frequency: 'monthly' as const, interval: 1 };
    expect(previewEvent(draft, basis).recurrence).not.toBeNull();
    expect(previewEvent(draft, basis, { endDate: 'Before the first date' }).recurrence).toBeNull();
  });
});
