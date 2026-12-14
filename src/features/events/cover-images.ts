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

function newCoverFile(extension: string | undefined): File {
  const safeExtension = extension && ['jpg', 'jpeg', 'png', 'webp', 'heic'].includes(extension) ? extension : 'jpg';
  return new File(coversDirectory(), `${newId()}.${safeExtension}`);
}

/** Copies a picked photo into app storage and returns its new address. */
export async function storeCoverImage(sourceUri: string): Promise<string> {
  const target = newCoverFile(sourceUri.split('?')[0].split('.').pop()?.toLowerCase());
  await new File(sourceUri).copy(target);
  return target.uri;
}

/** Where a photo with this name is kept on this phone, whether or not it's there yet. */
export const coverUri = (name: string): string => new File(coversDirectory(), name).uri;

export const hasCover = (name: string): boolean => new File(coversDirectory(), name).exists;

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
