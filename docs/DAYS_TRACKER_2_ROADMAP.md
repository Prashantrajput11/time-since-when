# Days Tracker 2.0 roadmap

What [PRD-2.0.md](PRD-2.0.md) asks for, checked against the code, and how it will be built. Update this file as work lands: the checklist at the end is the record of what's done.

Branch: `feature/days-tracker-2.0`, cut from `master` at `5ef9691` (version 5, 0.3.0).

## Phase 0: audit (31 December 2026)

### Baseline checks

| Check | Command | Result |
|---|---|---|
| Unit tests | `npx jest` | 24 suites, 282 tests, all pass (after phase 1: 27 suites, 316 tests) |
| Typecheck | `npx tsc --noEmit` | exit 0 |
| Lint | `npx expo lint` | exit 0 |
| Widget unit tests | `./gradlew :days-widgets:testDebugUnitTest` (in the generated `android/`) | 16 tests, 0 failures |
| Release bundle | `./gradlew bundleRelease` | built for version 5 on 28 December; not rebuilt in this audit |
| Play status of version 5 | Play Console | **not checked**: the browser didn't respond. Version 4 (0.2.1) was live in 178 countries on 28 December; version 5 was sent for review that day |

### What the code says, against the PRD's baseline

| PRD claim | In the code | Note |
|---|---|---|
| SDK 58, RN 0.88, React 19 | `expo ~58.1.2`, `react-native 0.88.2`, `react 19.3.0`, Reanimated 4.7.1, expo-router 58.0.35, TypeScript 6.0 | Matches |
| v0.3.0, version code 5 | `app.json`: 0.3.0, versionCode 5 | Matches. The next build must be 6 or higher; confirm on Play before release |
| EAS Update with native fingerprint | `runtimeVersion.policy: fingerprint`, channel `production` | Matches. 2.0 adds native code (billing), so it can't go over the air |
| 18 ideas, 14 categories, 6 quick starts | 18 ideas; 14 built-in categories; quick starts: birthday, trip, rent, anniversary, haircut, pet vaccination | Matches. Note there is a built-in **Health** category (migration 2); the PRD bans new health suggestions, not this |
| Database migrations | `src/services/database/migrations.ts`, 2 migrations, `PRAGMA user_version` 2 | Each step commits with its version bump |
| Preferences | key/value table; the backup carries only keys `isPreference` knows | Matters for the legacy flag, see below |
| Backup format | `BACKUP_VERSION = 1`, `appVersion` and `exportedAt` in the file; fields read one by one, unknown fields ignored | New optional fields can be added without bumping the version |
| Widget backgrounds "paper/item/accent/transparent" | `paper`, `colour` (item colour on the small widget, accent tint on the others), `clear` | Three values, not four. Themes: system, light, dark. Layouts: detailed, compact |
| Widget sizes 1 / 3 / 8 | `WidgetSize`: small 1, medium 3, large 8 | Matches. Glance 1.2.0. Settings per `appWidgetId` in SharedPreferences (`WidgetStore.kt`); snapshot format version 1 |
| Sharing: PNG or text | `src/features/events/share-card.tsx`, 1080 × 1350, text fallback; activities can't share | Matches |
| Android auto backup | `android:allowBackup="true"` (Expo default) | A reinstall can bring the old database back on its own; see the legacy plan |
| Analytics | none | Earlier owner decision (28 December): analytics postponed, PostHog preferred when added. The PRD proposes Firebase; needs a decision |
| Premium | none; `docs/DECISIONS.md` still says "No Premium in V1" | Earlier owner plan (28 December): **3** free items and **1** free widget. The PRD says **5** free and all classic widgets free. Needs a decision |

### Libraries to add (not verified yet)

