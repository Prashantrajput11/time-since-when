import { Pressable, StyleSheet, View } from 'react-native';

import type { IconName } from '@/domain/models';
import { radii, spacing, useTheme } from '@/theme';

import { AppText } from './app-text';
import { BottomSheet } from './bottom-sheet';
import { Icon } from './icon';

export interface SheetOption {
  label: string;
  /** A second line, e.g. what the choice means. */
  description?: string;
  icon: IconName;
  onPress: () => void;
  destructive?: boolean;
}

interface ActionSheetProps {
  visible: boolean;
  title?: string;
  options: readonly SheetOption[];
  onClose: () => void;
}

/** A list of choices that slides up from the bottom. Tapping outside or Back closes it. */
export function ActionSheet({ visible, title, options, onClose }: ActionSheetProps) {
  const { colors } = useTheme();
  return (
    <BottomSheet visible={visible} onClose={onClose} contentStyle={styles.sheet}>
      {title ? (
        <AppText variant="kicker" tone="secondary" style={styles.title} accessibilityRole="header">
          {title}
        </AppText>
      ) : null}
      {options.map((option) => {
        const tint = option.destructive ? colors.danger : colors.text;
        return (
          <Pressable
            key={option.label}
            accessibilityRole="button"
            accessibilityHint={option.description}
            android_ripple={{ color: colors.ripple }}
            onPress={() => {
              onClose();
              option.onPress();
            }}
            style={styles.option}
          >
            <View style={[styles.optionIcon, { backgroundColor: colors.surfaceMuted }]}>
              <Icon name={option.icon} color={tint} size={22} />
            </View>
            <View style={styles.optionText}>
              <AppText variant="title" tone={option.destructive ? 'danger' : 'default'}>
                {option.label}
              </AppText>
              {option.description ? (
                <AppText variant="caption" tone="secondary">
                  {option.description}
                </AppText>
              ) : null}
            </View>
          </Pressable>
        );
      })}
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  sheet: {
    paddingHorizontal: spacing.sm,
  },
  title: {
    paddingHorizontal: spacing.lg,
    paddingBottom: spacing.sm,
  },
  option: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.lg,
    minHeight: 64,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    borderRadius: radii.row,
    overflow: 'hidden',
  },
  optionIcon: {
    width: 44,
    height: 44,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  optionText: {
    flex: 1,
    gap: 2,
  },
});
