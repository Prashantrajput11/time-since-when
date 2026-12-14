import { File } from 'expo-file-system';

/*
 * The few Drive calls the backup needs, all inside the app's own hidden folder
 * (`appDataFolder`). https://developers.google.com/workspace/drive/api/guides/appdata
 */

const API = 'https://www.googleapis.com/drive/v3';
const UPLOAD_API = 'https://www.googleapis.com/upload/drive/v3';

export type DriveErrorKind = 'offline' | 'unauthorised' | 'full' | 'other';

export class DriveError extends Error {
  constructor(
    readonly kind: DriveErrorKind,
    message: string,
  ) {
    super(message);
  }
}

export interface DriveFile {
  id: string;
  name: string;
  modifiedTime: string;
}

export interface Drive {
  getUser(): Promise<{ email: string; name: string | null }>;
  list(): Promise<DriveFile[]>;
  readText(id: string): Promise<string>;
  /** Replaces the file `existingId`, or makes a new one. The old contents stay until the new ones have all arrived. */
  writeText(name: string, text: string, existingId?: string): Promise<void>;
  uploadPhoto(name: string, uri: string): Promise<void>;
  downloadPhoto(id: string, uri: string): Promise<void>;
  remove(id: string): Promise<void>;
}

const REQUEST_TIMEOUT_MS = 60_000;
const PHOTO_TIMEOUT_MS = 180_000;

/** Gives up after `ms`, so a connection that hangs can't hold up every later backup. */
async function withTimeout<T>(ms: number, work: (signal: AbortSignal) => Promise<T>): Promise<T> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), ms);
  try {
    return await work(controller.signal);
  } finally {
    clearTimeout(timer);
  }
}

/** Drive's answer as an error the app can act on. */
function toDriveError(status: number, body: string): DriveError {
  if (status === 401) return new DriveError('unauthorised', 'Google refused the sign-in.');
  if (body.includes('storageQuotaExceeded')) return new DriveError('full', 'Google Drive is full.');
  if (status >= 500 || status === 429) return new DriveError('offline', `Google Drive is busy (${status}).`);
  return new DriveError('other', `Google Drive answered ${status}. ${body.slice(0, 200)}`);
}

export function createDrive(token: string): Drive {
  const authorization = { Authorization: `Bearer ${token}` };

  const call = <T>(url: string, init: RequestInit, read: (response: Response) => T | Promise<T>): Promise<T> =>
    withTimeout(REQUEST_TIMEOUT_MS, async (signal) => {
      let status: number;
      let body: string;
      try {
        const response = await fetch(url, { ...init, signal, headers: { ...authorization, ...init.headers } });
        if (response.ok) return await read(response);
        status = response.status;
        body = await response.text();
      } catch {
        throw new DriveError('offline', 'Could not reach Google Drive.');
      }
      throw toDriveError(status, body);
    });

  /** Opens a resumable upload and returns the address to send the contents to. */
  const startUpload = async (name: string, mimeType: string, existingId?: string): Promise<string> => {
    const address = await call(
      `${UPLOAD_API}/files${existingId ? `/${existingId}` : ''}?uploadType=resumable`,
      {
        method: existingId ? 'PATCH' : 'POST',
        headers: { 'Content-Type': 'application/json; charset=UTF-8', 'X-Upload-Content-Type': mimeType },
        body: JSON.stringify(existingId ? {} : { name, parents: ['appDataFolder'] }),
      },
      (response) => response.headers.get('Location'),
    );
    if (!address) throw new DriveError('other', 'Google Drive gave no upload address.');
    return address;
  };

  return {
    async getUser() {
      const { user } = await call(
        `${API}/about?fields=user(emailAddress,displayName)`,
        {},
        (response) => response.json() as Promise<{ user?: { emailAddress?: string; displayName?: string } }>,
      );
      if (!user?.emailAddress) throw new DriveError('other', 'Google didn’t say which account signed in.');
      return { email: user.emailAddress, name: user.displayName?.trim() || null };
    },

    async list() {
      const files: DriveFile[] = [];
      let page = '';
      do {
        const answer = await call(
          `${API}/files?spaces=appDataFolder&pageSize=1000&fields=nextPageToken,files(id,name,modifiedTime)${page && `&pageToken=${encodeURIComponent(page)}`}`,
          {},
          (response) => response.json() as Promise<{ files?: DriveFile[]; nextPageToken?: string }>,
        );
        files.push(...(answer.files ?? []));
        page = answer.nextPageToken ?? '';
      } while (page);
      return files;
    },

    async readText(id) {
      return call(`${API}/files/${id}?alt=media`, {}, (response) => response.text());
    },

    async writeText(name, text, existingId) {
      const mimeType = 'application/json';
      const address = await startUpload(name, mimeType, existingId);
      await call(address, { method: 'PUT', headers: { 'Content-Type': mimeType }, body: text }, () => {});
    },

    async uploadPhoto(name, uri) {
      const address = await startUpload(name, 'application/octet-stream');
      let result;
      try {
        result = await withTimeout(PHOTO_TIMEOUT_MS, (signal) =>
          new File(uri).upload(address, {
            httpMethod: 'PUT',
            headers: { ...authorization, 'Content-Type': 'application/octet-stream' },
            signal,
          }),
        );
      } catch {
        throw new DriveError('offline', 'A photo could not be sent to Google Drive.');
      }
      if (result.status < 200 || result.status >= 300) throw toDriveError(result.status, result.body);
    },

    async downloadPhoto(id, uri) {
      const target = new File(uri);
      // Under another name until it's complete, so half a photo is never taken for a whole one.
      const partial = new File(`${uri}.part`);
      try {
        await withTimeout(PHOTO_TIMEOUT_MS, (signal) =>
          File.downloadFileAsync(`${API}/files/${id}?alt=media`, partial, { headers: authorization, idempotent: true, signal }),
        );
        await partial.move(target, { overwrite: true });
      } catch {
        if (partial.exists) partial.delete();
        throw new DriveError('offline', 'A photo could not be loaded from Google Drive.');
      }
    },

    async remove(id) {
      await call(`${API}/files/${id}`, { method: 'DELETE' }, () => {});
    },
  };
}
