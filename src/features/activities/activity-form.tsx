import { useRouter } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useEffect, useState } from 'react';
import { Alert, View } from 'react-native';

import { AppText } from '@/components/app-text';
import { Button } from '@/components/button';
import { Card } from '@/components/card';
import { DateField } from '@/components/date-field';
import { PillButton } from '@/components/pill-button';
import { ToggleRow } from '@/components/toggle-row';
import { daysBetween, occurrenceAt, type CivilDate } from '@/domain/calculations';
import type { Activity, Category } from '@/domain/models';
import {
  CategoryField,
  FormDivider,
  FormErrorNote,
  FormPreview,
  FormScaffold,
  FormSection,
  formStyles,
  IntervalField,
  TitleInput,
  useDiscardGuard,
  usePreviewWidth,
} from '@/features/common/form-parts';
import { defaultLook } from '@/features/common/look';
import { LookSheet } from '@/features/common/look-pickers';
import { activityDraftFromIdea, type ActivityIdea } from '@/features/ideas/ideas';
import { useLimitAlert } from '@/features/pro/limit-alert';
import { usePro } from '@/features/pro/pro-provider';
import { ReminderField } from '@/features/reminders/reminder-field';
import { useToday } from '@/hooks/use-today';
import { formatFullDate, formatRelative } from '@/lib/format-date';
import { capitalise } from '@/lib/text';
import { createActivity, updateActivity, usePreference } from '@/services/database';
import { requestNotificationPermission } from '@/services/notifications';

import { ActivityCard } from './activity-card';
import {
  draftFirstLog,
  draftFromActivity,
  draftReminderSource,
  draftToActivityInput,
  emptyActivityDraft,
  previewActivity,
  validateActivityDraft,
  type ActivityDraft,
} from './activity-draft';
import { describeActivity } from './activity-view';

interface ActivityFormProps {
  /** The activity being edited; absent when creating. */
  original?: Activity;
  /** When creating: the ready-made idea to start from. */
  idea?: ActivityIdea;
  categories: readonly Category[];
  /** When editing: the latest log, which reminders count from. */
  lastDone?: CivilDate | null;
  /**
   * When creating inside the first-run tour: told the new id once it's saved, then
   * the form closes back to the tour instead of opening the new item.
   */
  onCreated?: (id: string) => Promise<void>;
}

