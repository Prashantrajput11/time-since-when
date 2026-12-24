# Days Tracker

A personal day counter for Android: countdowns to dates ahead, counters from dates behind, and activities you do regularly. All data stays on the device.

- Product spec: [docs/PRD.md](docs/PRD.md)
- Decisions that refine the spec: [docs/DECISIONS.md](docs/DECISIONS.md)

## Run it

Needs Node 22.13 or later (`.nvmrc` pins 24).

```bash
nvm use
npm install
npx expo start
```

Then scan the QR code with Expo Go on an Android phone, or press `a` for an Android emulator.

Expo Go runs everything except the home-screen widgets, which are native code of this app's own ([modules/days-widgets](modules/days-widgets/README.md)). To try them, make a development build with the phone plugged in, or an emulator running:

```bash
npx expo run:android
```

## Check it

```bash
npx jest          # tests
npx tsc --noEmit  # typecheck
npx expo lint     # lint
```

## Release to Google Play

Release builds are signed with the Play upload key by [plugins/with-release-signing.js](plugins/with-release-signing.js). The key is not in the repo: put `days-tracker-upload.jks` and `days-tracker-upload.properties` in `~/keystores` (or set `DAYS_TRACKER_SIGNING=/path/to/file.properties` in `~/.gradle/gradle.properties`). Without the key a release build stops with an error, instead of signing with the debug key, which Play rejects.

1. Raise `android.versionCode` in `app.json`. Play refuses a number it has seen before. Raise `version` too if users should see a new version name.
2. Build the bundle:

   ```bash
   npx expo prebuild -p android --clean
   cd android && ./gradlew bundleRelease
   ```

3. Check it is signed with the upload key. The SHA-256 must start with `70:3F:76:8D`:

   ```bash
   keytool -printcert -jarfile app/build/outputs/bundle/release/app-release.aab | grep SHA256
   ```

4. Upload `app-release.aab` in Play Console → Test and release → Production → Create new release.

`android/` is generated and git-ignored. Delete it after the build, or run prebuild with `--clean` next time.
