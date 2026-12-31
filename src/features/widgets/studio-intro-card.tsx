import { useRouter } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { StyleSheet, View } from 'react-native';

import { AppText } from '@/components/app-text';
import { Card } from '@/components/card';
import { Icon } from '@/components/icon';
import { IconButton } from '@/components/icon-button';
import { PillButton } from '@/components/pill-button';
import { dismissStudioIntro, useStudioIntroDismissed } from '@/services/database';
import { widgetsSupported } from '@/services/widgets';
import { spacing, useTheme } from '@/theme';

/**
 * On Home, for installations that had the app before 2.0: Widget Studio is new.
 * Shown until it's opened or put away, then never again. Never a paywall.
 */
export function StudioIntroCard() {
  const router = useRouter();
  const db = useSQLiteContext();
  const { accent, colors } = useTheme();
  const dismissed = useStudioIntroDismissed();
  if (!widgetsSupported || dismissed) return null;

  const dismiss = () => void dismissStudioIntro(db).catch(() => {});
  const open = () => {
    dismiss();
    router.push('/widgets');
  };

  return (
    <Card style={styles.card}>
      <View style={styles.top}>
        <View style={[styles.tile, { backgroundColor: accent.tint }]}>
          <Icon name="widgets" color={accent.strong} size={22} />
        </View>
        <View style={styles.words}>
          <AppText variant="bodyStrong">Meet Widget Studio</AppText>
          <AppText variant="caption" tone="secondary">
            New designs for your home screen widgets, shown with your own days. The widgets you have keep their look.
          </AppText>
        </View>
        <IconButton icon="close" label="Dismiss Widget Studio card" size={40} background={colors.surfaceMuted} onPress={dismiss} />
      </View>
      <View style={styles.actions}>
        <PillButton label="Open Widget Studio" icon="palette" onPress={open} />
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  card: {
    gap: spacing.md,
  },
  top: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.md,
  },
  tile: {
    width: 40,
    height: 40,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  words: {
    flex: 1,
    gap: 2,
  },
  actions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
});
