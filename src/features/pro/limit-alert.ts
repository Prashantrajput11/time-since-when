import { useRouter } from 'expo-router';
import { Alert } from 'react-native';

import { formatCount } from '@/lib/format-date';
import { ActiveLimitError } from '@/services/database';

/**
 * Explains the free limit when a create, duplicate or restore hits it, instead of
 * a plain "couldn't save". Nothing was saved, and a form keeps what was typed, so
 * after unlocking Pro the same Save works. Returns whether `error` was the limit.
 */
export function useLimitAlert() {
  const router = useRouter();
  return (error: unknown): boolean => {
    if (!(error instanceof ActiveLimitError)) return false;
    Alert.alert(`${formatCount(error.limit)} active days on the free plan`, error.message, [
      { text: 'Not now', style: 'cancel' },
      { text: 'See my days', onPress: () => router.dismissTo('/') },
      { text: 'Unlock unlimited', onPress: () => router.push({ pathname: '/pro', params: { from: 'limit' } }) },
    ]);
    return true;
  };
}
