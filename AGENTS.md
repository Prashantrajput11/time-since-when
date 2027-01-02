This is an Expo/React Native mobile application. Prioritize mobile-first patterns, performance, and cross-platform compatibility.

## Expo has changed — do not trust your training data

Expo ships breaking changes every SDK release. APIs you remember are likely renamed, moved, or removed. Before writing any code that touches an Expo, EAS, or React Native API:

1. Read the major version of the `expo` package in `package.json`.
2. Fetch the matching versioned docs: `https://docs.expo.dev/versions/v<major>.0.0/`
3. For anything else, fetch https://docs.expo.dev/llms.txt — an index of all Expo docs with corrections to common LLM misconceptions. Follow its links to the specific page you need; never answer from memory.

## This project: Day Counter

Android-first personal day counter: countdowns, "since" counters, activity tracking, a calendar and (later) home-screen widgets. Local-first: all data lives in SQLite on the device.

- **Name:** the app is Day Counter (it was Days Tracker). The ID `com.prashantdev11.daystracker`, the `daystracker` link scheme, `days-tracker.db`, the backup format `days-tracker-backup` and the privacy policy's address keep the old name on purpose: renaming them would lose people's data, sign-in or links.
- **What to build:** [docs/PRD.md](docs/PRD.md). **Where we differ from it, and why:** [docs/DECISIONS.md](docs/DECISIONS.md). A decision there wins over the PRD; record new ones there.
- **Node:** use the version in `.nvmrc` (24). SDK 58's Metro needs Node 22.13 or later.
- **Tests:** `npx jest`. Run it with lint and typecheck before declaring a task done.
- **Motion:** Reanimated. Read and write shared values with `.get()` and `.set()` (the React Compiler lint rejects `.value =`), and respect `useReducedMotion()`. Jest can't load Reanimated, so keep pure logic in files that don't import it, directly or through a component.

### Layout

