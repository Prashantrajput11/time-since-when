# DAYS TRACKER
## Product Requirements & Screen-by-Screen Design Brief

> Source document, kept as written. Where we have since decided differently (framework, Premium, contrast, and more), [DECISIONS.md](DECISIONS.md) wins.

**Version:** 1.0  
**Platform:** Android  
**Framework:** React Native CLI + TypeScript (superseded: Expo SDK 58, see DECISIONS.md)  
**Product type:** Personal time-tracking utility  
**Design direction:** Premium + expressive  
**Storage:** Local-first, no account required

---

# PART A: PRODUCT DEFINITION

## 1. Product vision

Days Tracker helps people track important dates, personal milestones and recurring activities.

Users should be able to understand:
- How many days remain until an important event.
- How many days have passed since an event.
- How long it has been since an activity was last performed.
- When recurring events and activities are expected to happen.

The product should feel personal, beautiful, lightweight and reliable.

### Product positioning

"Every important date. Every meaningful milestone. One place."

### Product principles

1. Creating an event should take seconds.
2. Important information should be immediately visible.
3. Counters should update automatically.
4. Users should not need an account.
5. The app should work completely offline.
6. Personalization should be available without making the interface complicated.

## 2. Tracking types

### 2.1 Countdown

For future events.

Examples:
- Wedding.
- Birthday.
- Vacation.
- Examination.
- Product launch.

Display:
- Days remaining.
- Target date.
- Optional duration breakdown.
- Recurrence information.

When the target date arrives, display "Today".

After the event date, transition to a completed/passed state rather than continuing to display a negative countdown.

### 2.2 Count-up

For past events.

Examples:
- Relationship anniversary.
- Graduation.
- First day at work.
- Moving into a new home.

Display:
- Days elapsed.
- Original date.
- Years, months and days breakdown.

### 2.3 Activity tracker

For activities performed repeatedly.

Examples:
- Last workout.
- Last haircut.
- Last car service.
- Last time watering plants.

Display:
- Days since last occurrence.
- Last performed date.
- Optional target interval.
- Occurrence history.
- Average interval.

A user must be able to log an occurrence and update the counter without losing previous records.

## 3. Categories

Provide predefined categories:

- Personal
- Relationships
- Birthday
- Family
- Travel
- Work
- Education
- Health & Fitness
- Lifestyle
- Finance
- Other

Allow users to create custom categories.

Categories should support:
- Name.
- Icon.
- Accent colour.
- Filtering.

Categories are optional during event creation. The app must not force users to categorize everything.

## 4. Recurrence system

Support:

- Daily.
- Weekly.
- Monthly.
- Yearly.
- Custom interval.

For recurring events:
- Calculate the next occurrence.
- Preserve the original event date.
- Support an optional end date.
- Allow editing one occurrence or the entire series where relevant. (V1: whole series only, see DECISIONS.md)
- Handle leap years and month-end dates.

For activities:
- The target interval is independent of occurrence logging.
- Users can log occurrences manually.
- Reminders can be based on the target interval.
- The history must remain intact.

Examples:
- Birthday: yearly.
- Weekly household task: weekly.
- Car servicing: every six months.
- Workout: manually logged.

## 5. V1 scope

Included:
- Countdown.
- Count-up.
- Activity tracking.
- Event categories.
- Custom categories.
- Event photos.
- Icons and colours.
- Advanced recurrence.
- Reminders.
- Calendar.
- Search.
- Favourites.
- Activity history.
- Home-screen widgets.
- Light and dark themes.
- Local persistence.

Excluded:
- Accounts.
- Cloud sync.
- Social feeds.
- Collaborative events.
- AI features.
- Habit community.
- Complex analytics.

---

# PART B: INFORMATION ARCHITECTURE

## 6. Primary navigation

Three bottom navigation tabs:

1. Home.
2. Calendar.
3. Settings.

The add button is a prominent floating action button on Home.

Search is accessible from Home.

Event details and activity details are secondary screens.

---

# PART C: SCREEN-BY-SCREEN DESIGN BRIEF

