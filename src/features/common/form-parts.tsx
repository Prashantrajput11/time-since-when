import { usePreventRemove, useRouter } from 'expo-router';
import { useEffect, useEffectEvent, useRef, useState, type ReactNode } from 'react';
import { Alert, KeyboardAvoidingView, Pressable, ScrollView, StyleSheet, TextInput, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppText } from '@/components/app-text';
import { Backdrop } from '@/components/backdrop';
import { BottomSheet } from '@/components/bottom-sheet';
import { Card } from '@/components/card';
import { ChipGroup } from '@/components/chip-group';
import { Icon } from '@/components/icon';
import { PillButton } from '@/components/pill-button';
import { SectionHeader } from '@/components/section-header';
import { Stepper } from '@/components/stepper';
import { TopBar } from '@/components/top-bar';
import { MAX_INTERVAL, type Frequency } from '@/domain/calculations';
import type { Category } from '@/domain/models';
import { fonts, radii, screenPadding, spacing, useTheme } from '@/theme';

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
    <Backdrop style={styles.screen}>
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
    </Backdrop>
  );
}

/** Shown while a form's data loads. */
export function FormPlaceholder({ onClose }: { onClose: () => void }) {
  return (
    <Backdrop style={styles.screen}>
      <TopBar leading={{ icon: 'close', label: 'Close', onPress: onClose }} />
    </Backdrop>
  );
}

/**
 * Asks before leaving a form with unsaved changes. Discard must leave through `repeat`, which
 * switches the guard off first: dispatching the blocked action again is blocked again, and the
 * alert comes straight back.
 */
export function useDiscardGuard(active: boolean) {
  usePreventRemove(active, ({ repeat }) => {
    Alert.alert('Discard changes?', 'What you’ve entered here won’t be saved.', [
      { text: 'Keep editing', style: 'cancel' },
      { text: 'Discard', style: 'destructive', onPress: repeat },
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

/** A hairline between rows. `inset`: starts that far in, e.g. under the text past a row's icon. */
export function FormDivider({ inset = 0 }: { inset?: number }) {
  const { colors } = useTheme();
  return <View style={[styles.divider, { backgroundColor: colors.border, marginLeft: inset }]} />;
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

/** The big name field at the top of a form, in the titles font. */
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

interface CategoryFieldProps {
  categories: readonly Category[];
  value: string | null;
  onChange: (categoryId: string | null) => void;
}

/**
 * 'Category · Travel ›': one row that opens the category chips in a sheet,
 * with a way to make a new one, which is then picked.
 */
export function CategoryField({ categories, value, onChange }: CategoryFieldProps) {
  const router = useRouter();
  const { colors } = useTheme();
  const [open, setOpen] = useState(false);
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

  const current = categories.find((category) => category.id === value);
  return (
    <>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Category, ${current?.name ?? 'none'}`}
        accessibilityHint="Opens the list of categories"
        android_ripple={{ color: colors.ripple }}
        onPress={() => setOpen(true)}
        style={styles.fieldRow}
      >
        <Icon name={current?.icon ?? 'sell'} color={colors.textSecondary} size={22} />
        <AppText variant="title" style={styles.flex}>
          Category
        </AppText>
        <AppText tone="secondary" numberOfLines={1} style={styles.fieldValue}>
          {current?.name ?? 'None'}
        </AppText>
        <Icon name="chevron_right" color={colors.textTertiary} size={22} />
      </Pressable>
      <BottomSheet visible={open} onClose={() => setOpen(false)} contentStyle={styles.sheet}>
        <AppText variant="heading" accessibilityRole="header">
          Category
        </AppText>
        <ChipGroup
          accessibilityLabel="Category"
          options={[
            { value: NO_CATEGORY, label: 'None' },
            ...categories.map((category) => ({ value: category.id, label: category.name, icon: category.icon })),
          ]}
          value={value ?? NO_CATEGORY}
          onChange={(id) => {
            onChange(id === NO_CATEGORY ? null : id);
            setOpen(false);
          }}
        />
        <PillButton
          icon="add"
          label="New category"
          onPress={() => {
            known.current = new Set(categories.map((category) => category.id));
            setOpen(false);
            router.push('/category/new');
          }}
        />
      </BottomSheet>
    </>
  );
}

/** How wide the form's preview page is: a page on Home's two-column grid. */
export function usePreviewWidth() {
  const { width } = useWindowDimensions();
  return Math.floor((width - 2 * screenPadding - spacing.md) / 2);
}

/**
 * The top of a create or edit form: the page as it will look on Home, updating
 * as the fields change, and the way to change its icon, colour and photo.
 */
export function FormPreview({ children, lookLabel, onChangeLook }: { children: ReactNode; lookLabel: string; onChangeLook: () => void }) {
  return (
    <View style={styles.preview}>
      <View style={styles.previewPage}>{children}</View>
      <View style={styles.previewSide}>
        <AppText variant="caption" tone="secondary">
          On Home, it will look like this.
        </AppText>
        <PillButton icon="palette" label={lookLabel} onPress={onChangeLook} />
      </View>
    </View>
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
  fieldRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    minHeight: 48,
    marginHorizontal: -spacing.lg,
    paddingHorizontal: spacing.lg,
    borderRadius: radii.row,
    overflow: 'hidden',
  },
  fieldValue: {
    flexShrink: 1,
    maxWidth: '45%',
  },
  flex: {
    flex: 1,
  },
  sheet: {
    paddingHorizontal: screenPadding,
    gap: spacing.lg,
  },
  preview: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.lg,
  },
  previewPage: {
    flexShrink: 0,
  },
  previewSide: {
    flex: 1,
    gap: spacing.md,
    alignItems: 'flex-start',
  },
  divider: {
    height: StyleSheet.hairlineWidth,
  },
  titleInput: {
    fontFamily: fonts.titles,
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
