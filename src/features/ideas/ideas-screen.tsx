import { useRouter } from 'expo-router';
import { ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppText } from '@/components/app-text';
import { Backdrop } from '@/components/backdrop';
import { Icon } from '@/components/icon';
import { SectionHeader } from '@/components/section-header';
import { TopBar } from '@/components/top-bar';
import { ItemRow } from '@/features/common/item-row';
import { screenPadding, spacing, useTheme } from '@/theme';

import { describeIdea, IDEA_GROUPS, ideaRoute, type Idea } from './ideas';

/** Ready-made items, grouped. Picking one opens its form, filled in. */
export function IdeasScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { colors } = useTheme();
  const open = (idea: Idea) => router.push(ideaRoute(idea));

  return (
    <Backdrop style={styles.screen}>
      <TopBar leading={{ icon: 'arrow_back', label: 'Back', onPress: () => router.back() }} title="Ideas" />
      <ScrollView contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + spacing.xxl }]}>
        <AppText tone="secondary" style={styles.note}>
          Pick one, set your date and save. Change how often, and when it reminds you, as you like. For pets, go by your
          vet.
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
                  // It opens a form; nothing is added until that's saved.
                  trailing={<Icon name="chevron_right" color={colors.textSecondary} size={22} />}
                  onPress={() => open(idea)}
                />
              );
            })}
          </View>
        ))}
      </ScrollView>
    </Backdrop>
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
