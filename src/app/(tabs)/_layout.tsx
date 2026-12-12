import { NativeTabs } from 'expo-router/native-tabs';

import { fonts, useTheme } from '@/theme';

export default function TabLayout() {
  const { colors, accent } = useTheme();
  return (
    <NativeTabs
      backgroundColor={colors.surface}
      tintColor={accent.strong}
      iconColor={{ default: colors.textSecondary, selected: accent.strong }}
      indicatorColor={accent.tint}
      rippleColor={colors.ripple}
      labelVisibilityMode="labeled"
      labelStyle={{
        default: { fontFamily: fonts.sansMedium, fontSize: 12, color: colors.textSecondary },
        selected: { fontFamily: fonts.sansSemibold, fontSize: 12, color: colors.text },
      }}
    >
      <NativeTabs.Trigger name="index">
        <NativeTabs.Trigger.Icon md="home" />
        <NativeTabs.Trigger.Label>Home</NativeTabs.Trigger.Label>
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="calendar">
        <NativeTabs.Trigger.Icon md="calendar_month" />
        <NativeTabs.Trigger.Label>Calendar</NativeTabs.Trigger.Label>
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="settings">
        <NativeTabs.Trigger.Icon md="settings" />
        <NativeTabs.Trigger.Label>Settings</NativeTabs.Trigger.Label>
      </NativeTabs.Trigger>
    </NativeTabs>
  );
}
