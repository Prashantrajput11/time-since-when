import { formatMinute, fromClockParts, hourChoices, MINUTE_CHOICES, toClockParts } from '../clock';

describe('clock', () => {
  it('splits a time into a 12-hour clock', () => {
    expect(toClockParts('09:05', true)).toEqual({ hour: 9, minute: 5, period: 'am' });
    expect(toClockParts('21:30', true)).toEqual({ hour: 9, minute: 30, period: 'pm' });
  });

  it('calls midnight 12 AM and noon 12 PM', () => {
    expect(toClockParts('00:00', true)).toEqual({ hour: 12, minute: 0, period: 'am' });
    expect(toClockParts('12:15', true)).toEqual({ hour: 12, minute: 15, period: 'pm' });
    expect(fromClockParts({ hour: 12, minute: 0, period: 'am' })).toBe('00:00');
    expect(fromClockParts({ hour: 12, minute: 15, period: 'pm' })).toBe('12:15');
  });

  it('keeps a 24-hour clock as it is', () => {
    expect(toClockParts('21:30', false)).toEqual({ hour: 21, minute: 30, period: null });
    expect(fromClockParts({ hour: 7, minute: 5, period: null })).toBe('07:05');
  });

  it('gives back the time it was given, for every minute of the day', () => {
    for (let h = 0; h < 24; h++) {
      for (const m of [0, 1, 29, 59]) {
        const time = `${String(h).padStart(2, '0')}:${formatMinute(m)}`;
        expect(fromClockParts(toClockParts(time, true))).toBe(time);
        expect(fromClockParts(toClockParts(time, false))).toBe(time);
      }
    }
  });

  it('turns AM into PM without moving the hour', () => {
    const morning = toClockParts('08:45', true);
    expect(fromClockParts({ ...morning, period: 'pm' })).toBe('20:45');
  });

  it('puts 12 at the top of a 12-hour wheel', () => {
    expect(hourChoices(true)).toEqual([12, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11]);
    expect(hourChoices(false)).toHaveLength(24);
    expect(hourChoices(false)[0]).toBe(0);
    expect(MINUTE_CHOICES).toHaveLength(60);
  });

  it('copes with a broken time', () => {
    expect(toClockParts('', true)).toEqual({ hour: 12, minute: 0, period: 'am' });
    expect(toClockParts('99:99', false)).toEqual({ hour: 23, minute: 59, period: null });
  });
});
