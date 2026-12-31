# Releasing Days Tracker to Google Play

Play title: "Day Counter: Countdown widget". Package: `com.prashantdev11.daystracker`.

Release builds are made on your own laptop with Gradle. There is no EAS Build for this app, but fixes to the app's JavaScript can go out over the air with EAS Update (see [Over-the-air updates](#over-the-air-updates)).

## Once per laptop

1. Install Node 24 (`nvm use` picks it from `.nvmrc`), Java 17 and Android Studio with the Android SDK and NDK. Keep about 20 GB free.
2. Copy the `keystores` folder to `~/keystores`, then lock it down:

   ```bash
   chmod 700 ~/keystores && chmod 600 ~/keystores/*
   ```

   The two files this app needs are `days-tracker-upload.jks` (the key) and `days-tracker-upload.properties` (its passwords and alias). Never commit them, email them or put them in a shared folder.
3. Set this repo's git identity to the personal one:

   ```bash
   git config --local user.name "Prashant Tanwar"
   git config --local user.email "prashanttanwar.work@gmail.com"
   ```

4. Install the packages: `npm install`.

You don't need to edit any path. [plugins/with-release-signing.js](../plugins/with-release-signing.js) reads `~/keystores/days-tracker-upload.properties` by itself. If the `storeFile` path in it doesn't exist (another laptop's username), it uses the `.jks` next to the `.properties` file. To keep the key somewhere else, add `DAYS_TRACKER_SIGNING=/path/to/days-tracker-upload.properties` to `~/.gradle/gradle.properties`.

## Every release

1. **Check the code:**

   ```bash
   npx jest && npx tsc --noEmit && npx expo lint
   ```

2. **Raise the version** in `app.json`:
   - `android.versionCode`: one more than the last upload. Play refuses a number it has seen, including from uploads that were never released. Look it up in Play Console → Test and release → App bundle explorer.
   - `version`: the name users see, such as `0.2.0`. Raise it when there is something new for users.
3. **Build the bundle:**

   ```bash
   npx expo prebuild -p android --clean
   cd android && ./gradlew bundleRelease "-Dorg.gradle.jvmargs=-Xmx4096m -XX:MaxMetaspaceSize=1024m" "-Dkotlin.daemon.jvm.options=-Xmx3072m,-XX:MaxMetaspaceSize=1024m"
   ```

   The memory flags are needed since `expo-updates` was added: without them its Kotlin step runs out of Metaspace.

   The bundle is `android/app/build/outputs/bundle/release/app-release.aab`.
4. **Check the key** before uploading. The SHA-256 must start with `70:3F:76:8D`:

   ```bash
   keytool -printcert -jarfile app/build/outputs/bundle/release/app-release.aab | grep SHA256
   ```

5. **Upload:** Play Console → Days Tracker → Test and release → Production → Create new release. Upload the `.aab`, write the release notes, then Next → Save → Publishing overview → Send changes for review.
6. **Tidy up:** commit the version bump and push. Delete `android/`, which is generated and git-ignored, or leave it: the next `prebuild --clean` replaces it.

## Releasing 2.0 (Days Tracker Pro)

2.0 adds native code (the purchases SDK, the new widgets, the launch mode), so it ships as a new bundle, never over the air. Before the steps above, go through [PRO_SETUP.md](PRO_SETUP.md): the Play products, RevenueCat, the key in `.env.local`, `PRO_LAUNCHED`, the Terms link, Data safety and the phone tests.

## A test APK for a phone

For trying a build on a phone, outside Play:

```bash
npx expo prebuild -p android --clean
cd android && ./gradlew assembleRelease -PreactNativeArchitectures=arm64-v8a "-Dorg.gradle.jvmargs=-Xmx4096m -XX:MaxMetaspaceSize=1024m" "-Dkotlin.daemon.jvm.options=-Xmx3072m,-XX:MaxMetaspaceSize=1024m"
```

That APK is signed with the upload key, which Google Cloud doesn't know, so Continue with Google fails (`DEVELOPER_ERROR`). Sign it again with the debug key, which it knows:

```bash
$ANDROID_HOME/build-tools/<version>/apksigner sign --ks app/debug.keystore --ks-pass pass:android --ks-key-alias androiddebugkey --key-pass pass:android --out ~/Downloads/days-tracker-test.apk app/build/outputs/apk/release/app-release.apk
```

Neither key is Play's, so the Play version has to be uninstalled first, which deletes its days: back them up with Continue with Google, and restore them in the test build. Never upload this APK.

To see the paywall as buyers will, without Google Play's billing, build with `EXPO_PUBLIC_PAYWALL_PREVIEW=1` set in the shell (and `PRO_LAUNCHED` on in `src/features/pro/config.ts`, then off again). It shows sample prices, labelled as samples, and its button says nothing can be bought. A build with the RevenueCat key ignores it and shows the store's plans.

## Over-the-air updates

From version code 4, the app checks Expo's update service when it opens. A new update downloads in the background and is used the next time the app opens. Version code 3 and earlier never get updates.

- **What can go over the air:** JavaScript only, such as screens, wording and logic. A new permission, a new native library, Kotlin (the widgets, Google sign-in), the icon or anything else in `app.json` that changes native code needs a Play release.
- **Who gets it:** the runtime version is the native fingerprint. An update reaches only builds whose native code matches the code you publish from. If you changed native code, the update has a new fingerprint and no installed build takes it, so ship a Play release instead.
- **Publish:** be on the code that's in Play plus your fix, signed in to Expo as `prashant-dev11` (`npx eas-cli@latest whoami`), then:

  ```bash
  npx eas-cli@latest update --channel production --platform android --environment production --message "What changed"
  ```

  The output shows the runtime version. It must match the build's, which you can read with `unzip -p app/build/outputs/bundle/release/app-release.aab base/assets/fingerprint` (or `assets/fingerprint` in an APK).
- **Test first** on the `preview` channel: change `expo-channel-name` in `app.json` to `preview`, build a release APK (`./gradlew assembleRelease`, with the memory flags above), install it, publish with `--channel preview --environment preview`, then open the app twice. Change the channel back to `production` before building for Play.
- **Undo a bad update:** `npx eas-cli@latest update:rollback` and choose the update, or publish the previous code again.

## When something goes wrong

- **"No Play upload key for a release build"**: the key isn't in `~/keystores`, or `DAYS_TRACKER_SIGNING` points to a file that doesn't exist. Copy the files there and build again.
- **Play says the bundle is signed with the wrong key**: the SHA-256 in step 4 doesn't start with `70:3F:76:8D`. Don't try other keys. Check that `~/keystores/days-tracker-upload.jks` is the right file.
- **Play says the version code is already used**: raise `android.versionCode` again and rebuild.
- **The build runs out of memory**: close other apps and run `./gradlew bundleRelease` again. If it keeps failing, add `org.gradle.jvmargs=-Xmx4096m -XX:MaxMetaspaceSize=1024m` to `~/.gradle/gradle.properties`.
- **Check which key a build will use**, without building: `cd android && ./gradlew :app:signingReport` and look at `Variant: release`.
