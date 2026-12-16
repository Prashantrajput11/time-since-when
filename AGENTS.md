This is an Expo/React Native mobile application. Prioritize mobile-first patterns, performance, and cross-platform compatibility.

## Expo has changed — do not trust your training data

Expo ships breaking changes every SDK release. APIs you remember are likely renamed, moved, or removed. Before writing any code that touches an Expo, EAS, or React Native API:

1. Read the major version of the `expo` package in `package.json`.
2. Fetch the matching versioned docs: `https://docs.expo.dev/versions/v<major>.0.0/`
3. For anything else, fetch https://docs.expo.dev/llms.txt — an index of all Expo docs with corrections to common LLM misconceptions. Follow its links to the specific page you need; never answer from memory.

## This project: Days Tracker

Android-first personal day counter: countdowns, "since" counters, activity tracking, a calendar and (later) home-screen widgets. Local-first: all data lives in SQLite on the device.

- **What to build:** [docs/PRD.md](docs/PRD.md). **Where we differ from it, and why:** [docs/DECISIONS.md](docs/DECISIONS.md). A decision there wins over the PRD; record new ones there.
- **Node:** use the version in `.nvmrc` (24). SDK 58's Metro needs Node 22.13 or later.
- **Tests:** `npx jest`. Run it with lint and typecheck before declaring a task done.

### Layout

- `src/app/`: routes only. `(tabs)/` holds Home, Calendar and Settings (native tabs). Also `search`, `ideas`, `archive`, `categories` and `category/new`, `category/[id]`.
- `src/domain/calculations/`: every date and counter rule, as pure functions on `YYYY-MM-DD` strings. Never compute day counts anywhere else, and never with `Date` timestamps. Tests in `__tests__/`. The one exception is the home-screen widgets, which count in Kotlin so they work without the app (`modules/days-widgets/.../WidgetModel.kt`); keep the two in step.
- `src/domain/models.ts`: the app's data types.
- `src/services/database/`: SQLite setup, migrations (`PRAGMA user_version`; add a new migration, never edit one that has shipped), data access and live hooks. `testing/node-sqlite.ts` runs tests against real SQLite.
- `src/theme/`: colour tokens (light and dark), the five accents, item palette, spacing, radii, fonts, type scale and `useTheme()`. Use tokens, not literal colours.
- `src/components/`: shared UI: `AppText` and `Em` (italic highlight), `Screen`/`ScreenHeader`, `TopBar`, `Card`, `Button`, `IconButton`, `PillButton`, `ChipGroup`, `ToggleRow`, `Stepper`, `DateField`, `TimeField`, `ToggleChipGroup` (pick several), `BottomSheet`, `ActionSheet`, `Fab`, `StatTiles`, `ProgressBar`, `IconBadge`, `Icon`, `SectionHeader`, and `useSnackbar` (a message with Undo).
- `src/features/common/`: parts countdowns and activities share: default looks (`look.ts`), form parts, the look pickers, the card shell (`item-card.tsx`), the compact row for lists (`item-row.tsx`) and detail-screen parts (including the archived banner).
- `src/features/events/`: countdown and since days: display rules (`event-view.ts`), form state and validation (`event-draft.ts`), cards, form, detail screen, menus and cover photos.
- `src/features/activities/`: activities and their logs: display rules (`activity-view.ts`), form and log validation (`activity-draft.ts`), card, form, detail and History screens, the log sheet (`useLogSheet`) and menus.
- `src/features/home/`: Home's mixed list, tabs, sort and filters (`home-list.ts`), the sort and filter sheet, the + menu, and the examples shown until the first item is added.
- `src/features/ideas/`: the ready-made items (`ideas.ts`: what they are and how they fill in a form) and the Ideas screen.
- `src/features/search/`: matching and ranking (`search.ts`) and the search screen.
- `src/features/calendar/`: what each day is marked with (`calendar-entries.ts`) and the Calendar tab.
- `src/features/categories/`: category validation (`category-draft.ts`), the Categories list and the category form.
- `src/features/archive/`: the Archive screen.
- `src/features/backup/`: Continue with Google and the automatic backup. The data file's format (`backup-file.ts`), what a restore changes (`backup-merge.ts`), what goes to and from Drive (`drive-backup.ts`), the queue that runs it all (`backup-runner.ts`), `BackupSync` (mounted in the root layout), Settings → Account and the cards on Home. A new field on an item must be added to `backup-file.ts` and `src/services/database/backup.ts` too, or backups will lose it.
- `src/services/google/`: the only code that talks to Google: sign-in and the few Drive calls. `googleSupported` is false on iOS and web, where the backup isn't offered.
- `modules/google-account/`: the Android side of the sign-in: Kotlin, a local Expo module, autolinked (see its README).
- `src/features/reminders/`: what to schedule and the words (`reminder-plan.ts`), the form's reminder section, the detail-screen section, Settings → Notifications, and `ReminderSync` (mounted in the root layout).
- `src/services/notifications/`: the only code that talks to `expo-notifications`: permission, the Android channel, syncing scheduled reminders, and opening the item a reminder was tapped for. Does nothing on web.
- `src/features/widgets/`: the snapshot the home-screen widgets read (`widget-snapshot.ts`), `WidgetSync` (mounted in the root layout) and Settings → Home screen widgets.
- `src/services/widgets/`: the only code that talks to the widgets' native module. Does nothing on iOS and web.
- `modules/days-widgets/`: the Android widgets themselves: Kotlin, Jetpack Glance, plus a Compose set-up screen (see its README). A local Expo module, autolinked; change it only together with `widget-snapshot.ts`.
- Pure logic in `src/features/*` has tests in each folder's `__tests__/`.
- `src/hooks/`, `src/lib/`: shared hooks and helpers (`useToday`, date formatting).

## Commands

Use `bunx` instead of `npx` if the project uses bun (`bun.lock` present).

```bash
npx expo install <package>  # ALWAYS use instead of npm/yarn/pnpm/bun add — resolves SDK-compatible versions
npx expo start              # start the dev server
npx expo lint               # lint
npx tsc --noEmit            # typecheck
npx expo-doctor             # diagnose dependency and config issues
npx expo install --fix      # fix incompatible package versions
```

Run lint and typecheck before declaring any task done.

## Navigation & Routing

- Use **Expo Router** for all navigation. Routes live in `src/app/` — every file there is a screen, `_layout.tsx` files define navigators. Keep non-route code (components, hooks, utils) outside `src/app/`.
- Import `Link`, `router`, and `useLocalSearchParams` from `expo-router`.
- Docs: https://docs.expo.dev/router/introduction.md

## Building with EAS

Use EAS to build, sign, and submit the app in the cloud (`eas build`, `eas submit`) and to ship over-the-air updates (`eas update`) — no local Xcode or Android Studio required. Run EAS CLI as `bunx eas-cli <command>` in Bun projects, or `npx eas-cli@latest <command>` otherwise; substitute that for bare `eas` in docs examples.
Docs: https://docs.expo.dev/eas/index.md

## Rules

- If `ios/` and `android/` directories do not exist, they are generated (Continuous Native Generation). Never create or edit them by hand — configure native behavior in `app.json` and config plugins.
- Expo Go only includes its bundled native modules. After adding a library with native code, the app needs a development build: `npx expo run:ios|android` locally, or `eas build --profile development`.
- Prefer recommended Expo modules over third-party libraries, and check your available skills before adding dependencies. Docs: https://docs.expo.dev/versions/latest/index.md