## 7. Screen 01: Splash screen

Purpose: Brand introduction and app initialization.

Elements:
- App logo.
- Days Tracker name.
- Warm ivory background.
- Minimal loading transition.

Avoid lengthy animations.

## 8. Screen 02: Onboarding

Three slides.

### Slide 1
Title: Never miss an important date.

Description: Keep track of birthdays, anniversaries, vacations and special moments.

### Slide 2
Title: Celebrate how far you've come.

Description: Track milestones and meaningful moments from your past.

### Slide 3
Title: Keep track of everyday activities.

Description: Know how long it has been since your last activity.

CTA:
- Get Started.
- Skip.

Onboarding should be skippable.

Do not request notification permission during onboarding. Ask when the user first configures a reminder.

## 9. Screen 03: Home dashboard

This is the most important screen.

### Header

- App title: My Days.
- Current date.
- Search icon.
- Sorting/filter settings icon.

### Summary statistics

Display three compact statistics:

- Upcoming events.
- Past milestones.
- Activities.

Statistics must reflect the currently stored data.

### Filter tabs

Horizontal scrollable or fixed tabs:

- All.
- Upcoming.
- Since.
- Activities.

Behaviour:
- All displays all item types.
- Upcoming displays future countdowns.
- Since displays past count-up events.
- Activities displays activity trackers.

Selected tab should have a filled background.

### Event cards

Use visually rich cards.

Each card contains:
- Icon or thumbnail.
- Event title.
- Tracking type label.
- Large counter.
- Supporting date.
- Favourite action.
- Overflow menu.

Countdown example:
"24 Days Left"

Count-up example:
"450 Days"

Activity example:
"12 Days Since"

Cards should use soft category colours, rounded corners and restrained shadows.

### Card actions

Tap card:
- Open detail screen.

Favourite:
- Toggle favourite.

Overflow menu:
- Edit.
- Duplicate.
- Archive.
- Delete.

Activity card:
- Include a quick Log Activity action.

### Floating action button

A prominent + button.

Tapping it opens a compact creation selector:
- Countdown.
- Since.
- Activity.

### Empty states

Provide different empty states for:
- No events.
- No upcoming events.
- No past events.
- No activities.

Each empty state should have a relevant message and creation CTA.

## 10. Screen 04: Create item

Use one reusable creation screen with a tracking-type selector.

Top selector:
- Countdown.
- Since.
- Activity.

### Common fields

- Name.
- Category.
- Date.
- Icon.
- Accent colour.
- Optional cover image.

### Countdown and Since fields

- Date picker.
- Recurrence toggle.
- Recurrence configuration.
- Reminder settings.
- Favourite toggle.

### Activity fields

- Activity name.
- Category.
- Icon.
- Colour.
- Last performed date.
- Optional target interval.
- Reminder settings.

### Visual requirements

- Single scrollable form.
- Clearly grouped sections.
- Save button anchored near the bottom.
- Optional fields collapsed into expandable sections.
- No mandatory cover image.

Do not force unnecessary multi-screen creation flows.

## 11. Screen 05: Event detail

Purpose: Make an individual event feel personal.

Layout:

1. Optional large cover image or coloured hero section.
2. Event icon.
3. Event title.
4. Large numerical counter.
5. Supporting date.
6. Duration breakdown.
7. Recurrence information.
8. Reminder information.
9. Edit action.
10. Share action.
11. Delete/archive menu.

For countdown events:
- Days remaining.
- Weeks remaining.
- Months and days.
- Optional progress percentage when a meaningful start date exists.

For count-up events:
- Days elapsed.
- Years, months and days.

Do not show negative countdowns after an event passes.

## 12. Screen 06: Activity detail

Elements:

- Activity title.
- Large days-since counter.
- Last performed date.
- Log Activity button.
- Target interval.
- Average interval.
- Activity history preview.
- Reminder settings.
- Edit action.

The Log Activity button must be the primary interaction.

### Logging interaction

Open a bottom sheet.

Fields:
- Occurrence date.
- Optional note.