| Need | Candidate | Status |
|---|---|---|
| Purchases | `react-native-purchases` (RevenueCat), installed with `npx expo install` | RevenueCat's docs list React Native 0.88 or later ([RevenueCat React Native](https://www.revenuecat.com/docs/reactnative)). New Architecture support on RN 0.88 is **not confirmed**: check its changelog and build a release APK with R8 before relying on it. Needs a development build, not Expo Go |
| Analytics and crashes | Firebase (`@react-native-firebase/app`, `analytics`, `crashlytics`) or nothing | Not checked against SDK 58. Turning collection off by default needs checking in the generated manifest ([Firebase: configure data collection](https://firebase.google.com/docs/analytics/configure-data-collection?platform=iOS)). Recommended: ship 2.0 with no telemetry (the PRD allows it) |
| Widget drawing for ring, flip, LCD and grid designs | Kotlin `Canvas` into bounded bitmaps inside Glance | Glance has no free drawing; each of those designs needs a small bitmap renderer |

## Plan

### Telling old installs from new ones

1. In `initDatabase`, read `PRAGMA user_version` **before** `migrate`. An install that ever ran 0.1 to 0.3 has 1 or more; a brand-new 2.0 install has 0.
2. After `migrate`, write the result once (`INSERT OR IGNORE`) to a preferences row whose key isn't a `PreferenceKey`, e.g. `install.legacyUnlimited` plus `install.classifiedBy`. It is never rewritten, and the backup's `isPreference` filter leaves it out of Drive backups by itself.
3. A Drive backup made by an app older than 2.0.0 (its `appVersion` field) turns the flag on when restored; nothing turns it off.
4. Android's own backup restores the old database on reinstall, so the flag comes back with it. That errs towards keeping rights.

This needs no schema change for P0. If it fails in testing on a real 0.3.0 upgrade, fall back to the PRD's rule: no limit for anyone.

### Database and backup versions

| Change | When | How |
|---|---|---|
| Legacy flag, onboarding state, Widget Studio intro dismissed | P0 | Preferences rows outside `PreferenceValues`: no migration |
| Item card style (`card_style` on events and activities) | P1 only | Migration 3, a nullable column; null means today's card |
| Backup: card style, legacy hint | P1 | Optional fields, `BACKUP_VERSION` stays 1 because older apps ignore unknown fields. No purchase data ever goes in the file |
| Widget snapshot: access verdict | P0 | Snapshot version 2, in `widget-snapshot.ts` and `WidgetStore.kt` together |
| Widget settings: `style` | P0 | New field in `WidgetConfig`; missing means the existing look |

### Files

| Area | Where | What |
|---|---|---|
| Access rules | `src/features/pro/access-policy.ts` + tests | Pure: active count, `canIncreaseActiveCount`, `canApplyDesign`, `effectiveStyle`, offline grace |
| Purchases | `src/services/purchases/` | The only code that calls RevenueCat: set up, offerings, buy, restore, customer updates |
| Pro state | `src/features/pro/` | Hook for access, the paywall screen, Settings → Days Tracker Pro |
| Limit | `src/services/database/events.ts`, `activities.ts` | Count check inside the same transaction as create, duplicate and unarchive |
| Install type | `src/services/database/index.ts` (`initDatabase`) + a small module and node-sqlite tests | Steps above |
| Onboarding | `src/features/onboarding/`, one route `src/app/onboarding.tsx` | Five steps; reuses the event and activity forms (`?tour=1`) |
| Widget Studio | `src/features/widgets/`, `modules/days-widgets/` | Style registry shared by JS and Kotlin (fixture file), eight renderers, set-up screen gallery, access check in Kotlin |
| Routes | `src/app/pro.tsx` (modal), `src/app/onboarding.tsx`, `src/app/widgets.tsx` | Mapped onto Expo Router; no second router |
| Docs | `docs/DECISIONS.md`, `docs/RELEASE.md`, this file, privacy policy repo | Record each decision; billing set-up steps; Data safety |

### Order of work

1. **Foundations:** access policy, install type, limit in transactions, purchase adapter with a mock, widget snapshot v2. Tests for each.
2. **Widget Studio:** style registry, Calendar Classic and Minimal first (free, closest to today's look), then the six Pro designs one at a time, each with screenshots.
3. **Onboarding and paywall:** five steps, paywall, Settings rows, limit message; RevenueCat with Play test products.
4. **P1, only if time allows:** card styles and share templates.
5. **Release:** internal testing track, real upgrade from a Play-installed 0.3.0, staged rollout.

## Risks

| Risk | Effect | What we do |
|---|---|---|
| Six Pro widget designs in Glance need bitmap drawing | Most of the effort; slow widgets if done badly | Small bounded bitmaps, drawn only on update; build and review two designs before the rest |
| `react-native-purchases` on RN 0.88 New Architecture | Build or release-only crash | Install first in a spike; release build with R8 before any UI work |
| Play payments profile and products not set up | No real purchase test possible | Owner sets up the merchant account, products and a RevenueCat service account before phase 3 |
| Getting legacy wrong | Old users lose unlimited items | The `user_version` rule above, tested on a real Play-installed upgrade; fall back to no limit |
| Billing runs on every launch | Startup slows, or Home waits for the network | Start it after the database; Home never waits for it |
| Data safety and privacy policy | Google can reject the update | Add RevenueCat's purchase data before release |
| Schedule | The PRD says 7 to 10 days; realistically 2 to 4 weeks | Ship P0 only; P1 waits |
| Purchase activity launch mode | RevenueCat: the activity that starts a purchase must be `standard` or `singleTop`, or leaving the app for bank approval cancels it. The generated `MainActivity` is `singleTask` (checked 31 December) | Change it to `singleTop` with a config plugin in phase 3, then retest widget, reminder and sign-in returns |

## Owner decisions

All the suggestions below were approved on 31 December 2026, and are recorded in `docs/DECISIONS.md`.

| Question | PRD proposal | Earlier plan (28 December) | Approved |
|---|---|---|---|
| Free limit | 5 active items for new installs; old installs unlimited | 3 free items | 5, with old installs unlimited |
| Free widgets | All classic widgets plus Calendar Classic and Minimal | One free widget | PRD's: today's widgets stay free, Pro gets the new designs |
| Prices | $9.99/year, $14.99 lifetime; ₹499/year, ₹799 lifetime | e.g. $1.99/month, $9.99/year, lifetime | PRD's, no monthly at launch |
| Telemetry | Firebase, opt-in | Postponed; PostHog later | None in 2.0; Play Console and RevenueCat numbers only |
| P1 card styles and share templates | Same release if ready | Looks were part of Pro | Next release |
| Offline Pro | Lifetime kept offline; annual plus 72 hours | — | PRD's |
| Lost rights after reinstall without backup | Support, not guessing | — | PRD's |

## Checklist

- [x] Phase 0: repository audit, baseline checks, plan, risks (this file)
- [x] Owner decisions above (31 December)
- [ ] Owner set-up: Play payments profile, subscription and lifetime products, RevenueCat project and service account, and its public Google key in `EXPO_PUBLIC_REVENUECAT_ANDROID_KEY`. Step by step in [PRO_SETUP.md](PRO_SETUP.md)
- [ ] Phase 1: foundations (31 December, see below)
  - [x] Access rules, pure and tested: `src/features/pro/access-policy.ts`, `entitlement.ts`
  - [x] Old or new installation, decided once at start-up, only with `PRO_LAUNCHED`: `src/services/database/install.ts`
  - [x] The limit inside the statements that create, duplicate and unarchive: `src/services/database/active-limit.ts`, `events.ts`, `activities.ts`, passed by the forms and menus through `usePro().activeLimit`
  - [x] Backups carry `legacyUnlimited`; a restore can only free a phone, never limit it or bring Pro
  - [x] RevenueCat adapter with outcome mapping and one-at-a-time guard: `src/services/purchases/`; `ProProvider` remembers the last answer and checks again on launch and on return to the app
  - [x] `PRO_LAUNCHED = false`: this phase changes nothing for users
  - [x] Release build with the purchases SDK: `assembleRelease` with R8 builds (31 December). It adds only `com.android.vending.BILLING`; no advertising id. Not run on a phone yet
  - [x] Launch mode checked: `singleTask`, to change in phase 3
  - Moved to phase 2: the access verdict in the widget snapshot, since only the new designs need it
  - Not done: `npx expo-doctor` reports 11 Expo packages a patch behind (e.g. `expo` 58.1.2, latest 58.1.5). Present before this work; update separately
- [ ] Phase 2: Widget Studio (31 December; code done, not yet seen on a phone)
  - [x] Design registry, shared by JS and Kotlin through `widget-parity.json`: `widget-styles.ts`, `WidgetStyles.kt`
  - [x] Snapshot version 2: access verdict, `proLink`, cover photo, strip colours, `createdOn`; version 1 still read
  - [x] `hasPro` and progress mirrored in Kotlin, with the same fixture cases (Jest and `WidgetParityTest`)
  - [x] Eight designs, hero and row each: `StyledWidgets.kt`; bitmaps for ring, grid, stripe, tear line: `Drawings.kt`; photos scaled down, own files only
  - [x] Old widgets keep the original look; new ones start with Calendar Classic; a Pro design without Pro draws as Calendar Classic
  - [x] Previews by the widgets' own code (`GlanceRemoteViews`), in the set-up screen and the app
  - [x] Set-up screen: live preview, design gallery, Pro lock with "Get Pro"
  - [x] Widget Studio screen (`/widgets`), from Settings and from each item's ⋮ menu (`?item=`); "Add to home screen" carries the design
  - [x] Checks: Jest 28 suites, 354 tests; tsc; lint; Kotlin 25 tests (`testDebugUnitTest`)
  - [ ] Seen on a phone, each design at each size, light and dark, with screenshots (with the test APK)
- [ ] Phase 3: onboarding, paywall, purchases (31 December; code done, not yet seen on a phone)
  - [x] Paywall (`/pro?from=`): headline by where it opened, the Pro designs drawn by the widgets, store prices only, lifetime first, renewal terms for annual, every store answer handled (`paywall.ts`, tested), Restore, Terms (once there's a URL) and Privacy
  - [x] Limit alert: "5 active days on the free plan", with See my days and Unlock unlimited, from the forms, duplicate and unarchive (`limit-alert.ts`)
  - [x] Settings → Days Tracker Pro: plan, See Days Tracker Pro, Restore purchases, Manage subscription (`pro-settings.tsx`); shown only with `PRO_LAUNCHED`
  - [x] No limit in a build that can't sell Pro (no RevenueCat key), even with `PRO_LAUNCHED`
  - [x] First-run tour (`/onboarding`): welcome with examples and Restore, what to track with six quick starts, the usual form, the widget in Calendar Classic or Minimal with Add to home screen, then Pro where it applies. Resumes after the app closes, never makes a second first day (`onboarding-flow.ts`, tested; state in `services/database/onboarding.ts`, tested)
  - [x] Old installations: no tour; a one-time "Meet Widget Studio" card on Home
  - [x] Widget previews redraw with each new snapshot
  - [x] `singleTop` launch mode by config plugin; widget links reuse the running app
  - [x] Checks: Jest 31 suites, 395 tests; tsc; lint; Kotlin compiles
  - [ ] RevenueCat with Play test products: needs the owner set-up above
  - [ ] Seen on a phone: the tour from a fresh install, an update from 0.3.0 (no tour, the card), widget and reminder taps after the launch-mode change
- Phase 4: P1 visuals: moved to the next release by the owner (31 December)
- [ ] Phase 5: release readiness
  - [x] Owner set-up and release checklist: [PRO_SETUP.md](PRO_SETUP.md); [RELEASE.md](RELEASE.md) points to it
  - [ ] A test APK on a phone: the tour, Widget Studio and each design, the paywall's states without a key
  - [ ] Owner set-up done, then `PRO_LAUNCHED` on, Terms link, privacy policy and Data safety, version 2.0.0
  - [ ] Internal testing with license testers, then a staged rollout
