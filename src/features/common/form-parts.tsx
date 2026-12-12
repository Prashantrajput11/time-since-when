import { useNavigation, usePreventRemove, useRouter } from 'expo-router';
import { useEffect, useEffectEvent, useRef, type ReactNode } from 'react';
import { Alert, KeyboardAvoidingView, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppText } from '@/components/app-text';
import { Card } from '@/components/card';
import { ChipGroup } from '@/components/chip-group';
import { PillButton } from '@/components/pill-button';
import { SectionHeader } from '@/components/section-header';
import { Stepper } from '@/components/stepper';
import { TopBar } from '@/components/top-bar';
import { MAX_INTERVAL, type Frequency } from '@/domain/calculations';
import type { Category } from '@/domain/models';
import { fonts, screenPadding, spacing, useTheme } from '@/theme';

import { TITLE_MAX_LENGTH } from './look';

const FREQUENCY_OPTIONS = [
  { value: 'daily', label: 'Daily' },
  { value: 'weekly', label: 'Weekly' },
  { value: 'monthly', label: 'Monthly' },
  { value: 'yearly', label: 'Yearly' },
] as const satisfies readonly { value: Frequency; label: string }[];

const UNIT_WORDS: Record<Frequency, [one: string, many: string]> = {
  daily: ['day', 'days'],
  weekly: ['week', 'weeks'],
  monthly: ['month', 'months'],
  yearly: ['year', 'years'],
};

const NO_CATEGORY = 'none';

interface FormScaffoldProps {
  title: string;
  onClose: () => void;
  /** Pinned under the scrolling fields, e.g. the Save button. */
  footer: ReactNode;
  children: ReactNode;
}

/** A create/edit screen: top bar, one scrolling column of sections, and a footer kept above the keyboard. */
export function FormScaffold({ title, onClose, footer, children }: FormScaffoldProps) {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  return (
    <View style={[styles.screen, { backgroundColor: colors.background }]}>
      <TopBar leading={{ icon: 'close', label: 'Close', onPress: onClose }} title={title} />
      <KeyboardAvoidingView behavior="padding" style={styles.screen}>
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          {children}
        </ScrollView>
        <View
          style={[
            styles.footer,
            { backgroundColor: colors.background, borderTopColor: colors.border, paddingBottom: insets.bottom + spacing.md },
          ]}
        >
          {footer}
        </View>
      </KeyboardAvoidingView>
    </View>
  );
}

/** Shown while a form's data loads. */
export function FormPlaceholder({ onClose }: { onClose: () => void }) {
  const { colors } = useTheme();
  return (
    <View style={[styles.screen, { backgroundColor: colors.background }]}>
      <TopBar leading={{ icon: 'close', label: 'Close', onPress: onClose }} />
    </View>
  );
}

/** Asks before leaving a form with unsaved changes. */
export function useDiscardGuard(active: boolean) {
  const navigation = useNavigation();
  usePreventRemove(active, ({ data }) => {
    Alert.alert('Discard changes?', 'What you’ve entered here won’t be saved.', [
      { text: 'Keep editing', style: 'cancel' },
      { text: 'Discard', style: 'destructive', onPress: () => navigation.dispatch(data.action) },
    ]);
  });
}

export function FormSection({ title, note, children }: { title: string; note?: string; children: ReactNode }) {
  return (
    <View style={styles.section}>
      <SectionHeader title={note ? `${title} · ${note}` : title} />
      <Card>{children}</Card>
    </View>
  );
}

export function FormDivider() {
  const { colors } = useTheme();
  return <View style={[styles.divider, { backgroundColor: colors.border }]} />;
}

export function FieldError({ message }: { message?: string }) {
  if (!message) return null;
  return (
    <AppText variant="caption" tone="danger" accessibilityLiveRegion="polite">
      {message}
    </AppText>
  );
}

interface TitleInputProps {
  value: string;
  onChange: (value: string) => void;
  placeholder: string;
  autoFocus?: boolean;
  error?: string;
  maxLength?: number;
}

