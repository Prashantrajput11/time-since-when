import { useRouter } from 'expo-router';
import { useState } from 'react';

import { ActionSheet } from '@/components/action-sheet';
import { DEFAULT_LOOK, type ItemKind } from '@/features/common/look';

/** The + button's choices: countdown, since day or activity. Render `sheet` once per screen. */
export function useCreateMenu() {
  const router = useRouter();
  const [visible, setVisible] = useState(false);
  const create = (kind: ItemKind) =>
    kind === 'activity' ? router.push('/activity/new') : router.push({ pathname: '/event/new', params: { type: kind } });

  const sheet = (
    <ActionSheet
      visible={visible}
      title="What are you counting?"
      onClose={() => setVisible(false)}
      options={[
        {
          label: 'Countdown',
          description: 'A day you’re looking forward to',
          icon: DEFAULT_LOOK.countdown.icon,
          onPress: () => create('countdown'),
        },
        { label: 'Since', description: 'A day you count up from', icon: DEFAULT_LOOK.since.icon, onPress: () => create('since') },
        {
          label: 'Activity',
          description: 'Something you do again and again',
          icon: DEFAULT_LOOK.activity.icon,
          onPress: () => create('activity'),
        },
      ]}
    />
  );

  return { open: () => setVisible(true), create, sheet };
}
