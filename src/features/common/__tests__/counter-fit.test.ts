import { counterWidthPerSize, fitCounterSize } from '../counter-fit';

describe('counterWidthPerSize', () => {
  it('adds up the digits, with the narrow one and comma', () => {
    // 2 , 1 4 2 = 415 + 146 + 244 + 446 + 415, less 4 × 1% spacing
    expect(counterWidthPerSize('2,142')).toBeCloseTo(1.666 - 0.04, 5);
  });

  it('counts a word with the wide default', () => {
    expect(counterWidthPerSize('Today')).toBeCloseTo((5 * 460) / 1000 - 0.04, 5);
  });

  it('is zero for nothing', () => {
    expect(counterWidthPerSize('')).toBe(0);
  });
});

describe('fitCounterSize', () => {
  it('keeps the full size when the number fits', () => {
    expect(fitCounterSize('26', 64, 120)).toBe(64);
  });

  it('shrinks a long number to the width', () => {
    const size = fitCounterSize('12,345', 64, 94);
    expect(size).toBeLessThan(64);
    expect(counterWidthPerSize('12,345') * size).toBeLessThanOrEqual(94);
  });

  it('allows for a larger text setting', () => {
    expect(fitCounterSize('2,142', 64, 110, 1.2)).toBeLessThan(fitCounterSize('2,142', 64, 110, 1));
  });

  it('never goes below the minimum', () => {
    expect(fitCounterSize('1,234,567,890', 64, 40)).toBe(26);
    expect(fitCounterSize('1,234,567,890', 64, 40, 1, 30)).toBe(30);
  });

  it('gives the full size without a width yet', () => {
    expect(fitCounterSize('2,142', 64, 0)).toBe(64);
  });
});
