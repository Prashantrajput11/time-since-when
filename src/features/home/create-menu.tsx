import { useRouter } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { AppText } from '@/components/app-text';
import { BottomSheet } from '@/components/bottom-sheet';
import { Icon } from '@/components/icon';
import { PressableScale } from '@/components/pressable-scale';
import type { IconName } from '@/domain/models';
import { DEFAULT_LOOK, type ItemKind } from '@/features/common/look';
import { radii, screenPadding, spacing, useTheme } from '@/theme';

interface Tile {
  label: string;
  /** A short example of what it's for. */
  example: string;
  icon: IconName;
  /** Its strip colour and the tint behind it. */
  colours: { strip: string; onStrip: string; tint: string };
  onPress: () => void;
}

/**
 * The + button's choices: countdown, since day or activity, each in its own
 * colour, or a ready-made idea. Render `sheet` once per screen.
 */
export function useCreateMenu() {
  const router = useRouter();
  const { palette, accent } = useTheme();
  const [visible, setVisible] = useState(false);
  const create = (kind: ItemKind) =>
    kind === 'activity' ? router.push('/activity/new') : router.push({ pathname: '/event/new', params: { type: kind } });
  const look = (kind: ItemKind) => {
    const { icon, colour } = DEFAULT_LOOK[kind];
    return { icon, colours: palette[colour] };
  };

  const tiles: Tile[] = [
    { label: 'Countdown', example: 'A trip, the rent, a birthday', ...look('countdown'), onPress: () => create('countdown') },
    { label: 'Since', example: 'A new job, together, a move', ...look('since'), onPress: () => create('since') },
    { label: 'Activity', example: 'A haircut, watering the plants', ...look('activity'), onPress: () => create('activity') },
    {
      label: 'Start from an idea',
      example: 'Rent, birthdays, pet vaccination…',
      icon: 'lightbulb',
      colours: { strip: accent.strong, onStrip: accent.onStrong, tint: accent.tint },
      onPress: () => router.push('/ideas'),
    },
  ];

  const close = () => setVisible(false);
  const sheet = (
    <BottomSheet visible={visible} onClose={close} contentStyle={styles.sheet}>
      <AppText variant="heading" accessibilityRole="header" style={styles.title}>
        What are you counting?
      </AppText>
      <View style={styles.grid}>
        {tiles.map((tile) => (
          <CreateTile
            key={tile.label}
            tile={tile}
            onPress={() => {
              close();
              tile.onPress();
            }}
          />
        ))}
      </View>
    </BottomSheet>
  );

  return { open: () => setVisible(true), create, sheet };
}

function CreateTile({ tile, onPress }: { tile: Tile; onPress: () => void }) {
  const { colors } = useTheme();
  return (
    <PressableScale
      accessibilityRole="button"
      accessibilityLabel={tile.label}
      accessibilityHint={tile.example}
      android_ripple={{ color: colors.ripple }}
      onPress={onPress}
      style={[styles.tile, { backgroundColor: tile.colours.tint }]}
    >
      <View style={[styles.icon, { backgroundColor: tile.colours.strip }]}>
        <Icon name={tile.icon} color={tile.colours.onStrip} size={22} />
      </View>
      <View style={styles.words}>
        <AppText variant="bodyStrong" numberOfLines={2}>
          {tile.label}
        </AppText>
        <AppText variant="caption" tone="secondary" numberOfLines={2}>
          {tile.example}
        </AppText>
      </View>
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  sheet: {
    paddingHorizontal: screenPadding,
  },
  title: {
    paddingHorizontal: spacing.xs,
    paddingBottom: spacing.lg,
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.md,
  },
  tile: {
    flexBasis: '45%',
    flexGrow: 1,
    minHeight: 132,
    padding: spacing.lg,
    gap: spacing.md,
    borderRadius: radii.card,
    overflow: 'hidden',
  },
  icon: {
    width: 40,
    height: 40,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  words: {
    gap: 2,
  },
});
