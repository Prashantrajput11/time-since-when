import { useRouter } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useEffect, useState } from 'react';
import { Alert, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/app-text';
import { Button } from '@/components/button';
import { Card } from '@/components/card';
import { Icon } from '@/components/icon';
import type { Category } from '@/domain/models';
import { FormErrorNote, FormScaffold, FormSection, formStyles, TitleInput, useDiscardGuard } from '@/features/common/form-parts';
import { ColourPicker, IconPicker } from '@/features/common/look-pickers';
import { formatCount } from '@/lib/format-date';
import { createCategory, deleteCategory, updateCategory } from '@/services/database';
import { radii, spacing, useTheme } from '@/theme';

import {
  CATEGORY_NAME_MAX_LENGTH,
  draftFromCategory,
  draftToCategoryInput,
  emptyCategoryDraft,
  validateCategoryDraft,
  type CategoryDraft,
} from './category-draft';

interface CategoryFormProps {
  /** The category being edited; absent when creating. */
  original?: Category;
  categories: readonly Category[];
  /** How many countdowns, since days and activities are in it, for the delete warning. */
  itemCount?: number;
}

export function CategoryForm({ original, categories, itemCount = 0 }: CategoryFormProps) {
  const db = useSQLiteContext();
  const router = useRouter();
  const [initial] = useState<CategoryDraft>(() => (original ? draftFromCategory(original) : emptyCategoryDraft()));
  const [draft, setDraft] = useState(initial);
  const [attempted, setAttempted] = useState(false);
  const [saving, setSaving] = useState(false);
  const [done, setDone] = useState(false);

  const errors = validateCategoryDraft(draft, categories, original?.id ?? null);
  const shown = attempted ? errors : {};
  const invalid = Object.keys(errors).length > 0;
  const dirty = JSON.stringify(draft) !== JSON.stringify(initial);
  const update = (changes: Partial<CategoryDraft>) => setDraft((current) => ({ ...current, ...changes }));

  useDiscardGuard(dirty && !done);

  // Leave only after `done` has rendered, so the guard above lets us go.
  useEffect(() => {
    if (done) router.back();
  }, [done, router]);

  const save = async () => {
    setAttempted(true);
    if (invalid || saving) return;
    setSaving(true);
    try {
      if (original) await updateCategory(db, original.id, draftToCategoryInput(draft));
      else await createCategory(db, draftToCategoryInput(draft));
      setDone(true);
    } catch (error) {
      setSaving(false);
      Alert.alert('Couldn’t save', error instanceof Error ? error.message : 'Please try again.');
    }
  };

  const confirmDelete = () => {
    if (!original) return;
    const items =
      itemCount === 0
        ? 'Nothing is in it.'
        : `${itemCount === 1 ? 'The 1 item' : `The ${formatCount(itemCount)} items`} in it will be kept, without a category.`;
    Alert.alert(`Delete “${original.name}”?`, items, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: () => {
          // Leave straight away: once it's gone, this screen has nothing to show.
          setDone(true);
          deleteCategory(db, original.id).catch((error: unknown) =>
            Alert.alert('Couldn’t delete', error instanceof Error ? error.message : 'Please try again.'),
          );
        },
      },
    ]);
  };

  return (
    <FormScaffold
      title={original ? 'Edit category' : 'New category'}
      onClose={() => router.back()}
      footer={
        <>
          <FormErrorNote visible={attempted && invalid} />
          <Button label={original ? 'Save changes' : 'Save category'} onPress={save} busy={saving} />
        </>
      }
    >
      <Card style={formStyles.nameCard}>
        <AppText variant="kicker" tone="secondary">
          A group for your days
        </AppText>
        <TitleInput
          value={draft.name}
          onChange={(name) => update({ name })}
          placeholder="e.g. Garden"
          autoFocus={!original}
          maxLength={CATEGORY_NAME_MAX_LENGTH}
          error={shown.name}
        />
        <Preview draft={draft} />
      </Card>

      <FormSection title="Icon">
        <IconPicker value={draft.icon} colour={draft.colour} onChange={(icon) => update({ icon })} />
      </FormSection>

      <FormSection title="Colour">
        <ColourPicker value={draft.colour} onChange={(colour) => update({ colour })} />
      </FormSection>

      {original ? (
        <View style={styles.delete}>
          <Button label="Delete category" icon="delete" variant="secondary" onPress={confirmDelete} />
          <AppText variant="caption" tone="secondary" style={styles.centered}>
            Items in it stay; they just lose the category.
          </AppText>
        </View>
      ) : null}
    </FormScaffold>
  );
}

/** How the category's chip will look. */
function Preview({ draft }: { draft: CategoryDraft }) {
  const { palette } = useTheme();
  const swatch = palette[draft.colour];
  const name = draft.name.trim() || 'Category';
  return (
    <View style={styles.previewRow} accessible accessibilityLabel={`Preview: ${name}`}>
      <AppText variant="caption" tone="secondary">
        Looks like
      </AppText>
      <View style={[styles.preview, { backgroundColor: swatch.tint }]}>
        <Icon name={draft.icon} color={swatch.ink} size={18} />
        <AppText variant="label" style={{ color: swatch.ink }} numberOfLines={1}>
          {name}
        </AppText>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  previewRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  preview: {
    flexShrink: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    minHeight: 36,
    paddingHorizontal: spacing.md,
    borderRadius: radii.chip,
  },
  delete: {
    gap: spacing.sm,
  },
  centered: {
    textAlign: 'center',
  },
});
