import * as SystemUI from 'expo-system-ui';
import { createContext, use, useEffect, useState, type ReactNode } from 'react';
import { Appearance, useColorScheme } from 'react-native';

import type { AccentKey, AppearancePreference, PaletteKey, ThemeKey } from '@/domain/models';
import { usePreference } from '@/services/database';

import { isProTheme, themeLook } from './themes';
import { palette, type AccentTokens, type ColorScheme, type ColorTokens, type PaletteSwatch } from './tokens';

/** Whether this Google account owns Days Tracker Pro, which the gradient themes need. 'checking' until Google Play answers. */
export type ProThemeAccess = 'owned' | 'not-owned' | 'checking';

interface ThemeValue {
  scheme: ColorScheme;
  colors: ColorTokens;
  accent: AccentTokens;
  palette: Record<PaletteKey, PaletteSwatch>;
  /** Night sky at night: stars behind every screen (see `Backdrop`). */
  stars: boolean;
  appearance: AppearancePreference;
  setAppearance: (appearance: AppearancePreference) => void;
  /** Classic's highlight colour, which the widgets use too. */
  accentKey: AccentKey;
  setAccentKey: (accent: AccentKey) => void;
  /** The theme on screen: the saved one, or one being tried. */
  themeKey: ThemeKey;
  /** A Pro theme tried without Pro. It shows until it's stopped or the app closes, and is never saved. */
  trialKey: ThemeKey | null;
  ownsProThemes: boolean;
  /** Saves the theme; for a Pro theme without Pro, tries it instead. */
  chooseTheme: (theme: ThemeKey) => void;
  endTrial: () => void;
  /** Once Pro is bought: saves the theme being tried. */
  keepTrial: () => void;
}

const ThemeContext = createContext<ThemeValue | null>(null);

/** Needs the database (for the saved choices), so it goes inside SQLiteProvider. */
export function ThemeProvider({ proThemes, children }: { proThemes: ProThemeAccess; children: ReactNode }) {
  const [appearance, setAppearance] = usePreference('appearance');
  const [accentKey, setAccentKey] = usePreference('accent');
  const [savedTheme, setSavedTheme] = usePreference('theme');
  const [trialKey, setTrialKey] = useState<ThemeKey | null>(null);
  // Follows the override below, so native views (tab bar, dialogs) and ours always agree.
  const systemScheme = useColorScheme();
  const scheme: ColorScheme = appearance === 'system' ? (systemScheme === 'dark' ? 'dark' : 'light') : appearance;

  const ownsProThemes = proThemes === 'owned';
  // A saved Pro theme shows while Google Play is still being asked, so owners don't
  // see Classic flash on every launch; it gives way to Classic only on a clear no.
  const savedShows = !isProTheme(savedTheme) || proThemes !== 'not-owned';
  const themeKey: ThemeKey = trialKey ?? (savedShows ? savedTheme : 'classic');
  const look = themeLook(themeKey, scheme, accentKey);

  useEffect(() => {
    // Not available on web, which only matters for browser previews.
    if (typeof Appearance.setColorScheme !== 'function') return;
    Appearance.setColorScheme(appearance === 'system' ? 'unspecified' : appearance);
  }, [appearance]);

  const windowColour = look.colors.background;
  useEffect(() => {
    // The window background shows briefly during screen transitions and keyboard animations.
    SystemUI.setBackgroundColorAsync(windowColour).catch(() => {});
  }, [windowColour]);

  const value: ThemeValue = {
    scheme,
    colors: look.colors,
    accent: look.accent,
    palette: palette[scheme],
    stars: look.stars,
    appearance,
    setAppearance,
    accentKey,
    setAccentKey,
    themeKey,
    trialKey,
    ownsProThemes,
    chooseTheme: (theme) => {
      if (isProTheme(theme) && !ownsProThemes) {
        setTrialKey(theme);
        return;
      }
      setTrialKey(null);
      setSavedTheme(theme);
    },
    endTrial: () => setTrialKey(null),
    // The trial keeps showing until the next choice, so nothing flickers while
    // Google Play's answer reaches the Pro state.
    keepTrial: () => {
      if (trialKey) setSavedTheme(trialKey);
    },
  };

  return <ThemeContext value={value}>{children}</ThemeContext>;
}

export function useTheme(): ThemeValue {
  const theme = use(ThemeContext);
  if (!theme) throw new Error('useTheme must be used inside ThemeProvider');
  return theme;
}
