import { useRouter } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/app-text';
import { PressableScale } from '@/components/pressable-scale';
import { PageRings, PageStrip, pageSurface, PAGE_RING_OVERHANG } from '@/features/common/item-card';
import { describeIdea, ideaKindLabel, ideaRoute, QUICK_STARTS, type Idea } from '@/features/ideas/ideas';
import { radii, spacing, useTheme } from '@/theme';

const COLUMNS = 3;
const GAP = spacing.sm + 2;

/**
 * Six ready-made days as little pages, on the first Home. Each opens its
 * form filled in, as on the Ideas screen. `width` is the list's. The tour
 * passes its own `ideas` and `onPick`, and has no link to every idea.
 */
export function QuickStarts({
  width,
  ideas = QUICK_STARTS,
  onPick,
}: {
  width: number;
  ideas?: readonly Idea[];
  onPick?: (idea: Idea) => void;
}) {
  const router = useRouter();
  const pageWidth = Math.floor((width - GAP * (COLUMNS - 1)) / COLUMNS);
  return (
    <View style={styles.block}>
      <View style={styles.header}>
        <AppText variant="bodyStrong" accessibilityRole="header">
          Or start from one of these
        </AppText>
        {onPick ? null : (
          <Pressable accessibilityRole="link" hitSlop={10} onPress={() => router.push('/ideas')}>
            <AppText variant="label" tone="accent">
              See all ideas
            </AppText>
          </Pressable>
        )}
      </View>
      <View style={styles.grid}>
        {ideas.map((idea) => (
          <QuickStartPage key={idea.id} idea={idea} width={pageWidth} onPress={() => (onPick ? onPick(idea) : router.push(ideaRoute(idea)))} />
        ))}
      </View>
    </View>
  );
}

function QuickStartPage({ idea, width, onPress }: { idea: Idea; width: number; onPress: () => void }) {
  const { colors, palette } = useTheme();
  return (
    <View style={[styles.wrap, { width }]}>
      <PressableScale
        accessibilityRole="button"
        accessibilityLabel={`${idea.title}. ${describeIdea(idea)}`}
        accessibilityHint="Opens the form, filled in"
        android_ripple={{ color: colors.ripple }}
        onPress={onPress}
        style={[styles.page, pageSurface(colors)]}
      >
        <PageStrip colours={palette[idea.colour]} icon={idea.icon} />
        <View style={styles.body}>
          <AppText variant="label" numberOfLines={2} style={styles.centred}>
            {idea.title}
          </AppText>
          <AppText variant="caption" tone="secondary" numberOfLines={1}>
            {ideaKindLabel(idea)}
          </AppText>
        </View>
      </PressableScale>
      <PageRings />
    </View>
  );
}

const styles = StyleSheet.create({
  block: {
    gap: spacing.md,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.md,
    paddingHorizontal: spacing.xs,
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: GAP,
    rowGap: spacing.md,
  },
  wrap: {
    paddingTop: PAGE_RING_OVERHANG,
  },
  page: {
    flexGrow: 1,
    borderRadius: radii.page - 2,
    borderWidth: StyleSheet.hairlineWidth,
    overflow: 'hidden',
  },
  body: {
    flexGrow: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 2,
    minHeight: 64,
    paddingHorizontal: spacing.xs,
    paddingVertical: spacing.sm,
  },
  centred: {
    textAlign: 'center',
  },
});
