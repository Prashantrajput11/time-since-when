import { formatCount } from '@/lib/format-date';

/**
 * How wide each character of the numbers font (fonts.numbers) is, in
 * thousandths of its size, read from the font file. Anything else counts as a
 * wide letter.
 */
const ADVANCES: Record<string, number> = {
  '0': 424,
  '1': 244,
  '2': 415,
  '3': 400,
  '4': 446,
  '5': 422,
  '6': 443,
  '7': 360,
  '8': 427,
  '9': 434,
  ',': 146,
  '.': 170,
  ' ': 152,
  '\u00a0': 152,
  '\u202f': 152,
};
const OTHER = 460;

/** How wide `text` is in the numbers font at size 1, with the theme's tight letter spacing (-1%). */
export function counterWidthPerSize(text: string): number {
  const chars = [...text];
  const advances = chars.reduce((sum, char) => sum + (ADVANCES[char] ?? OTHER), 0) / 1000;
  return advances - 0.01 * Math.max(0, chars.length - 1);
}

/**
 * The biggest font size, up to `max`, at which a counter ('26', '2,142',
 * 'Today') fits in `width`, never below `min`. `fontScale` is the phone's text
 * size setting, already capped at the variant's maxFontSizeMultiplier.
 */
export function fitCounterSize(text: string, max: number, width: number, fontScale = 1, min = Math.round(max * 0.4)): number {
  const perSize = counterWidthPerSize(text) * fontScale;
  if (perSize <= 0 || width <= 0) return max;
  return Math.max(min, Math.min(max, Math.floor(width / perSize)));
}

/** The number in a counter's text, if the text is just a number ('1,204'); not 'Today' or '6y 9m'. */
export function countIn(text: string): number | null {
  if (!/^\d/.test(text)) return null;
  const digits = text.replace(/\D/g, '');
  if (digits.length === 0 || digits.length > 9) return null;
  const n = Number(digits);
  return formatCount(n) === text ? n : null;
}

/** Eases out: fast at first, settling on the number. */
export const easeOut = (progress: number) => 1 - (1 - progress) ** 3;
