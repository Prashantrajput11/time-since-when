import { useSQLiteContext } from 'expo-sqlite';
import * as SystemUI from 'expo-system-ui';
import { createContext, use, useEffect, useState, type ReactNode } from 'react';
import { Appearance, useColorScheme } from 'react-native';

import type { AccentKey, AppearancePreference, PaletteKey } from '@/domain/models';
import { getPreferenceSync, setPreference } from '@/services/database';

import { accents, colors, palette, type AccentTokens, type ColorScheme, type ColorTokens, type PaletteSwatch } from './tokens';

interface ThemeValue {
  scheme: ColorScheme;
  colors: ColorTokens;
  accent: AccentTokens;
  palette: Record<PaletteKey, PaletteSwatch>;
  appearance: AppearancePreference;
  setAppearance: (appearance: AppearancePreference) => void;
  accentKey: AccentKey;
  setAccentKey: (accent: AccentKey) => void;
}

const ThemeContext = createContext<ThemeValue | null>(null);

const warn = (what: string) => (error: unknown) => console.warn(`Could not save the ${what}`, error);

/** Needs the database (for the saved choices), so it goes inside SQLiteProvider. */
export function ThemeProvider({ children }: { children: ReactNode }) {
  const db = useSQLiteContext();
  const [appearance, setAppearanceState] = useState(() => getPreferenceSync(db, 'appearance'));
  const [accentKey, setAccentState] = useState(() => getPreferenceSync(db, 'accent'));
  // Follows the override below, so native views (tab bar, dialogs) and ours always agree.
  const systemScheme = useColorScheme();
  const scheme: ColorScheme = appearance === 'system' ? (systemScheme === 'dark' ? 'dark' : 'light') : appearance;

  useEffect(() => {
    // Not available on web, which only matters for browser previews.
    if (typeof Appearance.setColorScheme !== 'function') return;
    Appearance.setColorScheme(appearance === 'system' ? 'unspecified' : appearance);
  }, [appearance]);

  useEffect(() => {
    // The window background shows briefly during screen transitions and keyboard animations.
    SystemUI.setBackgroundColorAsync(colors[scheme].background).catch(() => {});
  }, [scheme]);

  const value: ThemeValue = {
    scheme,
    colors: colors[scheme],
    accent: accents[scheme][accentKey],
    palette: palette[scheme],
    appearance,
    setAppearance: (next) => {
      setAppearanceState(next);
      setPreference(db, 'appearance', next).catch(warn('appearance'));
    },
    accentKey,
    setAccentKey: (next) => {
      setAccentState(next);
      setPreference(db, 'accent', next).catch(warn('accent colour'));
    },
  };

  return <ThemeContext value={value}>{children}</ThemeContext>;
}

export function useTheme(): ThemeValue {
  const theme = use(ThemeContext);
  if (!theme) throw new Error('useTheme must be used inside ThemeProvider');
  return theme;
}
