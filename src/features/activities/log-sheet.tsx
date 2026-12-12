import { useSQLiteContext } from 'expo-sqlite';
import { useState } from 'react';
import { AccessibilityInfo, Alert, Pressable, StyleSheet, TextInput, View } from 'react-native';

import { AppText } from '@/components/app-text';
import { BottomSheet } from '@/components/bottom-sheet';
import { Button } from '@/components/button';
import { DateField } from '@/components/date-field';
import { daysBetween, type CivilDate } from '@/domain/calculations';
import type { Activity, ActivityOccurrence } from '@/domain/models';
import { FieldError } from '@/features/common/form-parts';
import { useToday } from '@/hooks/use-today';
import { formatRelative } from '@/lib/format-date';
import { capitalise } from '@/lib/text';
import { addOccurrence, deleteOccurrence, updateOccurrence } from '@/services/database';
import { fonts, radii, screenPadding, spacing, useTheme } from '@/theme';

import { LOG_NOTE_MAX_LENGTH, validateLog } from './activity-draft';

type LogTarget = {
  activity: Pick<Activity, 'id' | 'title'>;
  /** The log being edited; absent for a new one. */
  occurrence?: ActivityOccurrence;
  /** 'log': the Log button (today). 'past': adding an earlier one from History. */
  mode: 'log' | 'past' | 'edit';
};

function reportError(what: string) {
  return (error: unknown) => {
    console.warn(what, error);
    Alert.alert(what, error instanceof Error ? error.message : 'Please try again.');
  };
}

/**
 * The bottom sheet for logging an activity, adding an earlier log, or editing
 * one. Render `sheet` once per screen.
 */
export function useLogSheet() {
  const [target, setTarget] = useState<LogTarget | null>(null);
  // A new key per opening, so the fields start fresh each time.
  const [opening, setOpening] = useState(0);
  const open = (next: LogTarget) => {
    setOpening((n) => n + 1);
    setTarget(next);
  };
  const close = () => setTarget(null);

  const sheet = (
    <BottomSheet visible={target !== null} onClose={close} contentStyle={styles.sheet}>
      {target ? <LogForm key={opening} target={target} onDone={close} /> : null}
    </BottomSheet>
  );

  return {
    /** Log it now: the date starts at today. */
    log: (activity: Pick<Activity, 'id' | 'title'>) => open({ activity, mode: 'log' }),
    /** Add an earlier log from History. */
    addPast: (activity: Pick<Activity, 'id' | 'title'>) => open({ activity, mode: 'past' }),
    edit: (activity: Pick<Activity, 'id' | 'title'>, occurrence: ActivityOccurrence) => open({ activity, occurrence, mode: 'edit' }),
    sheet,
  };
}

function LogForm({ target, onDone }: { target: LogTarget; onDone: () => void }) {
  const db = useSQLiteContext();
  const today = useToday();
  const { colors } = useTheme();
  const { activity, occurrence, mode } = target;
  const [date, setDate] = useState<CivilDate>(occurrence?.occurrenceDate ?? today);
  const [note, setNote] = useState(occurrence?.note ?? '');
  const [attempted, setAttempted] = useState(false);
  const [saving, setSaving] = useState(false);

  const input = { occurrenceDate: date, note };
  const errors = validateLog(input, today);
  const shown = attempted ? errors : {};
  const title = mode === 'edit' ? 'Edit log' : mode === 'past' ? 'Add a log' : `Log ${activity.title}`;

  const save = async () => {
    setAttempted(true);
    if (Object.keys(errors).length > 0 || saving) return;
    setSaving(true);
    try {
      if (occurrence) {
        await updateOccurrence(db, occurrence.id, input);
      } else {
        await addOccurrence(db, activity.id, input);
        AccessibilityInfo.announceForAccessibility(`Logged ${activity.title}`);
      }
      onDone();
    } catch (error) {
      setSaving(false);
      reportError('Couldn’t save the log')(error);
    }
  };

  const confirmDelete = () => {
    if (!occurrence) return;
    Alert.alert('Delete this log?', 'The count and averages will update. This can’t be undone.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: () => {
          deleteOccurrence(db, occurrence.id).then(onDone, reportError('Couldn’t delete the log'));
        },
      },
    ]);
  };

  return (
    <View style={styles.form}>
      <AppText variant="heading" accessibilityRole="header" numberOfLines={2}>
        {title}
      </AppText>
      <DateField
        label="When"
        value={date}
        onChange={setDate}
        helper={capitalise(formatRelative(-daysBetween(date, today)))}
        error={shown.date}
      />
      <View style={styles.noteField}>
        <AppText variant="caption" tone="secondary">
          Note · Optional
        </AppText>
        <TextInput
          value={note}
          onChangeText={setNote}
          placeholder="Anything worth remembering"
          placeholderTextColor={colors.textSecondary}
          maxLength={LOG_NOTE_MAX_LENGTH}
          multiline
          accessibilityLabel="Note"
          style={[styles.note, { color: colors.text, backgroundColor: colors.surfaceMuted }]}
        />
        <FieldError message={shown.note} />
      </View>
      <View style={styles.buttons}>
        <View style={styles.flex}>
          <Button label="Cancel" variant="secondary" onPress={onDone} />
        </View>
        <View style={styles.flex}>
          <Button label={mode === 'edit' ? 'Save' : 'Save log'} icon="check" onPress={save} busy={saving} />
        </View>
      </View>
      {mode === 'edit' ? (
        <Pressable accessibilityRole="button" onPress={confirmDelete} style={styles.delete} hitSlop={8}>
          <AppText variant="label" tone="danger">
            Delete this log
          </AppText>
        </Pressable>
      ) : null}
    </View>
  );
}


const styles = StyleSheet.create({
  sheet: {
    paddingHorizontal: screenPadding,
  },
  form: {
    gap: spacing.lg,
  },
  noteField: {
    gap: spacing.sm,
  },
  note: {
    minHeight: 72,
    maxHeight: 140,
    borderRadius: radii.row,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    fontFamily: fonts.sans,
    fontSize: 16,
    textAlignVertical: 'top',
  },
  buttons: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  flex: {
    flex: 1,
  },
  delete: {
    alignSelf: 'center',
    minHeight: 44,
    justifyContent: 'center',
    paddingHorizontal: spacing.lg,
  },
});
