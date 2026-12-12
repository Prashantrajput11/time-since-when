import { PALETTE_KEYS, type PaletteKey, type ReminderSettings } from '@/domain/models';

/** Stored JSON that can't be read becomes null rather than crashing a list. */
export function parseJson(value: string | null): unknown {
  if (value == null) return null;
  try {
    return JSON.parse(value);
  } catch {
    return null;
  }
}

export function parseReminders(value: string | null): ReminderSettings | null {
  const parsed = parseJson(value) as Partial<ReminderSettings> | null;
  if (!parsed || !Array.isArray(parsed.offsetsDays) || typeof parsed.time !== 'string') return null;
  return { offsetsDays: parsed.offsetsDays.filter((n) => Number.isInteger(n) && n >= 0), time: parsed.time };
}

export const isPaletteKey = (value: string | null): value is PaletteKey =>
  (PALETTE_KEYS as readonly (string | null)[]).includes(value);
