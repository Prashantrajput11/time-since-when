# days-widgets

The Android home-screen widgets, as a local Expo module. Autolinking picks it up from `modules/`, so there's nothing to install. It is Android only: on iOS and the web, `src/services/widgets` finds no native module and does nothing.

## How it works

- The app sends a **snapshot** whenever its data changes (`WidgetSync` → `setSnapshot`). The snapshot lists names, colours, deep links and **dates**, not counts. Its format is `src/features/widgets/widget-snapshot.ts`, read back by `WidgetStore.kt`. Change both together and bump the version.
- Each widget works out **today's numbers itself** (`WidgetModel.kt`), so they stay right without the app running. The wording and order match `event-view.ts`, `activity-view.ts` and Home's `compareItems`.
- Widgets refresh **just after midnight** (an inexact alarm that needs no permission), after a restart or an app update, and when the clock or time zone changes (`WidgetUpdater.kt`).
- **Designs** (Widget Studio, 2.0): each widget has a `style`. Without one it keeps the original look. Pro designs need the snapshot's `access` to say Pro (checked against the clock here, like `hasPro` in the app); otherwise they draw as Calendar Classic. `src/test/resources/widget-parity.json` holds the designs, Pro and progress rules to the app's; both test suites read it.
- `WidgetConfigActivity` (Jetpack Compose) chooses what a widget shows and how it looks. The home screen opens it when a widget is added and, on Android 12+, when you touch and hold one to change it.

| File | What's in it |
|---|---|
| `DaysWidgetsModule.kt` | What JavaScript can call: `setSnapshot`, `getPlacedWidgets`, `canPinWidgets`, `pinWidget` |
| `WidgetModel.kt` | Pure Kotlin: day numbers, what each item shows, Home's order, each widget's settings |
| `WidgetStore.kt` | The snapshot and each widget's settings in SharedPreferences; dates and numbers in the phone's language |
| `DaysWidget.kt` | The three Glance widgets (small, medium, large) and their receivers |
| `WidgetUpdater.kt` | Redrawing, the midnight alarm, and the clock, restart and update receiver |
| `WidgetConfigActivity.kt` | The set-up screen: preview, design gallery, what to show and how |
| `WidgetStyles.kt` | Pure Kotlin: the eight designs and their tiers, `hasPro`, progress for Orbit and Journey |
| `StyledWidgets.kt` | The Widget Studio designs: a hero for one item, a row for lists (the original look stays in `DaysWidget.kt`) |
| `Drawings.kt` | The few bitmaps Glance can't build from boxes: ring, dot grid, stripe, tear line; cover photos scaled down |
| `WidgetPreview.kt` | Previews drawn by the widgets' own code, for the set-up screen and the app (`WidgetPreviewView`) |
| `WidgetPinnedReceiver.kt` | Gives a widget added from the app the design chosen there |

## Checking it

The project has no `android/` folder (Continuous Native Generation). To compile and run the unit tests, use a copy so the project stays clean:

```bash
npx expo prebuild --platform android --no-install   # in a scratch copy of the project
cd android
./gradlew :days-widgets:testDebugUnitTest            # WidgetModelTest
./gradlew :app:assembleDebug -PreactNativeArchitectures=arm64-v8a
```

On a phone, after a new development build: add each size from the home screen's widget picker or from Settings → Home screen widgets. Try each look, then change the phone's date to check that the counts move on.
