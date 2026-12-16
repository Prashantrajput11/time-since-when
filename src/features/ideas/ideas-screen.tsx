import { useRouter } from 'expo-router';
import { ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppText } from '@/components/app-text';
import { Icon } from '@/components/icon';
import { SectionHeader } from '@/components/section-header';
import { TopBar } from '@/components/top-bar';
import { ItemRow } from '@/features/common/item-row';
import { screenPadding, spacing, useTheme } from '@/theme';

import { describeIdea, IDEA_GROUPS, type Idea } from './ideas';

/** Ready-made items, grouped. Picking one opens its form, filled in. */
export function IdeasScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { colors } = useTheme();
  const open = (idea: Idea) =>
    idea.kind === 'activity'
      ? router.push({ pathname: '/activity/new', params: { idea: idea.id } })
      : router.push({ pathname: '/event/new', params: { type: idea.kind, idea: idea.id } });

  return (
    <View style={[styles.screen, { backgroundColor: colors.background }]}>
      <TopBar leading={{ icon: 'arrow_back', label: 'Back', onPress: () => router.back() }} title="Ideas" />
      <ScrollView contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + spacing.xxl }]}>
        <AppText tone="secondary" style={styles.note}>
          Pick one, set your date and save. Change how often, and when it reminds you, as you like. For health and pets, go
          by your doctor or vet.
        </AppText>
        {IDEA_GROUPS.map((group) => (
          <View key={group.title} style={styles.group}>
            <SectionHeader title={group.title} />
            {group.ideas.map((idea) => {
              const caption = describeIdea(idea);
              return (
                <ItemRow
                  key={idea.id}
                  look={idea}
                  title={idea.title}
                  caption={caption}
                  accessibilityLabel={`${idea.title}. ${caption}`}
                  trailing={<Icon name="add" color={colors.textSecondary} size={22} />}
                  onPress={() => open(idea)}
                />
              );
            })}
          </View>
        ))}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
  },
  content: {
    paddingHorizontal: screenPadding,
    paddingTop: spacing.sm,
    gap: spacing.xl,
  },
  note: {
    paddingHorizontal: spacing.xs,
  },
  group: {
    gap: spacing.md,
  },
});
