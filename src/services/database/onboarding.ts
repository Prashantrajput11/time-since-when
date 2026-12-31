import type { SQLiteDatabase } from 'expo-sqlite';

import type { Timestamp } from '@/domain/models';

import { parseJson } from './parse';

/*
 * Where the first-run tour stands (docs/PRD-2.0.md §6), and whether an older
 * installation has put away the "Meet Widget Studio" card. Kept in the
 * preferences table under keys `isPreference` doesn't know, so neither is
 * ever part of a backup.
 */

const KEY = 'onboarding';
const STUDIO_INTRO_KEY = 'widgetStudioIntro';
/** Bumped if the stored shape ever changes; an unknown version reads as finished, never as a tour to repeat. */
const VERSION = 1;

/** The tour's own steps. Creating the first day is the usual form, opened from `intent`. */
export type OnboardingStep = 'welcome' | 'intent' | 'widget';

export type OnboardingState =
  /** A new installation that hasn't opened the tour yet. */
  | { status: 'notStarted' }
  /** `itemKey`: the first day, once there is one ('event:<id>' or 'activity:<id>'). */
  | { status: 'inProgress'; step: OnboardingStep; itemKey: string | null }
  | { status: 'completed' | 'skipped'; at: Timestamp }
  /** The app ran here before the tour existed: never shown. */
  | { status: 'existing' };

const STEPS: readonly OnboardingStep[] = ['welcome', 'intent', 'widget'];

const read = (db: SQLiteDatabase, key: string) =>
  db.getFirstSync<{ value: string }>('SELECT value FROM preferences WHERE key = ?', key)?.value ?? null;

const write = (db: SQLiteDatabase, key: string, value: string) =>
  db.runAsync('INSERT INTO preferences (key, value) VALUES (?, ?) ON CONFLICT (key) DO UPDATE SET value = excluded.value', key, value);

/** What was stored, read defensively: anything it can't make sense of means no tour, so Home is never blocked. */
export function parseOnboarding(value: string | null): OnboardingState {
  const stored = parseJson(value) as Record<string, unknown> | null;
  if (!stored || stored.v !== VERSION) return { status: 'existing' };
  switch (stored.status) {
    case 'notStarted':
      return { status: 'notStarted' };
    case 'inProgress': {
      const step = STEPS.find((candidate) => candidate === stored.step) ?? 'welcome';
      const itemKey = typeof stored.itemKey === 'string' && /^(event|activity):./.test(stored.itemKey) ? stored.itemKey : null;
      return { status: 'inProgress', step, itemKey };
    }
    case 'completed':
    case 'skipped':
      return { status: stored.status, at: typeof stored.at === 'string' ? stored.at : '' };
    default:
      return { status: 'existing' };
  }
}

export function getOnboardingSync(db: SQLiteDatabase): OnboardingState {
  return parseOnboarding(read(db, KEY));
}

export async function saveOnboarding(db: SQLiteDatabase, state: OnboardingState): Promise<void> {
  await write(db, KEY, JSON.stringify({ v: VERSION, ...state }));
}

/**
 * Decides once, from the schema version before this launch's migrations: a new
 * database gets the tour, one that was already there doesn't. Later calls change nothing.
 */
export async function decideOnboarding(db: SQLiteDatabase, schemaVersionAtLaunch: number): Promise<void> {
  const state: OnboardingState = schemaVersionAtLaunch > 0 ? { status: 'existing' } : { status: 'notStarted' };
  await db.runAsync('INSERT INTO preferences (key, value) VALUES (?, ?) ON CONFLICT (key) DO NOTHING', KEY, JSON.stringify({ v: VERSION, ...state }));
}

/** Whether the "Meet Widget Studio" card has been put away (or opened) for good. */
export function getStudioIntroDismissedSync(db: SQLiteDatabase): boolean {
  return read(db, STUDIO_INTRO_KEY) === 'dismissed';
}

export async function dismissStudioIntro(db: SQLiteDatabase): Promise<void> {
  await write(db, STUDIO_INTRO_KEY, 'dismissed');
}
