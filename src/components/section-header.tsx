import { StyleSheet, View } from 'react-native';

import { spacing } from '@/theme';

import { AppText } from './app-text';

/** 'Coming up ········ 4' above a group of cards: sentence case, not small capitals. */
export function SectionHeader({ title, count }: { title: string; count?: number }) {
  return (
    <View style={styles.row} accessibilityRole="header">
      <AppText variant="bodyStrong">{title}</AppText>
      {count !== undefined ? (
        <AppText variant="label" tone="secondary">
          {count}
        </AppText>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: spacing.xs,
  },
});
