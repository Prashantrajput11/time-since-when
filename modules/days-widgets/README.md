# days-widgets

The Android home-screen widgets and their studio, as a local Expo module. Autolinking picks it up from `modules/`, so there's nothing to install. It is Android only: on iOS and the web, `src/services/widgets` finds no native module and does nothing.

## What there is

- **Poster**: one day in one of 16 designs (7 free, 9 Pro). Any size from one cell up: the design re-flows to a tile (one cell wide), a strip (one cell tall), the square poster or a wide layout with the title and wait bar beside the number.
- **Journey**: one day as a road the traveller moves along as the day gets closer (for a since day, towards its next milestone).
- **Coming up**: a list of up to eight, on cream or espresso paper.

The ids still say `small`, `medium` and `large`, from when the three were sizes of one widget; they are kept so placed widgets keep working.

## How it works

- The app sends a **snapshot** whenever its data changes (`WidgetSync` → `setSnapshot`). The snapshot lists names, colours, deep links, **dates**, whether the user has Pro and the paywall's link, not counts. Its format is `src/features/widgets/widget-snapshot.ts`, read back by `WidgetStore.kt`. Change both together and bump the version; the widgets still read the version before it, so a widget placed before an update keeps working until the app sends its first new snapshot.
- Each widget works out **today's numbers itself** (`WidgetModel.kt`), so they stay right without the app running. The wording and order match `event-view.ts`, `activity-view.ts` and Home's `compareItems`. What each design writes ("sleeps to go", "DEPARTS IN", the polaroid's caption, the wait bar) comes from `StudioModel.kt`.
- Every widget is **one picture**, drawn with `android.graphics` in the bundled fonts and shown by Glance as an image at the widget's exact size. That keeps the designs' fonts, gradients and photos, which a home screen's own views can't show. Coming up lays a transparent tap area over each row.
- Widgets refresh **just after midnight** (an inexact alarm that needs no permission), after a restart or an app update, and when the clock or time zone changes (`WidgetUpdater.kt`).
- The **studio** (`WidgetConfigActivity`, Jetpack Compose) picks what a widget shows and how it looks. The home screen opens it when a widget is added and, on Android 12+, when you touch and hold one. The app opens it from Settings → Home screen widgets and an item's ⋮ menu (`openStudio`); from there it ends by asking the home screen to add the widget, showing the design in the home screen's Add dialog, and `WidgetPinnedReceiver` gives the new widget its design. New widgets start from the last design saved.
- **Pro**: without it, a Pro design shows as the tear-off page in the same colour, a Pro font as Auto and a sticker as none (`WidgetStyle.shown`). The choice stays saved, for when Pro comes back. In the studio a Pro choice turns the button into "Get Pro", which opens the paywall in the app.

| File | What's in it |
|---|---|
| `DaysWidgetsModule.kt` | What JavaScript can call: `setSnapshot`, `getPlacedWidgets`, `canPinWidgets`, `pinWidget`, `openStudio` |
| `WidgetModel.kt` | Pure Kotlin: day numbers, what each item shows, Home's order, each widget's settings |
| `StudioModel.kt` | Pure Kotlin: the designs, colours, stickers and fonts, what's Pro, and each design's words (`poster`) |
| `ArtKit.kt` | Drawing helpers: fonts, text that fits, shapes, photos, scenes, stickers, bunting, stars |
| `PosterArt.kt` | The 16 designs as square posters and their wide layouts |
| `SmallArt.kt` | Each design as a one-cell tile and a one-cell-tall strip |
| `ListArt.kt` | The journey, the Coming up list, the widgets' messages, and turning a drawing into a picture with round corners |
| `WidgetStore.kt` | The snapshot, each widget's design and the studio's drafts in SharedPreferences; photos chosen in the studio; dates in the phone's language |
| `DaysWidget.kt` | The three Glance widgets and their receivers, and the picture for the home screen's Add dialog |
| `WidgetUpdater.kt` | Redrawing, the midnight alarm, and the clock, restart and update receiver |
| `WidgetConfigActivity.kt` | The studio, and `WidgetPinnedReceiver` |

Fonts in `res/font/` are all under the SIL Open Font License 1.1: Bricolage Grotesque (the app's own cuts, see `assets/fonts/`), DM Sans and Instrument Serif (as in the app), Caveat Bold and JetBrains Mono Bold (the studio's Handwritten and Mono fonts, from `@expo-google-fonts`).

## Checking it

`android/` is generated (Continuous Native Generation) and git-ignored. After `npx expo prebuild --platform android` (or `npx expo run:android`):

```bash
cd android
./gradlew :days-widgets:testDebugUnitTest            # WidgetModelTest and StudioModelTest
./gradlew :app:assembleDebug -PreactNativeArchitectures=arm64-v8a
```

**Seeing every design.** Debug builds include `RenderDumpActivity`, which draws all 16 designs at every shape (1×1, 2×1, 2×2, 4×1, 4×2, 2×3), with long titles, on the day itself, for an activity, and with each sticker and font, plus the journey, the list and the messages:

```bash
adb shell am start -n com.prashantdev11.daystracker/expo.modules.dayswidgets.RenderDumpActivity
adb pull /sdcard/Android/data/com.prashantdev11.daystracker/files/renders
```

It also draws the widget picker's previews. After changing a design the previews show, copy `days_widgets_preview_{small,medium,large}.png` from there into `src/main/res/drawable-nodpi/`.

**On a phone**: add each widget from the home screen's widget picker, from Settings → Home screen widgets and from an item's ⋮ menu. Try a few designs at a few sizes, a Pro design without Pro, then change the phone's date to check that the counts move on.
