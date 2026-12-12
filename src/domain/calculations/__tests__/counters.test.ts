import { countdownProgress, countdownState, sinceState, spanBreakdown } from '../counters';

const TODAY = '2026-12-11';

describe('countdownState', () => {
  it('counts down to a one-off date', () => {
    expect(countdownState('2026-12-25', null, TODAY)).toEqual({ kind: 'upcoming', daysLeft: 14, target: '2026-12-25' });
  });

  it('says today on the day', () => {
    expect(countdownState(TODAY, null, TODAY)).toEqual({ kind: 'today', target: TODAY });
  });

  it('shows a passed one-off date as done, never negative', () => {
    expect(countdownState('2026-12-01', null, TODAY)).toEqual({ kind: 'done', daysAgo: 10, target: '2026-12-01' });
  });

  it('rolls a repeating date forward', () => {
    expect(countdownState('1990-12-11', { frequency: 'yearly', interval: 1 }, TODAY)).toEqual({ kind: 'today', target: TODAY });
    expect(countdownState('1990-12-25', { frequency: 'yearly', interval: 1 }, TODAY)).toEqual({
      kind: 'upcoming',
      daysLeft: 14,
      target: '2026-12-25',
    });
    expect(countdownState('1990-12-10', { frequency: 'yearly', interval: 1 }, TODAY)).toEqual({
      kind: 'upcoming',
      daysLeft: 364,
      target: '2027-12-10',
    });
  });

  it('waits for a repeating date that has not started', () => {
    expect(countdownState('2027-03-01', { frequency: 'yearly', interval: 1 }, TODAY)).toEqual({
      kind: 'upcoming',
      daysLeft: 80,
      target: '2027-03-01',
    });
  });

  it('shows an ended series as done since its last date', () => {
    expect(countdownState('2026-01-05', { frequency: 'monthly', interval: 1, endDate: '2026-06-30' }, TODAY)).toEqual({
      kind: 'done',
      daysAgo: 189,
      target: '2026-06-05',
    });
  });
});

describe('sinceState', () => {
  it('counts up from a date', () => {
    expect(sinceState('2026-01-01', null, TODAY)).toEqual({
      kind: 'elapsed',
      days: 344,
      duration: { years: 0, months: 11, days: 10 },
      nextRepeat: null,
    });
  });

  it('gives the next anniversary', () => {
    expect(sinceState('2020-02-14', { frequency: 'yearly', interval: 1 }, TODAY)).toEqual({
      kind: 'elapsed',
      days: 2492,
      duration: { years: 6, months: 9, days: 27 },
      nextRepeat: '2027-02-14',
    });
  });

  it('shows an anniversary that falls today', () => {
    const state = sinceState('2020-12-11', { frequency: 'yearly', interval: 1 }, TODAY);
    expect(state.kind === 'elapsed' && state.nextRepeat).toBe(TODAY);
  });

  it('does not treat the start day as its own repeat', () => {
    const state = sinceState(TODAY, { frequency: 'yearly', interval: 1 }, TODAY);
    expect(state).toEqual({ kind: 'elapsed', days: 0, duration: { years: 0, months: 0, days: 0 }, nextRepeat: '2027-12-11' });
  });

  it('handles a date that is still ahead', () => {
    expect(sinceState('2026-12-20', null, TODAY)).toEqual({ kind: 'notYet', daysUntil: 9 });
  });
});

describe('spanBreakdown', () => {
  it('gives days, weeks and a calendar span', () => {
    const expected = { totalDays: 80, weeks: 11, weekDays: 3, duration: { years: 0, months: 2, days: 18 } };
    expect(spanBreakdown(TODAY, '2027-03-01')).toEqual(expected);
    expect(spanBreakdown('2027-03-01', TODAY)).toEqual(expected);
  });
});

describe('countdownProgress', () => {
  it('measures the share of the wait that has passed', () => {
    expect(countdownProgress('2026-12-01', '2026-12-21', TODAY)).toBe(0.5);
    expect(countdownProgress('2026-12-01', '2026-12-05', TODAY)).toBe(1);
    expect(countdownProgress('2026-12-15', '2026-12-21', TODAY)).toBe(0);
  });

  it('is null without a span', () => {
    expect(countdownProgress(TODAY, TODAY, TODAY)).toBeNull();
  });
});
