import Constants from 'expo-constants';
import { CryptoDigestAlgorithm, digestStringAsync } from 'expo-crypto';

import { coverUri, deleteCoverImage, hasCover } from '@/features/events/cover-images';
import { getInstallId } from '@/services/google';

import type { BackupPhone } from './drive-backup';

/** This phone, as the backup sees it. */
export const getBackupPhone = (): BackupPhone => ({
  installId: getInstallId(),
  appVersion: Constants.expoConfig?.version ?? 'unknown',
  hash: (text) => digestStringAsync(CryptoDigestAlgorithm.SHA256, text),
  coverUri,
  hasCover,
  deleteCover: deleteCoverImage,
});
