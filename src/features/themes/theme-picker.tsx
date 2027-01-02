import { useRouter } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';

import { AppText } from '@/components/app-text';
import { Button } from '@/components/button';
import { PressableScale } from '@/components/pressable-scale';
import { THEME_KEYS, type ThemeKey } from '@/domain/models';
import { haptics } from '@/lib/haptics';
import { fonts, isProTheme, radii, spacing, THEME_NAMES, themeLook, useTheme } from '@/theme';

/**
 * Settings → Theme: Classic and the Pro gradient themes, each drawn as a small
 * screen in its own colours. Without Pro, a Pro theme is tried on the whole
 * app, with a note to unlock it; nothing is saved until Pro is bought.
 */
export function ThemePicker() {
  const router = useRouter();
  const { themeKey, trialKey, ownsProThemes, chooseTheme, endTrial } = useTheme();
  const trying = trialKey !== null && !ownsProThemes;
  return (
    <>
      <View accessibilityRole="radiogroup" accessibilityLabel="Theme" style={styles.tiles}>
        {THEME_KEYS.map((key) => (
          <ThemeTile
            key={key}
            theme={key}
            selected={key === themeKey}
            locked={isProTheme(key) && !ownsProThemes}
            onPress={() => {
              if (key === themeKey) return;
              haptics.tap();
              chooseTheme(key);
            }}
          />
        ))}
      </View>
      {trying ? <TrialNote name={THEME_NAMES[trialKey]} onUnlock={() => router.push('/pro')} onStop={endTrial} /> : null}
    </>
  );
}

function ThemeTile({ theme, selected, locked, onPress }: { theme: ThemeKey; selected: boolean; locked: boolean; onPress: () => void }) {
  const { scheme, colors, accentKey } = useTheme();
  const look = themeLook(theme, scheme, accentKey);
  const name = THEME_NAMES[theme];
  return (
    <PressableScale
      accessibilityRole="radio"
      accessibilityLabel={locked ? `${name}, Pro` : name}
      accessibilityState={{ checked: selected }}
      onPress={onPress}
      scaleTo={0.95}
      style={styles.tile}
    >
      <View style={[styles.ring, { borderColor: selected ? colors.text : 'transparent' }]}>
        <View
          importantForAccessibility="no-hide-descendants"
          style={[styles.screen, { backgroundColor: look.colors.background, backgroundImage: look.colors.backdrop, borderColor: look.colors.border }]}
        >
          {look.stars ? MINI_STARS.map((star, i) => <View key={i} style={[styles.star, star]} />) : null}
          <View style={[styles.page, { backgroundColor: look.colors.surface, borderColor: look.colors.border, boxShadow: look.colors.cardShadow }]}>
            <View style={[styles.strip, { backgroundColor: look.accent.strong }]} />
            <Text allowFontScaling={false} style={[styles.count, { color: look.colors.text }]}>
              27
            </Text>
          </View>
          <View style={[styles.button, { backgroundColor: look.accent.strong }]} />
          {locked ? (
            <View style={[styles.badge, { backgroundColor: look.colors.inverse }]}>
              <Text allowFontScaling={false} style={[styles.badgeText, { color: look.colors.onInverse }]}>
                PRO
              </Text>
            </View>
          ) : null}
        </View>
      </View>
      <AppText variant="caption" tone={selected ? 'default' : 'secondary'} numberOfLines={1} style={selected ? styles.chosen : undefined}>
        {name}
      </AppText>
    </PressableScale>
  );
}

function TrialNote({ name, onUnlock, onStop }: { name: string; onUnlock: () => void; onStop: () => void }) {
  const { accent } = useTheme();
  return (
    <View accessibilityLiveRegion="polite" style={[styles.trial, { backgroundColor: accent.tint }]}>
      <View style={styles.trialText}>
        <AppText variant="bodyStrong">Trying {name}</AppText>
        <AppText tone="secondary">Look around the app in it. Unlock Pro to keep it.</AppText>
      </View>
      <View style={styles.trialActions}>
        <View style={styles.flex}>
          <Button label="Unlock Pro" onPress={onUnlock} />
        </View>
        <Button label="Stop" variant="secondary" accessibilityLabel={`Stop trying ${name}`} onPress={onStop} />
      </View>
    </View>
  );
}

const MINI_STARS = [
  [14, 8],
  [34, 16],
  [58, 6],
  [76, 14],
  [88, 24],
  [22, 26],
].map(([left, top]) => ({ left: `${left}%` as const, top: `${top}%` as const }));

const styles = StyleSheet.create({
  tiles: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  tile: {
    flex: 1,
    minWidth: 0,
    alignItems: 'center',
    gap: spacing.xs,
  },
  ring: {
    alignSelf: 'stretch',
    padding: 3,
    borderRadius: radii.row,
    borderWidth: 2,
  },
  screen: {
    aspectRatio: 0.72,
    borderRadius: radii.row - 5,
    borderWidth: StyleSheet.hairlineWidth,
    overflow: 'hidden',
  },
  star: {
    position: 'absolute',
    width: 1.5,
    height: 1.5,
    borderRadius: 1,
    backgroundColor: '#F4F2FF',
    opacity: 0.8,
  },
  page: {
    position: 'absolute',
    left: '14%',
    right: '14%',
    top: '30%',
    height: '38%',
    borderRadius: 7,
    borderWidth: StyleSheet.hairlineWidth,
    overflow: 'hidden',
    alignItems: 'center',
  },
  strip: {
    alignSelf: 'stretch',
    height: 7,
  },
  count: {
    fontFamily: fonts.numbers,
    fontSize: 20,
    lineHeight: 24,
    marginTop: 2,
  },
  button: {
    position: 'absolute',
    left: '24%',
    right: '24%',
    bottom: '10%',
    height: 7,
    borderRadius: 4,
  },
  badge: {
    position: 'absolute',
    top: 5,
    right: 5,
    paddingHorizontal: 4,
    borderRadius: 4,
  },
  badgeText: {
    fontFamily: fonts.sansSemibold,
    fontSize: 8,
    lineHeight: 12,
    letterSpacing: 0.6,
  },
  chosen: {
    fontFamily: fonts.sansSemibold,
  },
  trial: {
    marginTop: spacing.xs,
    padding: spacing.lg,
    borderRadius: radii.row,
    gap: spacing.md,
  },
  trialText: {
    gap: spacing.xs,
  },
  trialActions: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  flex: {
    flex: 1,
  },
});
