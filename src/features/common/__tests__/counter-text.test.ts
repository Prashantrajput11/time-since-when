import { countIn, easeOut } from '../counter-fit';

describe('countIn', () => {
  it('reads a plain or grouped number', () => {
    expect(countIn('0')).toBe(0);
    expect(countIn('26')).toBe(26);
    expect(countIn((1204).toLocaleString())).toBe(1204);
  });

  it('leaves words and durations alone', () => {
    expect(countIn('Today')).toBeNull();
    expect(countIn('6y 9m 27d')).toBeNull();
    expect(countIn('—')).toBeNull();
    expect(countIn('')).toBeNull();
  });
});

describe('easeOut', () => {
  it('starts at 0, ends at 1 and is past halfway at the middle', () => {
    expect(easeOut(0)).toBe(0);
    expect(easeOut(1)).toBe(1);
    expect(easeOut(0.5)).toBeGreaterThan(0.5);
  });
});
