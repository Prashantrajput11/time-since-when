import { DMSans_400Regular } from '@expo-google-fonts/dm-sans/400Regular';
import { DMSans_500Medium } from '@expo-google-fonts/dm-sans/500Medium';
import { DMSans_600SemiBold } from '@expo-google-fonts/dm-sans/600SemiBold';
import { InstrumentSerif_400Regular } from '@expo-google-fonts/instrument-serif/400Regular';
import { InstrumentSerif_400Regular_Italic } from '@expo-google-fonts/instrument-serif/400Regular_Italic';
import { useFonts } from 'expo-font';
import { DarkTheme, DefaultTheme, Stack, ThemeProvider as NavigationThemeProvider, type ErrorBoundaryProps } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { SQLiteProvider } from 'expo-sqlite';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { Pressable, StyleSheet, Text, useColorScheme, View } from 'react-native';

import { BackupSync } from '@/features/backup/backup-sync';
import { ProProvider, usePro } from '@/features/pro/pro-state';
import { ReminderSync, useReminderTaps } from '@/features/reminders/use-reminders';
import { WidgetSync } from '@/features/widgets/widget-sync';
import { DATABASE_NAME, initDatabase } from '@/services/database';
import { configureNotifications } from '@/services/notifications';
import { configurePurchases } from '@/services/purchases';
import { colors as colorTokens, proColors, radii, spacing, ThemeProvider, useTheme } from '@/theme';

SplashScreen.preventAutoHideAsync();
configureNotifications();
configurePurchases();

/** A deep link (a widget tap) opens its screen with Home underneath, so Back goes Home instead of leaving. */
export const unstable_settings = { anchor: '(tabs)' };

const DATABASE_OPTIONS = { enableChangeListener: true };

export default function RootLayout() {
  const [fontsLoaded, fontError] = useFonts({
    // The names are fonts.numbers and fonts.titles in the theme.
    BricolageGrotesque_CondensedExtraBold: require('@/assets/fonts/BricolageGrotesque-CondensedExtraBold.ttf'),
    BricolageGrotesque_TitleBold: require('@/assets/fonts/BricolageGrotesque-TitleBold.ttf'),
    DMSans_400Regular,
    DMSans_500Medium,
    DMSans_600SemiBold,
    InstrumentSerif_400Regular,
    InstrumentSerif_400Regular_Italic,
  });

  // Keep the splash screen up until fonts are ready. If they fail, carry on with the system font.
  if (!fontsLoaded && !fontError) return null;

  return (
    // Renders nothing (the splash screen stays up) until the database is open and migrated.
    <SQLiteProvider databaseName={DATABASE_NAME} options={DATABASE_OPTIONS} onInit={initDatabase}>
      <ProProvider>
        <ThemedApp />
      </ProProvider>
    </SQLiteProvider>
  );
}

/** The gradient themes need Pro, so the theme goes inside the Pro state. */
function ThemedApp() {
  const { isPro, checked } = usePro();
  return (
    <ThemeProvider proThemes={isPro ? 'owned' : checked ? 'not-owned' : 'checking'}>
      <RootNavigator />
    </ThemeProvider>
  );
}

function RootNavigator() {
  const { scheme, colors, accent } = useTheme();
  useReminderTaps();

  useEffect(() => {
    SplashScreen.hideAsync();
  }, []);

  const base = scheme === 'dark' ? DarkTheme : DefaultTheme;
  const navigationTheme = {
    ...base,
    colors: {
      ...base.colors,
      primary: accent.strong,
      background: colors.background,
      card: colors.surface,
      text: colors.text,
      border: colors.border,
    },
  };

  return (
    <NavigationThemeProvider value={navigationTheme}>
      <StatusBar style={scheme === 'dark' ? 'light' : 'dark'} />
      <ReminderSync />
      <WidgetSync />
      <BackupSync />
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.background } }}>
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="event/[id]/index" />
        <Stack.Screen name="event/new" options={{ animation: 'slide_from_bottom' }} />
        <Stack.Screen name="event/[id]/edit" options={{ animation: 'slide_from_bottom' }} />
        <Stack.Screen name="activity/[id]/index" />
        <Stack.Screen name="activity/[id]/history" />
        <Stack.Screen name="activity/new" options={{ animation: 'slide_from_bottom' }} />
        <Stack.Screen name="activity/[id]/edit" options={{ animation: 'slide_from_bottom' }} />
        <Stack.Screen name="search" options={{ animation: 'fade' }} />
        <Stack.Screen name="ideas" />
        <Stack.Screen name="archive" />
        <Stack.Screen name="categories" />
        <Stack.Screen name="category/new" options={{ animation: 'slide_from_bottom' }} />
        <Stack.Screen name="category/[id]" options={{ animation: 'slide_from_bottom' }} />
        <Stack.Screen name="pro" options={{ animation: 'slide_from_bottom', contentStyle: { backgroundColor: proColors.background } }} />
      </Stack>
    </NavigationThemeProvider>
  );
}

/** Shown if startup fails, e.g. the database can't be opened. Uses no app providers. */
export function ErrorBoundary({ error, retry }: ErrorBoundaryProps) {
  const colors = colorTokens[useColorScheme() === 'dark' ? 'dark' : 'light'];

  useEffect(() => {
    SplashScreen.hideAsync();
  }, []);

  return (
    <View style={[styles.error, { backgroundColor: colors.background }]}>
      <Text style={[styles.errorTitle, { color: colors.text }]} accessibilityRole="header">
        Something went wrong
      </Text>
      <Text style={[styles.errorMessage, { color: colors.textSecondary }]}>{error.message}</Text>
      <Pressable
        accessibilityRole="button"
        onPress={retry}
        style={[styles.errorButton, { backgroundColor: colors.inverse }]}
      >
        <Text style={[styles.errorButtonLabel, { color: colors.onInverse }]}>Try again</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  error: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.md,
    padding: spacing.xl,
  },
  errorTitle: {
    fontSize: 20,
    fontWeight: '600',
  },
  errorMessage: {
    fontSize: 15,
    textAlign: 'center',
  },
  errorButton: {
    minHeight: 48,
    justifyContent: 'center',
    paddingHorizontal: spacing.xl,
    borderRadius: radii.button,
    marginTop: spacing.sm,
  },
  errorButtonLabel: {
    fontSize: 15,
    fontWeight: '600',
  },
});