Default date:
Today.

Actions:
- Save.
- Cancel.

After saving:
- Update latest occurrence.
- Recalculate the counter.
- Preserve previous records.
- Refresh the activity history.
- Update relevant widgets.

Prevent duplicate occurrences on the same date unless the product explicitly supports multiple daily occurrences. (V1 supports several logs per day, see DECISIONS.md)

## 13. Screen 07: Activity history

Display an ordered timeline.

Each record:
- Occurrence date.
- Optional note.
- Days since previous occurrence.

Newest occurrence first.

Allow:
- Editing.
- Deleting.
- Adding a historical occurrence.

Changes must recalculate activity statistics correctly.

## 14. Screen 08: Calendar

Monthly calendar.

Elements:
- Month and year header.
- Previous/next controls.
- Calendar grid.
- Event markers.
- Selected date.
- Selected-date event list.

Different marker styles for:
- Upcoming countdown events.
- Count-up milestones.
- Activity occurrences.

Interactions:
- Swipe between months.
- Tap a date.
- Tap an event to open details.

Do not turn this into a full scheduling calendar.

## 15. Screen 09: Search

Search across:
- Events.
- Activities.
- Categories.

Features:
- Instant local search.
- Clear search.
- Filter by tracking type.
- Empty results state.

## 16. Screen 10: Settings

Sections:

### Appearance
- Light mode.
- Dark mode.
- System default.

### Notifications
- Reminder preferences.
- Permission status.
- Notification controls.

### Widgets
- Available widget sizes.
- Customization guidance.

### Data
- Local data information.
- Clear all data with confirmation.

No mandatory login or cloud account.

### Premium
- Premium feature list.
- Purchase options.
- Restore purchases.

(V1: no Premium, see DECISIONS.md)

### About
- App version.
- Privacy policy.
- Terms.
- Support.

---

# PART D: WIDGET EXPERIENCE

## 17. Android widgets

Widgets are part of the V1 product.

### Small widget
One selected event.

### Medium widget
Two or three selected events.

### Large widget
Multiple selected events.

### Widget customization

- Choose tracked items.
- Background appearance.
- Light/dark presentation.
- Compact or detailed mode.

### Widget behaviour

- Refresh after activity logging.
- Refresh after event edits.
- Refresh after event creation/deletion.
- Update counters after date changes.
- Remain consistent with local app data.

Provide an appropriate configuration flow for selecting events.

Implement using native Android App Widgets rather than pretending that normal React Native components are widgets.

---

# PART E: DESIGN SYSTEM

## 18. Visual identity

Design direction: Premium + expressive.

The app should feel:
- Personal.
- Calm.
- Warm.
- Modern.
- Visually engaging.

Avoid:
- Excessive gradients.
- Overly playful cartoon graphics.
- Heavy shadows.
- Dense dashboards.
- Generic enterprise UI.

## 19. Colour tokens

Initial light palette:

| Token | Value |
|---|---|
| Primary | #263F3A |
| Background | #F7F4EF |
| Surface | #FFFFFF |
| Coral | #E8B9A7 |
| Lavender | #DAD2E7 |
| Sage | #DCE7DE |
| Text primary | #242624 |
| Text secondary | #92958F (see DECISIONS.md: #62655E for text) |

Dark palette should be designed separately.

Do not simply invert the light palette.

## 20. Typography

Use Inter.

Hierarchy:

- Large counter: 32–44sp.
- Screen heading: 24–28sp.
- Card title: 18–20sp.
- Body: 14–16sp.
- Supporting text: 12–14sp.

Use tabular numerals for counters to avoid visual shifting.

Respect Android font scaling and accessibility settings.

## 21. Spacing and shapes

Base spacing scale:
- 4dp.
- 8dp.
- 12dp.
- 16dp.
- 24dp.
- 32dp.

Corner radii:
- Cards: 20dp.
- Buttons: 14dp.
- Inputs: 12dp.
- Chips: Fully rounded.

Screen horizontal padding: 16dp.

Use consistent component spacing.

---

