import { Image } from 'expo-image';
import { Pressable, ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';

import { AppText } from '@/components/app-text';
import { BottomSheet } from '@/components/bottom-sheet';
import { Button } from '@/components/button';
import { Icon } from '@/components/icon';
import { PALETTE_KEYS, type IconName, type PaletteKey } from '@/domain/models';
import { radii, screenPadding, spacing, useTheme } from '@/theme';

import { ICON_CHOICES } from './look';

const COLOUR_NAMES: Record<PaletteKey, string> = {
  coral: 'Coral',
  lavender: 'Lavender',
  sage: 'Sage',
  sand: 'Sand',
  sky: 'Sky',
  rose: 'Rose',
  butter: 'Butter',
  mint: 'Mint',
  peach: 'Peach',
  stone: 'Stone',
};

export function IconPicker({ value, colour, onChange }: { value: IconName; colour: PaletteKey; onChange: (icon: IconName) => void }) {
  const { palette, colors } = useTheme();
  const swatch = palette[colour];
  return (
    <View style={styles.grid} accessibilityRole="radiogroup" accessibilityLabel="Icon">
      {ICON_CHOICES.map((icon) => {
        const selected = icon === value;
        return (
          <Pressable
            key={icon}
            accessibilityRole="radio"
            accessibilityLabel={icon.replace(/_/g, ' ')}
            accessibilityState={{ checked: selected }}
            android_ripple={{ color: colors.ripple, borderless: true }}
            onPress={() => onChange(icon)}
            style={[
              styles.iconCell,
              { backgroundColor: selected ? swatch.accent : colors.surfaceMuted, borderColor: selected ? swatch.ink : 'transparent' },
            ]}
          >
            <Icon name={icon} color={selected ? swatch.ink : colors.textSecondary} size={22} />
          </Pressable>
        );
      })}
    </View>
  );
}

export function ColourPicker({ value, onChange }: { value: PaletteKey; onChange: (colour: PaletteKey) => void }) {
  const { palette, colors } = useTheme();
  return (
    <View style={styles.grid} accessibilityRole="radiogroup" accessibilityLabel="Colour">
      {PALETTE_KEYS.map((key) => {
        const selected = key === value;
        const swatch = palette[key];
        return (
          <Pressable
            key={key}
            accessibilityRole="radio"
            accessibilityLabel={COLOUR_NAMES[key]}
            accessibilityState={{ checked: selected }}
            onPress={() => onChange(key)}
            style={[styles.swatch, { backgroundColor: swatch.accent, borderColor: selected ? colors.text : 'transparent' }]}
          >
            {selected ? <Icon name="check" color={swatch.ink} size={20} /> : null}
          </Pressable>
        );
      })}
    </View>
  );
}

interface CoverPickerProps {
  uri: string | null;
  onPick: () => void;
  onRemove: () => void;
}

export function CoverPicker({ uri, onPick, onRemove }: CoverPickerProps) {
  if (!uri) return <Button label="Add a photo" icon="add_photo_alternate" variant="secondary" onPress={onPick} />;
  return (
    <View style={styles.cover}>
      <Image source={{ uri }} style={styles.coverImage} contentFit="cover" accessibilityLabel="Cover photo" />
      <View style={styles.coverActions}>
        <View style={styles.flex}>
          <Button label="Change" icon="image" variant="secondary" onPress={onPick} />
        </View>
        <View style={styles.flex}>
          <Button label="Remove" icon="delete" variant="secondary" onPress={onRemove} />
        </View>
      </View>
    </View>
  );
}

interface LookSheetProps {
  visible: boolean;
  onClose: () => void;
  icon: IconName;
  colour: PaletteKey;
  onIconChange: (icon: IconName) => void;
  onColourChange: (colour: PaletteKey) => void;
  /** Leave out for items without a cover photo. */
  cover?: CoverPickerProps;
}

/** Icon, colour and photo, in a sheet the form's preview opens. Every part is optional. */
export function LookSheet({ visible, onClose, icon, colour, onIconChange, onColourChange, cover }: LookSheetProps) {
  const { height } = useWindowDimensions();
  return (
    <BottomSheet visible={visible} onClose={onClose} contentStyle={styles.sheet}>
      <AppText variant="heading" accessibilityRole="header">
        {cover ? 'Icon, colour and photo' : 'Icon and colour'}
      </AppText>
      <ScrollView style={{ maxHeight: height * 0.6 }} contentContainerStyle={styles.body}>
        <AppText variant="bodyStrong">Colour</AppText>
        <ColourPicker value={colour} onChange={onColourChange} />
        <AppText variant="bodyStrong">Icon</AppText>
        <IconPicker value={icon} colour={colour} onChange={onIconChange} />
        {cover ? (
          <>
            <AppText variant="bodyStrong">Cover photo</AppText>
            <CoverPicker
              {...cover}
              onPick={() => {
                // The photo picker opens over the app, so the sheet steps aside first.
                onClose();
                cover.onPick();
              }}
            />
          </>
        ) : null}
      </ScrollView>
      <Button label="Done" onPress={onClose} />
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  sheet: {
    paddingHorizontal: screenPadding,
    gap: spacing.md,
  },
  body: {
    gap: spacing.md,
    paddingVertical: spacing.sm,
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  iconCell: {
    width: 46,
    height: 46,
    borderRadius: 16,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  swatch: {
    width: 44,
    height: 44,
    borderRadius: 22,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cover: {
    gap: spacing.md,
  },
  coverImage: {
    width: '100%',
    aspectRatio: 2.2,
    borderRadius: radii.row,
  },
  coverActions: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  flex: {
    flex: 1,
  },
});
