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

See [docs/RELEASE.md](docs/RELEASE.md): setting up a laptop, the signing key, and the steps for each release.
