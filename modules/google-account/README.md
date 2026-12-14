# google-account

"Continue with Google" for the backup in the user's Drive. Android only, a thin layer over Google's
[AuthorizationClient](https://developer.android.com/identity/authorization) (Play services).

- The app's side is `src/services/google/`. Nothing else should use this module.
- There is no client ID or secret here: Google recognises the app by its ID and signing key, which are
  listed in the Google Cloud project (docs/DECISIONS.md). A build signed with another key can't sign in
  until that key is added there. Google's error for this is `DEVELOPER_ERROR`.
- `signIn` shows the account picker; `getToken` never shows anything.

After changing the Kotlin, rebuild the app: `npx expo run:android`.