- `src/app/`: routes only. `(tabs)/` holds Home, Calendar and Settings (native tabs). Also `search`, `ideas`, `archive`, `categories` and `category/new`, `category/[id]`.
- `src/domain/calculations/`: every date and counter rule, as pure functions on `YYYY-MM-DD` strings. Never compute day counts anywhere else, and never with `Date` timestamps. Tests in `__tests__/`. The one exception is the home-screen widgets, which count in Kotlin so they work without the app (`modules/days-widgets/.../WidgetModel.kt`); keep the two in step.
- `src/domain/models.ts`: the app's data types.
- `src/services/database/`: SQLite setup, migrations (`PRAGMA user_version`; add a new migration, never edit one that has shipped), data access and live hooks. `testing/node-sqlite.ts` runs tests against real SQLite.
- `src/theme/`: colour tokens (light and dark, with the photo fade), the five accents, item palette (with each colour's page strip), spacing, radii, fonts, type scale and `useTheme()`. The Pro gradient themes (Ember, Terracotta, Night sky) are in `themes.ts`: each sets every colour token, plus a `backdrop` gradient and its own shades of the item colours (`palette`), for light and dark. Read item colours from `useTheme().palette`, never from `tokens.ts` directly (the widget snapshot is the one exception). Use tokens, not literal colours.
- `src/components/`: shared UI: `AppText` and `Em` (accent highlight), `Backdrop` (every screen's background: use it at a screen's root, not a View filled with `colors.background`, so the Pro themes' gradients and stars show), `Screen`/`ScreenHeader`, `TopBar` (turns solid with its title once `scrolled`), `Card`, `Button`, `IconButton`, `PillButton`, `PressableScale` (shrinks a little while pressed), `ChipGroup`, `SegmentedControl` (two or three choices in a track), `ToggleRow`, `Stepper`, `DateField`, `TimeField` (opens `TimeSheet`: hour and minute wheels with AM and PM, in the app's colours, on Android and iOS; the time rules are in `src/lib/clock.ts`), `BottomSheet` (slides up, drag down to close), `ActionSheet`, `Fab` (shrinks to + with `extended={false}`), `ProgressBar`, `IconBadge`, `Icon`, `FilledHeart` (Material Symbols has no filled heart), `CelebrationBurst` with `useCelebrateOnce`, `SectionHeader`, and `useSnackbar` (a message with up to two actions, such as Undo and Add note).
- `src/features/common/`: parts countdowns and activities share: default looks and the icon choices (`look.ts`), form parts (including `CategoryField` and the live `FormPreview`), the look pickers and `LookSheet`, the calendar-page shell (`item-card.tsx`: page, strip, rings, photo fade, screen-reader actions), fitting long numbers to a page (`counter-fit.ts`), count-up and rolling numbers (`counter-motion.ts`: `CountUpContext`, `useRollingCount`), the compact row for lists (`item-row.tsx`) and detail-screen parts (`DetailPage`, `DetailCounter`, `DetailTiles`, `useScrolledPastPage`, the archived banner).
- `src/features/events/`: countdown and since days: display rules (`event-view.ts`), form state and validation (`event-draft.ts`), cards, form, detail screen, menus, cover photos (`cover-images.ts`; where they're stored is `cover-paths.ts`, which the widget snapshot uses too) and the picture they share as (`share-card.tsx`).
- `src/features/activities/`: activities and their logs: display rules (`activity-view.ts`), form and log validation (`activity-draft.ts`), card, form, detail and History screens, the log sheet (`useLogSheet`: log, add a past log, edit, or add a note) and menus. `logToday` and `undoLog` in `activity-actions.ts` are Home's one-tap log.
- `src/features/home/`: Home's mixed list, tabs, sort, filters and Smart-order groups (`home-list.ts`), the tabs with their counts (`home-tabs.tsx`), the sort and filter sheet, the + menu, and what the empty Home shows: the quick starts (`quick-starts.tsx`) and the examples.
- `src/features/ideas/`: the ready-made items (`ideas.ts`: what they are, how they fill in a form, `ideaRoute` and the `QUICK_STARTS` for the empty Home) and the Ideas screen.
- `src/features/search/`: matching and ranking (`search.ts`) and the search screen.
- `src/features/calendar/`: what each day is marked with (`calendar-entries.ts`) and the Calendar tab.
- `src/features/categories/`: category validation (`category-draft.ts`), the Categories list and the category form.
- `src/features/archive/`: the Archive screen.
- `src/features/backup/`: Continue with Google and the automatic backup. The data file's format (`backup-file.ts`), what a restore changes (`backup-merge.ts`), what goes to and from Drive (`drive-backup.ts`), the queue that runs it all (`backup-runner.ts`), `BackupSync` (mounted in the root layout), Settings → Account and the cards on Home. A new field on an item must be added to `backup-file.ts` and `src/services/database/backup.ts` too, or backups will lose it.
- `src/services/google/`: the only code that talks to Google: sign-in and the few Drive calls. `googleSupported` is false on iOS and web, where the backup isn't offered.
- `modules/google-account/`: the Android side of the sign-in: Kotlin, a local Expo module, autolinked (see its README).
- `src/features/reminders/`: what to schedule and the words (`reminder-plan.ts`), the form's reminder section (`reminder-field.tsx`: the reminders in the order they come, each with its date; Change days opens `ReminderDaysSheet` to tick any days, each with its date, and the time opens `TimeSheet`; `reminderDays` in `reminder-plan.ts` works out the dates), the detail-screen section, Settings → Notifications, and `ReminderSync` (mounted in the root layout).
- `src/services/notifications/`: the only code that talks to `expo-notifications`: permission, the Android channel, syncing scheduled reminders, and opening the item a reminder was tapped for. Does nothing on web.
- `src/features/pro/`: Day Counter Pro: what each plan says and the Free and Pro table (`pro-plans.ts`), the day the paywall draws (`paywall-day.ts`, `use-paywall-day.ts`), who owns Pro and the one-time offer after a first save (`pro-state.tsx`: `ProProvider`, `usePro`, `useProOffer`), the paywall (`paywall-screen.tsx`, route `/pro`), pictures of Pro widget designs (`widget-art.tsx`) and Settings' Pro card.
- `src/features/themes/`: Settings → Theme (`theme-picker.tsx`): each theme drawn as a small screen, and trying a Pro theme without Pro.
- `src/services/purchases/`: the only code that talks to RevenueCat (`react-native-purchases`). Needs `EXPO_PUBLIC_REVENUECAT_ANDROID_KEY` (see docs/DECISIONS.md); without it there is no Pro.
- `src/features/widgets/`: the snapshot the home-screen widgets read (`widget-snapshot.ts`: dates, colours, links, whether the user has Pro), `WidgetSync` (mounted in the root layout) and Settings → Home screen widgets (Poster, Journey and Coming up, each with Design, which opens the widget studio).
- `src/services/widgets/`: the only code that talks to the widgets' native module (`openWidgetStudio` opens the studio, also from an item's ⋮ menu). Does nothing on iOS and web.
- `modules/days-widgets/`: the Android widgets and the widget studio: Kotlin, Jetpack Glance, and a Compose studio (see its README). Each widget is a picture drawn in Kotlin (16 poster designs, the journey, the list). A local Expo module, autolinked; change it only together with `widget-snapshot.ts`. Debug builds can draw every design to PNGs (`RenderDumpActivity`, see the README).
- Pure logic in `src/features/*` has tests in each folder's `__tests__/`.
- `src/hooks/`, `src/lib/`: shared hooks and helpers (`useToday`, date formatting, `haptics`: the only code that calls `expo-haptics`, and `links`: the privacy policy, Google Play's pages and `openPage`).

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
