import { Image } from 'expo-image';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/app-text';
import { Button } from '@/components/button';
import { Card } from '@/components/card';
import { Icon } from '@/components/icon';
import { IconBadge } from '@/components/icon-badge';
import { PALETTE_KEYS, type IconName, type PaletteKey } from '@/domain/models';
import { radii, spacing, useTheme } from '@/theme';

/** Icons offered when creating or editing an item. */
export const ICON_CHOICES: readonly IconName[] = [
  'hourglass_top', 'history', 'cake', 'favorite', 'celebration', 'flight',
  'beach_access', 'home', 'work', 'school', 'fitness_center', 'directions_run',
  'hiking', 'pets', 'child_care', 'family_restroom', 'local_florist', 'spa',
  'restaurant', 'local_cafe', 'music_note', 'menu_book', 'sports_esports', 'savings',
  'directions_car', 'train', 'park', 'star', 'diamond', 'rocket_launch',
  'emoji_events', 'medical_services', 'palette', 'photo_camera', 'event', 'person',
  'restart_alt', 'content_cut', 'water_drop', 'build', 'cleaning_services', 'self_improvement',
  'pill', 'vaccines', 'stethoscope', 'dentistry', 'visibility', 'bed',
  'receipt_long', 'credit_card', 'bolt', 'shield', 'event_repeat', 'id_card',
];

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

interface LookSectionProps {
  icon: IconName;
  colour: PaletteKey;
  onIconChange: (icon: IconName) => void;
  onColourChange: (colour: PaletteKey) => void;
  /** Leave out for items without a cover photo. */
  cover?: CoverPickerProps;
}

/** "Icon, colour and photo": collapsed until opened, since every part is optional. */
export function LookSection({ icon, colour, onIconChange, onColourChange, cover }: LookSectionProps) {
  const { colors, palette } = useTheme();
  const [open, setOpen] = useState(false);
  const title = cover ? 'Icon, colour and photo' : 'Icon and colour';
  const swatch = palette[colour];
  return (
    <Card>
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ expanded: open }}
        accessibilityLabel={title}
        onPress={() => setOpen((value) => !value)}
        style={styles.header}
      >
        {cover?.uri ? (
          <View style={[styles.preview, { backgroundColor: swatch.tint }]}>
            <Icon name="image" color={swatch.ink} size={22} />
          </View>
        ) : (
          <IconBadge icon={icon} colour={colour} />
        )}
        <View style={styles.flex}>
          <AppText variant="title">{title}</AppText>
          <AppText variant="caption" tone="secondary">
            Optional
          </AppText>
        </View>
        <Icon name={open ? 'expand_less' : 'expand_more'} color={colors.textSecondary} />
      </Pressable>
      {open ? (
        <View style={styles.body}>
          <AppText variant="kicker" tone="secondary">
            Icon
          </AppText>
          <IconPicker value={icon} colour={colour} onChange={onIconChange} />
          <AppText variant="kicker" tone="secondary">
            Colour
          </AppText>
          <ColourPicker value={colour} onChange={onColourChange} />
          {cover ? (
            <>
              <AppText variant="kicker" tone="secondary">
                Cover photo
              </AppText>
              <CoverPicker {...cover} />
            </>
          ) : null}
        </View>
      ) : null}
    </Card>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  preview: {
    width: 44,
    height: 44,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  body: {
    gap: spacing.md,
    paddingTop: spacing.sm,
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
