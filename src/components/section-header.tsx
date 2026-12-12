import { StyleSheet, View } from 'react-native';

import { spacing } from '@/theme';

import { AppText } from './app-text';

/** 'UPCOMING ········ 4' above a group of cards. */
export function SectionHeader({ title, count }: { title: string; count?: number }) {
  return (
    <View style={styles.row} accessibilityRole="header">
      <AppText variant="kicker" tone="secondary">
        {title}
      </AppText>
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
