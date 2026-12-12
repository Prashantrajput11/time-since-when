import { Directory, File, Paths } from 'expo-file-system';
import * as ImagePicker from 'expo-image-picker';

import { newId } from '@/services/database';

/**
 * Cover photos are copied into the app's own storage, so they survive the
 * user clearing their gallery and need no storage permission.
 */
const COVERS_FOLDER = 'covers';

function coversDirectory(): Directory {
  const directory = new Directory(Paths.document, COVERS_FOLDER);
  if (!directory.exists) directory.create({ intermediates: true, idempotent: true });
  return directory;
}

/** True for a photo already copied into app storage. */
export function isStoredCover(uri: string): boolean {
  return uri.includes(`/${COVERS_FOLDER}/`);
}

/** Opens Android's photo picker (no permission needed). Resolves to null when cancelled. */
export async function pickCoverImage(): Promise<string | null> {
  const result = await ImagePicker.launchImageLibraryAsync({
    mediaTypes: ['images'],
    allowsEditing: true,
    aspect: [4, 3],
    quality: 0.85,
  });
  return result.canceled ? null : (result.assets[0]?.uri ?? null);
}

/** Copies a picked photo into app storage and returns its new address. */
export async function storeCoverImage(sourceUri: string): Promise<string> {
  const extension = sourceUri.split('?')[0].split('.').pop()?.toLowerCase();
  const safeExtension = extension && ['jpg', 'jpeg', 'png', 'webp', 'heic'].includes(extension) ? extension : 'jpg';
  const target = new File(coversDirectory(), `${newId()}.${safeExtension}`);
  await new File(sourceUri).copy(target);
  return target.uri;
}

/** Removes a stored photo. Never touches files outside app storage, and never throws. */
export function deleteCoverImage(uri: string | null | undefined): void {
  if (!uri || !isStoredCover(uri)) return;
  try {
    const file = new File(uri);
    if (file.exists) file.delete();
  } catch (error) {
    console.warn('Could not delete a cover photo', error);
  }
}
