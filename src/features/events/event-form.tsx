import { useRouter } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useEffect, useState } from 'react';
import { Alert, View } from 'react-native';

import { AppText } from '@/components/app-text';
import { Button } from '@/components/button';
import { Card } from '@/components/card';
import { DateField, pickDate } from '@/components/date-field';
import { IconButton } from '@/components/icon-button';
import { PillButton } from '@/components/pill-button';
import { SegmentedControl } from '@/components/segmented-control';
import { ToggleRow } from '@/components/toggle-row';
import { addYears, daysBetween, nextOccurrence } from '@/domain/calculations';
import type { Category, DayEvent, EventType } from '@/domain/models';
import {
  CategoryField,
  FieldError,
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
import { eventDraftFromIdea, type EventIdea } from '@/features/ideas/ideas';
import { useLimitAlert } from '@/features/pro/limit-alert';
import { usePro } from '@/features/pro/pro-provider';
import { ReminderField } from '@/features/reminders/reminder-field';
import { useToday } from '@/hooks/use-today';
import { formatCount, formatFullDate, formatRelative } from '@/lib/format-date';
import { createEvent, updateEvent, usePreference } from '@/services/database';
import { requestNotificationPermission } from '@/services/notifications';

import { deleteCoverImage, isStoredCover, pickCoverImage, storeCoverImage } from './cover-images';
import { EventCard } from './event-card';
import {
  draftFromEvent,
  draftReminderSource,
  draftToInput,
  emptyDraft,
  hasErrors,
  previewEvent,
  validateDraft,
  type EventDraft,
} from './event-draft';
import { describeEvent } from './event-view';

const TYPE_OPTIONS = [
  { value: 'countdown', label: 'Countdown', icon: 'hourglass_top' },
  { value: 'since', label: 'Since', icon: 'history' },
] as const satisfies readonly { value: EventType; label: string; icon: string }[];

interface EventFormProps {
  /** The event being edited; absent when creating. */
  original?: DayEvent;
  initialType?: EventType;
  /** When creating: the ready-made idea to start from. */
  idea?: EventIdea;
  categories: readonly Category[];
  /**
   * When creating inside the first-run tour: told the new id once it's saved, then
   * the form closes back to the tour instead of opening the new item.
   */
  onCreated?: (id: string) => Promise<void>;
}

export function EventForm({ original, initialType = 'countdown', idea, categories, onCreated }: EventFormProps) {
  const db = useSQLiteContext();
  const { activeLimit } = usePro();
  const limitAlert = useLimitAlert();
  const router = useRouter();
  const today = useToday();

  const [reminderTime] = usePreference('reminderTime');

  const [initial] = useState<EventDraft>(() => {
    if (original) return draftFromEvent(original, categories);
    return idea ? eventDraftFromIdea(idea, today, reminderTime) : emptyDraft(initialType, today);
  });
  const [draft, setDraft] = useState(initial);
  const [lookTouched, setLookTouched] = useState(Boolean(original ?? idea));
  const [attempted, setAttempted] = useState(false);
  const [saving, setSaving] = useState(false);
  const [savedId, setSavedId] = useState<string | null>(null);
  const [lookOpen, setLookOpen] = useState(false);
  const [previewBasis] = useState(() => ({ id: original?.id ?? 'preview', createdAt: original?.createdAt ?? new Date().toISOString() }));
  const previewWidth = usePreviewWidth();

  const errors = validateDraft(draft, today, original?.eventDate);
  const shown = attempted ? errors : {};
  const dirty = JSON.stringify(draft) !== JSON.stringify(initial);
  const update = (changes: Partial<EventDraft>) => setDraft((current) => ({ ...current, ...changes }));

  useDiscardGuard(dirty && savedId === null);

  // Leave only after the saved state has rendered, so the guard above lets us go.
  const backToTour = onCreated !== undefined;
  useEffect(() => {
    if (savedId === null) return;
    if (original || backToTour) router.back();
    else {
      // Back from the new item should go Home, not to the list of ideas.
      if (idea) router.dismissAll();
      router[idea ? 'push' : 'replace']({ pathname: '/event/[id]', params: { id: savedId } });
    }
  }, [savedId, original, idea, backToTour, router]);

  const lookFor = (type: EventType, categoryId: string | null) =>
    lookTouched ? {} : defaultLook(type, categories.find((c) => c.id === categoryId));

  const save = async () => {
    setAttempted(true);
    if (hasErrors(errors) || saving) return;
    setSaving(true);
    let storedCover: string | null = null;
    try {
      let cover = draft.coverImageUri;
      if (cover && !isStoredCover(cover)) {
        storedCover = await storeCoverImage(cover);
        cover = storedCover;
      }
      const input = draftToInput({ ...draft, coverImageUri: cover });
      if (original) {
        await updateEvent(db, original.id, input);
        if (original.coverImageUri && original.coverImageUri !== cover) deleteCoverImage(original.coverImageUri);
        setSavedId(original.id);
      } else {
        const id = await createEvent(db, input, new Date(), activeLimit);
        // An idea's reminders are already on, so the switch that normally asks was never touched.
        if (idea && input.reminders) await requestNotificationPermission().catch(() => {});
        // Saved already: the tour noting it may fail without losing the day (it finds the day by itself).
        await onCreated?.(id).catch(() => {});
        setSavedId(id);
      }
    } catch (error) {
      deleteCoverImage(storedCover);
      setSaving(false);
      if (!limitAlert(error)) Alert.alert('Couldn’t save', error instanceof Error ? error.message : 'Please try again.');
    }
  };

  const chooseCover = () => {
    pickCoverImage()
      .then((uri) => uri && update({ coverImageUri: uri }))
      .catch((error: unknown) => Alert.alert('Couldn’t open your photos', error instanceof Error ? error.message : ''));
  };

  const isCountdown = draft.type === 'countdown';
  const rule = draft.repeats ? { frequency: draft.frequency, interval: draft.interval, endDate: draft.endDate } : null;
  const dateHelper = (() => {
    if (!isCountdown) {
      const days = daysBetween(draft.eventDate, today);
      return days >= 0 ? `${formatCount(days)} ${days === 1 ? 'day' : 'days'} ago` : undefined;
    }
    const next = nextOccurrence(draft.eventDate, rule, today);
    if (!next) return undefined;
    const relative = formatRelative(daysBetween(today, next));
    return next === draft.eventDate ? relative : `Next: ${formatFullDate(next)}, ${relative}`;
  })();
  const title = original ? 'Edit' : isCountdown ? 'New countdown' : 'New since day';
  const category = categories.find((c) => c.id === draft.categoryId);
  const preview = describeEvent(
    previewEvent(draft, { ...previewBasis, title: isCountdown ? 'Your countdown' : 'Your since day' }, errors),
    today,
  );
  const lookLabel = draft.coverImageUri ? 'Icon, colour, photo' : 'Icon, colour and photo';

  return (
    <FormScaffold
      title={title}
      onClose={() => router.back()}
      footer={
        <>
          <FormErrorNote visible={attempted && hasErrors(errors)} />
          <Button
            label={original ? 'Save changes' : isCountdown ? 'Save countdown' : 'Save since day'}
            onPress={save}
            busy={saving}
          />
        </>
      }
    >
      <FormPreview lookLabel={lookLabel} onChangeLook={() => setLookOpen(true)}>
        <EventCard view={preview} category={category} width={previewWidth} onPress={() => setLookOpen(true)} />
      </FormPreview>

      <Card style={formStyles.nameCard}>
        <SegmentedControl
          accessibilityLabel="Type"
          options={TYPE_OPTIONS}
          value={draft.type}
          onChange={(type) => update({ type, ...lookFor(type, draft.categoryId) })}
        />
        <TitleInput
          value={draft.title}
          onChange={(text) => update({ title: text })}
          placeholder={isCountdown ? 'e.g. Goa trip' : 'e.g. New job'}
          autoFocus={!original && !idea}
          error={shown.title}
        />
      </Card>

      <FormSection title="When">
        <DateField
          label={idea?.kind === draft.type ? idea.dateLabel : isCountdown ? (draft.repeats ? 'First date' : 'Date') : 'Started on'}
          value={draft.eventDate}
          onChange={(eventDate) => update({ eventDate })}
          helper={dateHelper}
          error={shown.eventDate}
        />
        <FormDivider />
        <ToggleRow
          icon="repeat"
          label="Repeats"
          description={isCountdown ? 'For birthdays, anniversaries and bills' : 'Remind me of the anniversary each time'}
          value={draft.repeats}
          onChange={(repeats) => update({ repeats })}
        />
        {draft.repeats ? (
          <View style={formStyles.group}>
            <IntervalField frequency={draft.frequency} interval={draft.interval} onChange={update} error={shown.interval} />
            <View style={formStyles.inline}>
              <AppText variant="title" style={formStyles.flex}>
                {draft.endDate ? `Ends ${formatFullDate(draft.endDate)}` : 'Never ends'}
              </AppText>
              {draft.endDate ? (
                <>
                  <PillButton
                    label="Change"
                    onPress={() => pickDate(draft.endDate ?? draft.eventDate, 'Ends on', (endDate) => update({ endDate }))}
                  />
                  <IconButton icon="close" label="Remove end date" onPress={() => update({ endDate: null })} />
                </>
              ) : (
                <PillButton
                  icon="event"
                  label="Set an end"
                  onPress={() =>
                    pickDate(addYears(draft.eventDate > today ? draft.eventDate : today, 1), 'Ends on', (endDate) =>
                      update({ endDate }),
                    )
                  }
                />
              )}
            </View>
            <FieldError message={shown.endDate} />
          </View>
        ) : null}
      </FormSection>

      <FormSection title="Reminders" note="Optional">
        <ReminderField
          value={draft.reminders}
          onChange={(reminders) => update({ reminders })}
          source={draftReminderSource(draft, original?.id)}
          error={shown.reminders}
        />
      </FormSection>

      <FormSection title="Organise" note="Optional">
        <CategoryField
          categories={categories}
          value={draft.categoryId}
          onChange={(categoryId) => update({ categoryId, ...lookFor(draft.type, categoryId) })}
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
        cover={{ uri: draft.coverImageUri, onPick: chooseCover, onRemove: () => update({ coverImageUri: null }) }}
      />
    </FormScaffold>
  );
}
