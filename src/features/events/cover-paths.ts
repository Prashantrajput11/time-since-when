/*
 * Where cover photos are kept, without the file-system module, so pure code (the
 * widgets' snapshot) can tell a stored cover from a photo still in the gallery.
 */

/** The folder in the app's own storage that cover photos are copied into. */
export const COVERS_FOLDER = 'covers';

/** True for a photo already copied into app storage. */
export function isStoredCover(uri: string): boolean {
  return uri.includes(`/${COVERS_FOLDER}/`);
}