/** The big serif name field at the top of a form. */
export function TitleInput({ value, onChange, placeholder, autoFocus, error, maxLength = TITLE_MAX_LENGTH }: TitleInputProps) {
  const { colors } = useTheme();
  return (
    <>
      <TextInput
        value={value}
        onChangeText={onChange}
        placeholder={placeholder}
        placeholderTextColor={colors.textSecondary}
        maxLength={maxLength}
        autoFocus={autoFocus}
        autoCapitalize="sentences"
        returnKeyType="done"
        accessibilityLabel="Name"
        style={[styles.titleInput, { color: colors.text, borderBottomColor: error ? colors.danger : colors.border }]}
      />
      <FieldError message={error} />
    </>
  );
}

interface CategoryPickerProps {
  categories: readonly Category[];
  value: string | null;
  onChange: (categoryId: string | null) => void;
}

/** The category chips, and a way to make a new one, which is then picked. */
export function CategoryPicker({ categories, value, onChange }: CategoryPickerProps) {
  const router = useRouter();
  // The categories there were when "New category" was tapped; one that appears after is the new one.
  const known = useRef<ReadonlySet<string> | null>(null);
  const select = useEffectEvent((id: string) => onChange(id));

  useEffect(() => {
    const before = known.current;
    if (!before) return;
    const added = categories.find((category) => !before.has(category.id));
    if (added) {
      known.current = null;
      select(added.id);
    }
  }, [categories]);

  return (
    <>
      <ChipGroup
        accessibilityLabel="Category"
        options={[
          { value: NO_CATEGORY, label: 'None' },
          ...categories.map((category) => ({ value: category.id, label: category.name, icon: category.icon })),
        ]}
        value={value ?? NO_CATEGORY}
        onChange={(id) => onChange(id === NO_CATEGORY ? null : id)}
      />
      <PillButton
        icon="add"
        label="New category"
        onPress={() => {
          known.current = new Set(categories.map((category) => category.id));
          router.push('/category/new');
        }}
      />
    </>
  );
}

interface IntervalFieldProps {
  frequency: Frequency;
  interval: number;
  onChange: (changes: { frequency?: Frequency; interval?: number }) => void;
  error?: string;
}

/** Daily/Weekly/Monthly/Yearly, then "Every [n] weeks". */
export function IntervalField({ frequency, interval, onChange, error }: IntervalFieldProps) {
  const [one, many] = UNIT_WORDS[frequency];
  return (
    <>
      <ChipGroup
        accessibilityLabel="How often"
        options={FREQUENCY_OPTIONS}
        value={frequency}
        onChange={(value) => onChange({ frequency: value })}
      />
      <View style={styles.inline}>
        <AppText variant="title">Every</AppText>
        <Stepper value={interval} min={1} max={MAX_INTERVAL} unit={many} onChange={(value) => onChange({ interval: value })} />
        <AppText variant="title">{interval === 1 ? one : many}</AppText>
      </View>
      <FieldError message={error} />
    </>
  );
}

/** The footer's note above the Save button after a failed attempt. */
export function FormErrorNote({ visible }: { visible: boolean }) {
  if (!visible) return null;
  return (
    <AppText variant="caption" tone="danger" style={styles.centered} accessibilityLiveRegion="polite">
      Check the highlighted fields.
    </AppText>
  );
}

export const formStyles = StyleSheet.create({
  nameCard: {
    gap: spacing.lg,
  },
  group: {
    gap: spacing.lg,
    paddingTop: spacing.xs,
  },
  inline: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  flex: {
    flex: 1,
  },
});

const styles = StyleSheet.create({
  screen: {
    flex: 1,
  },
  content: {
    paddingHorizontal: screenPadding,
    paddingTop: spacing.sm,
    paddingBottom: spacing.xxl,
    gap: spacing.xl,
  },
  footer: {
    paddingHorizontal: screenPadding,
    paddingTop: spacing.md,
    borderTopWidth: StyleSheet.hairlineWidth,
    gap: spacing.sm,
  },
  section: {
    gap: spacing.md,
  },
  divider: {
    height: StyleSheet.hairlineWidth,
  },
  titleInput: {
    fontFamily: fonts.display,
    fontSize: 28,
    lineHeight: 36,
    paddingVertical: spacing.sm,
    paddingHorizontal: 0,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  inline: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  centered: {
    textAlign: 'center',
  },
});
