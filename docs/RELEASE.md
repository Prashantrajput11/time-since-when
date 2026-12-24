# Releasing Days Tracker to Google Play

Play title: "Day Counter: Countdown widget". Package: `com.prashantdev11.daystracker`.

Release builds are made on your own laptop with Gradle. There is no EAS build set up for this app.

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
   cd android && ./gradlew bundleRelease
   ```

   The bundle is `android/app/build/outputs/bundle/release/app-release.aab`.
4. **Check the key** before uploading. The SHA-256 must start with `70:3F:76:8D`:

   ```bash
   keytool -printcert -jarfile app/build/outputs/bundle/release/app-release.aab | grep SHA256
   ```

5. **Upload:** Play Console → Days Tracker → Test and release → Production → Create new release. Upload the `.aab`, write the release notes, then Next → Save → Publishing overview → Send changes for review.
6. **Tidy up:** commit the version bump and push. Delete `android/`, which is generated and git-ignored, or leave it: the next `prebuild --clean` replaces it.

## When something goes wrong

- **"No Play upload key for a release build"**: the key isn't in `~/keystores`, or `DAYS_TRACKER_SIGNING` points to a file that doesn't exist. Copy the files there and build again.
- **Play says the bundle is signed with the wrong key**: the SHA-256 in step 4 doesn't start with `70:3F:76:8D`. Don't try other keys. Check that `~/keystores/days-tracker-upload.jks` is the right file.
- **Play says the version code is already used**: raise `android.versionCode` again and rebuild.
- **The build runs out of memory**: close other apps and run `./gradlew bundleRelease` again. If it keeps failing, add `org.gradle.jvmargs=-Xmx4096m -XX:MaxMetaspaceSize=1024m` to `~/.gradle/gradle.properties`.
- **Check which key a build will use**, without building: `cd android && ./gradlew :app:signingReport` and look at `Variant: release`.