export function ActivityForm({ original, idea, categories, lastDone = null, onCreated }: ActivityFormProps) {
  const db = useSQLiteContext();
  const { activeLimit } = usePro();
  const limitAlert = useLimitAlert();
  const router = useRouter();
  const today = useToday();

  const [reminderTime] = usePreference('reminderTime');

  const [initial] = useState<ActivityDraft>(() => {
    if (original) return draftFromActivity(original, categories);
    return idea ? activityDraftFromIdea(idea, today, reminderTime) : emptyActivityDraft(today);
  });
  const [draft, setDraft] = useState(initial);
  const [lookTouched, setLookTouched] = useState(Boolean(original ?? idea));
  const [attempted, setAttempted] = useState(false);
  const [saving, setSaving] = useState(false);
  const [savedId, setSavedId] = useState<string | null>(null);
  const [lookOpen, setLookOpen] = useState(false);
  const [previewBasis] = useState(() => ({ id: original?.id ?? 'preview', createdAt: original?.createdAt ?? new Date().toISOString() }));
  const previewWidth = usePreviewWidth();

  const errors = validateActivityDraft(draft, today);
  const shown = attempted ? errors : {};
  const invalid = Object.keys(errors).length > 0;
  const dirty = JSON.stringify(draft) !== JSON.stringify(initial);
  const update = (changes: Partial<ActivityDraft>) => setDraft((current) => ({ ...current, ...changes }));

  useDiscardGuard(dirty && savedId === null);

  // Leave only after the saved state has rendered, so the guard above lets us go.
  const backToTour = onCreated !== undefined;
  useEffect(() => {
    if (savedId === null) return;
    if (original || backToTour) router.back();
    else {
      // Back from the new item should go Home, not to the list of ideas.
      if (idea) router.dismissAll();
      router[idea ? 'push' : 'replace']({ pathname: '/activity/[id]', params: { id: savedId } });
    }
  }, [savedId, original, idea, backToTour, router]);

  const save = async () => {
    setAttempted(true);
    if (invalid || saving) return;
    setSaving(true);
    try {
      if (original) {
        await updateActivity(db, original.id, draftToActivityInput(draft));
        setSavedId(original.id);
      } else {
        const input = draftToActivityInput(draft);
        const id = await createActivity(db, input, draftFirstLog(draft), new Date(), activeLimit);
        // An idea's reminders are already on, so the switch that normally asks was never touched.
        if (idea && input.reminders) await requestNotificationPermission().catch(() => {});
        // Saved already: the tour noting it may fail without losing the day (it finds the day by itself).
        await onCreated?.(id).catch(() => {});
        setSavedId(id);
      }
    } catch (error) {
      setSaving(false);
      if (!limitAlert(error)) Alert.alert('Couldn’t save', error instanceof Error ? error.message : 'Please try again.');
    }
  };

  const nextDue =
    !original && draft.lastDone && draft.hasTarget && !shown.interval
      ? occurrenceAt(draft.lastDone, { frequency: draft.frequency, interval: draft.interval }, 1)
      : null;

  const last = original ? lastDone : draft.lastDone;
  const preview = describeActivity(
    previewActivity(draft, { ...previewBasis, title: 'Your activity' }),
    last ? { count: 1, first: last, last } : { count: 0, first: null, last: null },
    today,
  );

  return (
    <FormScaffold
      title={original ? 'Edit' : 'New activity'}
      onClose={() => router.back()}
      footer={
        <>
          <FormErrorNote visible={attempted && invalid} />
          <Button label={original ? 'Save changes' : 'Save activity'} onPress={save} busy={saving} />
        </>
      }
    >
      <FormPreview lookLabel="Icon and colour" onChangeLook={() => setLookOpen(true)}>
        <ActivityCard
          view={preview}
          category={categories.find((c) => c.id === draft.categoryId)}
          width={previewWidth}
          onPress={() => setLookOpen(true)}
        />
      </FormPreview>

      <Card style={formStyles.nameCard}>
        <AppText variant="kicker" tone="secondary">
          Something you do again and again
        </AppText>
        <TitleInput
          value={draft.title}
          onChange={(title) => update({ title })}
          placeholder="e.g. Haircut"
          autoFocus={!original && !idea}
          error={shown.title}
        />
      </Card>

      {original ? null : (
        <FormSection title="Last done">
          {draft.lastDone ? (
            <>
              <DateField
                label="Last done"
                value={draft.lastDone}
                onChange={(lastDone) => update({ lastDone })}
                helper={capitalise(formatRelative(-daysBetween(draft.lastDone, today)))}
                error={shown.lastDone}
              />
              <FormDivider />
              <View style={formStyles.inline}>
                <AppText tone="secondary" style={formStyles.flex}>
                  New to this?
                </AppText>
                <PillButton icon="event_busy" label="Not done yet" onPress={() => update({ lastDone: null })} />
              </View>
            </>
          ) : (
            <View style={formStyles.inline}>
              <View style={formStyles.flex}>
                <AppText variant="title">Not done yet</AppText>
                <AppText variant="caption" tone="secondary">
                  The count starts with your first log.
                </AppText>
              </View>
              <PillButton icon="event" label="Add a date" onPress={() => update({ lastDone: today })} />
            </View>
          )}
        </FormSection>
      )}

      <FormSection title="Target" note="Optional">
        <ToggleRow
          icon="flag"
          label="Set a target"
          description="How often you mean to do it, so you can see when it’s due"
          value={draft.hasTarget}
          onChange={(hasTarget) => update({ hasTarget })}
        />
        {draft.hasTarget ? (
          <View style={formStyles.group}>
            <IntervalField frequency={draft.frequency} interval={draft.interval} onChange={update} error={shown.interval} />
            {nextDue ? (
              <AppText variant="label" tone="accent">
                {`Next due ${formatFullDate(nextDue)}, ${formatRelative(daysBetween(today, nextDue))}`}
              </AppText>
            ) : null}
          </View>
        ) : null}
      </FormSection>

      <FormSection title="Reminders" note="Optional">
        <ReminderField
          value={draft.reminders}
          onChange={(reminders) => update({ reminders })}
          source={draftReminderSource(draft, original ? lastDone : draft.lastDone, original?.id)}
          error={shown.reminders}
        />
      </FormSection>

      <FormSection title="Organise" note="Optional">
        <CategoryField
          categories={categories}
          value={draft.categoryId}
          onChange={(categoryId) =>
            update({ categoryId, ...(lookTouched ? {} : defaultLook('activity', categories.find((c) => c.id === categoryId))) })
          }
        />
        <FormDivider />
        <ToggleRow
          icon="favorite"
          label="Favourite"
          description="Favourites come first on Home"
          value={draft.isFavourite}
          onChange={(isFavourite) => update({ isFavourite })}
        />
      </FormSection>

      <LookSheet
        visible={lookOpen}
        onClose={() => setLookOpen(false)}
        icon={draft.icon}
        colour={draft.colour}
        onIconChange={(icon) => {
          setLookTouched(true);
          update({ icon });
        }}
        onColourChange={(colour) => {
          setLookTouched(true);
          update({ colour });
        }}
      />
    </FormScaffold>
  );
}
