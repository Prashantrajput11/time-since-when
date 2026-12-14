import { requireOptionalNativeModule } from 'expo';

/*
 * Google sign-in: modules/google-account (Android only). On iOS and the web
 * preview the native side is missing, and the app doesn't offer the backup.
 */

interface GoogleAccountModule {
  signIn(scopes: string[]): Promise<string | null>;
  getToken(scopes: string[], email: string): Promise<string | null>;
  clearToken(token: string): Promise<void>;
  getInstallId(): string;
}

const native = requireOptionalNativeModule<GoogleAccountModule>('GoogleAccount');

/** True in an Android build that includes Google sign-in. */
export const googleSupported = native !== null;

/** The app's own hidden folder in Drive, and nothing else in it. */
const SCOPES = ['https://www.googleapis.com/auth/drive.appdata'];

/** Shows Google's account picker. Resolves to an access token, or null if the user backs out. */
export const signInWithGoogle = async (): Promise<string | null> => (native ? native.signIn(SCOPES) : null);

/** An access token without showing anything. Null when the user has to sign in again. */
export const getGoogleToken = async (email: string): Promise<string | null> => (native ? native.getToken(SCOPES, email) : null);

/** Call when Google refuses a token, so the next one is new. */
export const forgetGoogleToken = async (token: string): Promise<void> => native?.clearToken(token);

/** A random name for this installation; a reinstall or another phone has its own. */
export const getInstallId = (): string => native?.getInstallId() ?? 'none';

export { createDrive, DriveError, type Drive, type DriveFile } from './drive';