# PART F: TECHNICAL REQUIREMENTS

## 22. Architecture

React Native CLI + TypeScript. (Superseded: Expo SDK 58.)

Recommended libraries:
- React Navigation. (Expo Router, which is built on it.)
- Zustand.
- SQLite. (expo-sqlite.)
- Notifee.
- RevenueCat. (Not in V1.)

Use modular architecture.

Suggested separation:

- presentation/
- components/
- navigation/
- features/events/
- features/activities/
- features/calendar/
- features/settings/
- services/database/
- services/notifications/
- services/widgets/
- domain/calculations/
- theme/

## 23. Local data model

### Event

- id
- title
- type
- categoryId
- eventDate
- icon
- colour
- coverImageUri
- recurrenceRule
- reminderSettings
- isFavourite
- isArchived
- createdAt
- updatedAt

### Activity

- id
- title
- categoryId
- icon
- colour
- targetInterval
- reminderSettings
- isArchived
- createdAt
- updatedAt

### ActivityOccurrence

- id
- activityId
- occurrenceDate
- note
- createdAt
- updatedAt

### Category

- id
- name
- icon
- colour
- isCustom

### UserPreferences

- theme
- accentColour
- notificationPreferences
- widgetPreferences

Use stable IDs and database relationships.

Persist all user-created data locally.

## 24. Calculation engine

Keep date calculations separate from UI.

Rules:
- Use calendar-date arithmetic.
- Avoid timezone-induced date shifts.
- Support leap years.
- Support month-end recurrence.
- Correctly handle daylight-saving changes where applicable.
- Recalculate counters on app foreground and date changes.
- Do not store dynamic counter values as permanent data.

Use a consistent date-only representation for date-based events.

## 25. Notifications

- Schedule locally.
- Handle notification permission denial.
- Reconcile reminders after event changes.
- Cancel obsolete notifications.
- Handle device restarts.
- Avoid duplicate schedules.
- Support recurring reminders.

## 26. Offline behaviour

All primary functionality must work without an internet connection.

No account is required.

No cloud synchronization.

Local data must persist through app restarts and normal application updates.

---

# PART G: ACCEPTANCE CRITERIA

## 27. Core functionality

The V1 is acceptable when:

- Users can create countdowns.
- Users can create count-up events.
- Users can create activities.
- Users can configure recurrence.
- Users can create custom categories.
- Users can add optional photos.
- Users can log activity occurrences.
- Activity history persists.
- Calendar reflects tracked events.
- Search works offline.
- Reminders work reliably.
- Android widgets display selected counters.
- Light and dark themes work.
- Data survives app restarts.

## 28. Quality requirements

- No placeholder interactions.
- No fake widget previews presented as functioning widgets.
- No broken navigation.
- No accidental deletion.
- Confirmation for destructive actions.
- Proper loading, error and empty states.
- Accessible contrast.
- Smooth list scrolling.
- No loss of occurrence history.

---

# PART H: CLAUDE DESIGN INSTRUCTIONS

## 29. Implementation discipline

Claude must not independently reinterpret the product.

Before implementation:

1. Read this entire document.
2. Create a project structure proposal.
3. Identify dependencies.
4. Identify native Android requirements.
5. Identify unresolved technical constraints.
6. Present the proposed architecture.

Do not start implementing every screen immediately.

Build the application in reviewed phases.

## 30. Design discipline

The design must remain consistent across all screens.

- Reuse the design tokens.
- Reuse cards and form components.
- Maintain consistent navigation.
- Do not invent additional bottom navigation tabs.
- Do not introduce unapproved features.
- Do not replace rich cards with generic lists.
- Do not overload the home screen.
- Do not sacrifice usability for decoration.

## 31. Definition of done

A screen is complete only when:

- Its visual design matches the specification.
- Its interactions work.
- It handles empty and populated states.
- It supports light and dark themes.
- It handles relevant errors.
- It uses real persisted data.
- It has been tested on Android.

**Final product principle:**

Make the app feel effortless for users while keeping the underlying architecture reliable, extensible and maintainable.
