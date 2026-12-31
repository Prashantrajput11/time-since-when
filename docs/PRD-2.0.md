# Days Tracker 2.0 — Product Requirements Document

**Date:** 31 December 2026  
**Status:** Proposed implementation baseline; owner approval required for commercial settings and production release  
**Product:** Days Tracker / Day Counter: Countdown widget  
**Platform:** Android first  
**Audience:** Product owner, Claude Code, QA  
**Baseline:** v0.3.0, version code 5, as reported in `days-tracker-progress.md` (30 December 2026)

> **Release thesis:** Make every important day visible, meaningful and personal. Widget Studio is the flagship paid value. Onboarding helps users get to their first real counter; the paywall presents an optional upgrade. Neither is a reason to make the free utility worse.

## 1. Instructions to Claude Code

Read this document and the existing repository's instructions, current source, changelog, release documentation and test configuration before changing files. The supplied progress report is evidence of reported implementation, not a fresh repository inspection. Check every reported version, route, migration, native component and dependency against the actual checkout. Record discrepancies rather than assuming the project matches this document. Preserve uncommitted owner changes; do not overwrite them.

- Work in a dedicated feature branch (suggested: `feature/days-tracker-2.0`). Do not commit, push, publish an OTA, release an AAB, alter Play Console/RevenueCat products or change signing/configuration outside the repo without owner approval. Do not create live credentials; supply a setup checklist.
- Before coding, produce a short repository audit, dependency compatibility check, file-level plan, database/backup version plan and risk list. Use current scripts and names, not speculative filenames from this PRD.
- Implement milestones in order, with tests at each step; use existing abstractions and small, reviewable changes. Do not replace Expo Router, add Redux/Zustand, introduce a backend or rewrite the app.
- Maintain a progress checklist in `docs/DAYS_TRACKER_2_ROADMAP.md` (suggested path) including completed work, decisions, remaining work, test output, screenshots and blockers.
- Proposed IDs, paths, prices, copy and defaults in this document are requirements subject to the audit and owner approval where indicated. Any changed product decision must be documented with its reason. Do not quietly expand scope.
- Before release, provide an implementation report: changed files; architecture; migration results; free/legacy/Pro matrix; native and JS verification; billing sandbox evidence; actual device screenshots; release risks and rollback instructions. Clearly mark anything not tested.

## 2. Baseline and evidence

### 2.1 Reported existing functionality (preserve as regression requirements)

| Area | Reported current state |
| --- | --- |
| Core counters | Countdowns (one-off and recurring), since days, activities with occurrence history, target intervals, last-done state and average gaps. |
| Home | Next up, two-column calendar page grid, tabs, smart/alphabetical/newest sort, filters, search, favourites, archive, duplicate, one-tap activity logging and undo. Empty Home includes examples, six quick starts and returning-user restore. |
| Create/edit | Live card preview; 10 colours; Material icons; optional gallery cover photo; categories, date/repeat, reminders and favourite; discard confirmation. |
| Detail | Time breakdowns; activity stats and history with notes (200 characters); existing day/anniversary/100-day confetti. |
| Sharing | Countdown/since 1080 × 1350 PNG with app attribution or text; text fallback. Activities cannot currently be shared. |
| Calendar | Date-only upcoming, milestone, activity-log and due-date markers; week-start preference. |
| Ideas/categories | 18 ideas, 14 built-in categories, custom categories. No new health/medicine functionality permitted by existing project constraints. |
| Reminders | Local notifications, contextual permission prompt; planner caps 6 per item / 60 total / ~13 months ahead. No exact alarms. |
| Widgets | Native Android Jetpack Glance; one item, up to 3, list up to 8; selected items or Home order; phone/light/dark theme, paper/item/accent/transparent backgrounds, compact/detailed layout. Settings lists widgets and supports pinning where launcher allows. Existing style predates redesign. |
| Persistence | Local-first SQLite; no account required; optional Google Drive app-data backup, per-installation versioned JSON, restores merge last-edited records without deleting, includes photos; no live sync. |
| Design | Calendar pages, binder rings, coloured header, bold count; Bricolage Grotesque numbers/titles, DM Sans body; warm grey/light and espresso/dark palettes; haptics and reduced motion support. |
| Release | Android production; SDK 58, RN 0.88, React 19, TS, Expo Router/native tabs, React Compiler; Reanimated 4; EAS Update with native fingerprint; local Gradle signing. Exact installed versions need audit. |
| Tests | ~280 Jest tests plus Kotlin widget unit tests; reported lint/typecheck clean. |
| Missing | Dedicated onboarding, Premium, revenue SDK, analytics/crash reporting, Terms, Clear all data, new widget style. iOS lacks widgets/backup and is unreleased. |

### 2.2 Observed acquisition context

Earlier Play Console screenshot discussion: 574 device impressions, 12 device acquisitions, 8 first opens, 4 monthly active devices and 2 seven-day retained devices in the displayed report. The exact reporting window/cohort is not established here. 12/574 (~2.09%) and 8/12 (~66.7%) are aggregate ratios, **not** a store-listing visitor conversion metric or a reliable activation/retention cohort. The impressions trend suggests early discovery, not proven product-market fit.

### 2.3 Research synthesis (not direct competitor product testing)

Earlier competitor research identified Time Until, Countdown Time, Countdown Widget (Sunflowr), count.live, Quietdays and Dayswish as relevant examples. Store descriptions suggested recurring themes: widget/customization collections, photo and font customization, sometimes counter caps, and one-time upgrades. Some competitors monetize ads, sync or wallpaper; none of those is necessary for this release. Earlier pricing snapshots included CountDays ($2.99 monthly / $14.99 annual / $29.99 lifetime), Tillwhen ($1.99 lifetime), Tillglow ($6.99 lifetime), and Pretty Progress India (multiple prices including ₹99 monthly / ₹750 annual / ₹1,800 lifetime). These are historical research observations, not revalidated checkout prices, and may vary by country, date and offer. No live paywall, competitor retention, purchase conversion or revenue was independently established.

**Inference:** Differentiation should be meaningful visual customization across all three tracking modes, while keeping the current practical activity and reminder experience. Do not copy competitor interfaces/assets. Build original designs and use the existing calendar-page brand.

## 3. Product brief

### 3.1 Audience and jobs

| Persona | Job to be done | Pro appeal |
| --- | --- | --- |
| Anticipation | See time until a vacation, exam, birthday, launch or rent due | Ticket, flip, visual countdowns |
| Memory | Mark relationship dates, new jobs and personal milestones | Photo widget, typography, share cards |
| Practical | Remember when a routine was last done and when it is due | Clear activity widget, customizable layouts, unlimited tracking |

### 3.2 Goals

- Increase the fraction of new launches that create or restore a real counter, without requiring an account or payment.
- Deliver persistent value via a working Android launcher widget, not just an in-app preview.
- Generate the first monetization data with genuine paid visual value and contextual upgrades.
- Preserve existing users' data, workflows, old widgets and unlimited-counter rights.
- Keep basic tracking, reminders, backups and all free functionality available during network or billing outages.

### 3.3 Non-goals

No hard paywall, ads, weekly/monthly plans at launch, cloud backend, mandatory Google authentication, live sync, iOS launch, web launch, icon replacement, full UI redesign, medication/health suggestions, exact alarms, activity sharing, advanced activity insights or live wallpapers for 2.0. Do not add a new reminders quota, alter existing scheduling semantics or make calendar history paid. Defer new milestone animation functionality (preserve existing confetti). Consider these only as separate follow-up decisions.

### 3.4 Success criteria

Ship only when all P0 acceptance criteria pass. For the first 30 days, establish baselines rather than promising conversion. Proposed exploratory targets (not launch blockers): 60% of measurable first-open cohort creates/restores a counter within 24 hours; 20% of activated users confirm adding a widget within seven days; 1–3% of measurable new installs purchase within 30 days; improve D7 retention versus comparable pre-release cohorts without increasing crashes. With tiny cohorts, present counts alongside rates; avoid conclusions from a handful of users. Include analytics consent coverage; do not extrapolate it to everyone. Revenue from annual initial sales and renewals is distinct from lifetime sales.

## 4. Commercial model (proposed)

### 4.1 Access rules

| Capability | New free | Legacy free | Active Pro |
| --- | --- | --- | --- |
| Active counters total (countdown + since + activity) | 5 | Unlimited | Unlimited |
| Create/edit/log, category, favourite, archive, search, calendar | Yes | Yes | Yes |
| Existing reminders, repeats, all old themes/accents, colours, icons, photos and existing card style | Yes | Yes | Yes |
| Google Drive backup/restore | Yes | Yes | Yes |
| Legacy widget styles/options/sizes | Yes | Yes | Yes |
| Calendar Classic, Minimal (new designs) | Yes | Yes | Yes |
| Retro Flip, Orbit, Memories, Ticket, Digital LCD, Journey | Preview only | Preview only | Save and apply |
| Premium card styles, premium share templates, new exclusive widget palettes/fonts | Preview only | Preview only | Save and apply |
| Current text/default PNG sharing (with app attribution) | Yes | Yes | Yes |
| Optional no attribution on PNG | No | No | Yes |
| Ads | None | None | None |

Legacy is a counter-limit exemption, **not** a Pro entitlement. All users still have an unlimited ability to log activities, edit existing records and view history. Count only non-archived live entities: an active completed countdown still counts until archived or deleted; recurring occurrences and activity logs are not extra counters. This predictable rule avoids dynamic quota changes at midnight. Restore and merge are never blocked by the quota.

### 4.2 Gate placement and behavior

Create, duplicate and unarchive each propose a +1 change to active entity count. At >=5 on new-free installations, block only that increase. Re-check atomically immediately before durable commit (not merely on button press); use a shared policy and a serialized DB transaction or equivalent. Concurrent creates must not bypass the limit. Display "You can track 5 active days for free. Archive one or unlock unlimited days." Offer manage/archive and optional Pro. Don't mutate the draft before a successful commit or count abandoned drafts. Editing, resetting, changing date, switching categories, logging, archiving, deleting and export/backup remain permitted. Import/restore may exceed five; preserve everything and disable further increases until user voluntarily reduces active count below five or obtains Pro. A lapsed subscriber with 30 items must retain all 30 and maintain/edit them indefinitely.

| Entry point | Behavior |
| --- | --- |
| End of onboarding | Show dismissible introduction to Pro once after real first value (eligible new installation only). |
| Premium widget/card/font/palette/share template | Free user may preview; gate only Apply/Save/Pin/Export. Show relevant benefit in paywall. |
| Sixth active counter | Show limit explanation and manage existing days path; optional paywall. |
| Settings | Pro/Manage subscription/Restore purchases row; no automatic popup. |
| App resume, opening existing counter, routine logging | Never automatically show paywall. |

If a gate was opened from a specific action, remember a minimal in-memory pending action; after verified purchase, return to its still-valid screen and enable Apply/Create. Never silently commit an abandoned draft or trigger a pin/share after navigation changed; require explicit confirmation. Dismissing keeps the draft and returns to the original screen. A purchase cancellation is not an error.

### 4.3 Pricing and store products (owner to approve)

| Offer | US starting price | India starting price | Product |
| --- | ---: | ---: | --- |
| Annual | $9.99/year | ₹499/year | Auto-renewing subscription |
| Lifetime | $14.99 one time | ₹799 one time | Durable non-consumable purchase, not a subscription |

Proposed conceptual IDs: entitlement `pro`, offering `default`, annual product `days_pro_annual` with an annual base plan, lifetime product `days_pro_lifetime`. Confirm syntax, base-plan identifiers, product mappings and package names against actual Play/RevenueCat console and SDK. Do not silently hard-code IDs that differ. No free trial or introductory offer initially. Lifetime includes the 2.0 Pro tier and future improvements to that tier; do not imply unlimited future unrelated products. Default selection: lifetime when both available, label "One-time purchase"; annual choice accessible with explicit renewal terms. No fabricated discount, countdown, old price or "best value" claim based on unavailable prices. If lifetime unlocked, don't upsell annual. If annual is active, show current plan/manage subscription; do not offer lifetime upgrade without approved handling of concurrent subscription charges. Exact geographic price and tax settings are owner approval items, not client constants. Always display localized store-returned formatted price and period; handle one/both unavailable plans, currency, price changes and long labels. Do not fall back to these USD/INR examples in production paywall.

## 5. Existing-user protection and migration

### 5.1 Classification

Grandfather an installation that demonstrably ran the pre-2.0 app, even if it had zero counters; distinguish update from fresh install using robust persisted evidence that existed before the cutoff. **Audit before implementing:** determine whether pre-release DB file/schema, app preference/build markers or equivalent trustworthy signals are available before first new DB initialization. Do not use device install time alone; do not classify a new DB automatically initialized by v2 as legacy. Take a one-time classification before migrations/new default writes. Store an immutable local `legacyUnlimited` flag with a classification version (conceptual names) and classification outcome; transactional/idempotent. If ambiguity cannot be resolved reliably, favor preserving access (allow unlimited as a compatibility outcome) and document scope; don't infer entitlement from user clock or arbitrary event timestamps. Test on genuinely installed v0.3.0 APK and earlier supported versions, including empty old DB and a new install.

### 5.2 Restore/reinstallation

No app account, so cannot guarantee grandfathering across uninstall or device changes without durable evidence. Preserve the flag in versioned Drive backup metadata if already classified; merge true as true (never revoke existing true). A genuine pre-2.0 backup can restore legacy eligibility when its existing version metadata supports that determination; audit available format and use a conservative compatibility policy for older recognized backups. Do not trust event dates; restore records regardless of eligibility. Existing legacy rights are separate from payment; no purchase entitlement in Drive JSON. Honest UX: if historic rights are lost without old local data/backup, offer support, not fabricated account detection. Owner to approve this limitation. If no reliable way to distinguish legacy installs, **ship unlimited free counters for all initially** rather than risk stripping existing rights, then reconsider a future prospective cohort marker.

### 5.3 Data preservation

Use additive SQLite changes and increment `PRAGMA user_version` via new migrations; never edit shipped migrations. Keep all identifiers, date-only data, photo URIs/files, reminders, logs, old widget styles and config keys. Migrate in a transaction, preserve original files for recovery if existing approach supports it, never destructive reset after failure. Repeated launch and OTA retry must not duplicate rows or remigrate. Default style for existing items = existing classic card; default widget style missing = existing legacy renderer. Old widget receiver/provider IDs and appWidgetIds survive update. Unknown enum/style -> safe legacy/free fallback, not crash. On migration failure, show safe retry/support UI without overwriting DB. Add backup format changes with old-version read/defaults, forward compatibility policy, metadata and any required photo assets. Preserve merge semantics; do not treat restore as a paid export. Add an explicit test for new backup -> current app and old backup -> new app; do not claim older binaries understand new fields. Document schema changes and rollback compatibility before rollout.

## 6. Onboarding requirements (P0)

Five steps; optional and resumable; no unnecessary survey. Use existing calendar-page style, theme tokens, Bricolage Grotesque/DM Sans, haptics only where meaningful. Respect screen readers, font scaling, system dark mode, reduced motion and back navigation. Do not request notifications, Google login, gallery or analytics permissions on startup just to continue. Restore is visible from first step; Skip/Continue free always available. No medical/sobriety/medication suggestions.

| Step | Content / action | Acceptance | 
| --- | --- | --- |
| 1 Welcome | "Every day has a story." Show original calendar-page examples for countdown, since and activity; Continue, Skip, Restore my days. | Existing installs skip; no sample records written, not gated by network. |
| 2 Intent | "What would you like to track?" Choose Upcoming event / Meaningful date / Routine or Skip. Quick starts such as Birthday, Trip, Rent, Together, Haircut, Water plants. | Selection maps to existing form/idea; no sensitive analytics or required survey. |
| 3 First counter | Reuse current create form with prefill, live preview and type-appropriate date/defaults. Save explicit; allow skip/back. | Valid data, one actual DB record maximum per submit, normal event validation; after success capture real item ID. Skip creates nothing and routes to familiar empty Home; no misleading sample/date. |
| 4 Widget demo | Preview actual created/restored item with Calendar Classic/Minimal; optional "Add to home screen" or Later. If no item, route Home (no optional paywall in that path). | Preview reflects actual type/state/date; no required pin; unsupported launcher gets instructions; cancellation nonfatal. |
| 5 Paywall | "Make every day uniquely yours." Show original widget gallery and localized plans. Close/Continue free from first frame. | Onboarding completes after close/success; offer failures route to Home, no lock or data loss. |

Restore from welcome uses existing Google Drive flow; on success with at least one item, route Home and mark onboarding complete (optional widget discoverability there), not mandatory upsell. Cancellation/no backup stays in onboarding, with Skip. Older users get optional one-time "Meet Widget Studio" card in Home/Settings, dismiss permanently; no blocking overlay or automatic paywall. New restore of old backup recalculates legacy policy transactionally before enforcing cap.

Persist a versioned onboarding state: not started / in progress with step + saved item reference / completed / skipped. Store locally (not private content in analytics). Mark completed on terminal path, including skip and paywall dismissal; no repeated paywall on restart. A crash after Create but before next step must not duplicate first item; use durable creation marker or transaction with onboarding progress. Handle process death at each step, rotation, device back, unavailable offer, deleted saved item, returning from launcher pin UI and offline startup. Onboarding privacy respects optional analytics decision (see §10). Existing empty Home remains natural fallback.

### Screen/navigation map (conceptual; map to actual Expo Router)

- Root bootstrap: DB/classify/migrate → existing Home or onboarding. Entitlement fetch independently; do not block Home on SDK/network.
- Onboarding wizard → existing create form (mode = onboarding) → widget demo → optional Pro modal → Home (not a new nested duplicate router).
- Settings → Widget Studio / Home screen widgets → selection → design gallery → preview/config → pin or update.
- Item detail → existing Look/editor with premium style picker; sharing sheet → template picker.
- Settings → Days Tracker Pro → current entitlement/upgrade → restore/manage → support/terms/privacy.

Handle incoming reminder/widget deep links during bootstrap: go to intended existing item once DB ready; if new user with valid restored data, do not lose link behind onboarding. Missing item routes Home with helpful feedback. Back closes modal and preserves navigation stack. No route requires network for free flows.

## 7. Widget Studio (P0 flagship)

### 7.1 UX

Entry points: Settings → Home screen widgets, item detail → Add widget, onboarding widget demo, Android launcher widget configuration Activity. Gallery shows all eight new designs with truthful Free/Pro labels, plus existing legacy styles under "Classic layouts". Show meaningful previews in the chosen event's context; allow inspecting and editing premium customization without saving it. No fake pin success. Design preview, actual widget and typography must reflect size, light/dark mode, input data, date and states consistently. Screen includes item selection/auto order, size, design, options, preview and Add/Apply. Existing widget editing supports reconfiguration by widget ID. Native launcher config must enforce same rules even when JS has never loaded; native premium selection may deep-link to the React paywall and return for explicit apply, or provide a free fallback. If preview unavailable for a chosen layout, explain why and offer compatible design, not broken output.

### 7.2 Design specifications

Eight **new design IDs**, with legacy IDs preserved separately. New designs P0 for the flagship release. These are original concepts, not pixel copies of competition; owner reviews actual screenshots before release. Palette examples describe intent; use theme tokens/accessible palettes rather than hard-coded screen colours.

| ID / tier | Visual specification | Date/semantic rules | Size adaptation |
| --- | --- | --- | --- |
| calendar_classic / Free | Tear-off page, two binder rings, coloured header, bold count, clear direction and title; aligns with 2026 redesign | Countdown header target date; since start date; activity due/last-done state | Full single; compact stacked list rows preserve header colour, digits/title |
| minimal / Free | Editorial large left-aligned numeral, simple rule and generous negative space, no ornament | Explicit days left/since/ago/due; readable settled state | Full single and simplified stacked rows |
| retro_flip / Pro | Dark split-flap tile halves, separated digits, subtle seams, static mechanical aesthetic; optional cream variant | Auto-fit 1–6+ digits; no arbitrary zero padding on non-digital labels; static Today/Done/status fallback | Single hero; compact flip digits where feasible, otherwise row without decorative seam |
| orbit / Pro | Circular progress track, center count/status, title below; original geometric design | Countdown needs valid baseline; activity uses elapsed/target; since without target shows neutral non-progress ring. No fake percentages | Full single; mini ring + label in compact rows if supported |
| memories / Pro | Edge-to-edge local photo with legibility gradient and large contrasting counter, photo crop selector where feasible | Uses existing item cover or widget-specific local reference only if supported; safe neutral default if absent; no cloud asset required | Full single; photo thumbnail + text on lists; no huge image per row |
| ticket / Pro | Perforation/tear line, serial-like decorative barcode motif (non-scannable, no encoded private data), bold day number | Use generic/event-appropriate header rather than forcing "Boarding pass" for birthdays or routines | Single ticket; compact coupon-like row, omit decoration for narrow size |
| digital_lcd / Pro | Original segmented/monospace digit appearance, dark green or amber LCD palette, restrained frame, label | Fit long counts, real status text; never require second-by-second ticking | Single and compact digital row |
| journey / Pro | Dot-grid or blocks communicating actual elapsed progress; direction label and remaining number | Bounded, normalized grid with explicit legend; no progress baseline -> neutral decorative/chronological motif with no implied %. | Full grid single item; short strip/label on compact rows |

### 7.3 Data & progress rules

All days/status are computed from dates with existing domain rules. Never store derived number of days in SQLite, snapshot or analytics. Reuse pure TS and mirrored Kotlin date calculations; add common language-independent fixtures for parity. Countdown one-off: future = days left, target = Today, past = Done + N days ago. Recurrences: existing repeat semantics and end date; no invented recurrence occurrence history. Since: use actual past/start date and existing validation, no assumed target. Activity: last log + optional interval; not done yet / due today / overdue / due in; retain ability to display actual no-target state. Never turn overdue into a negative countdown. For Orbit/Journey only, define progress from elapsed days over valid positive interval, clamped [0,1]; for countdown use a date-only user-selected start (suggested optional widget progress start, otherwise existing valid creation local date if audit proves stable semantics; no fallback synthetic start), to effective next target for one-off; recurring countdown uses actual prior occurrence if deterministically computable, else neutral. Activity uses last occurrence and existing next due date; target unknown/invalid/no logs -> no ratio. For since, support neutral state only until an explicit meaningful target exists in future product scope. Show terminal completion at 100% only where valid interval established. For Journey use fixed grid (e.g. 48 cells), fill based on real fraction and label actual count; don't imply one dot equals one day unless it does. Handle leap days, Feb 29 recurrence, month-end targets, DST, timezone change, midnight, long titles and 0/1/99/100/9999+ values. Match current date-only rules rather than guessing how existing month/year handling works.

### 7.4 Native implementation

Use existing `modules/days-widgets/` Kotlin/Glance and Compose configuration Activity. Native widget host is not the React tree; do not rely on JS component state, Reanimated, live timers, webviews or a running React bridge. Android launcher presentation is static snapshot-based, not animated. Verify supported Glance version/layout capabilities; use supported primitive layouts or bounded bitmap rendering for the complex ring/photo/segment motifs only where necessary. Keep labels accessible and retain clickable real view areas; avoid giant bitmaps, frequent rendering and full-size photos. Scale/crop native photos to widget size, cache locally with correct invalidation, and avoid exposing raw absolute paths to external apps. No network required for render. Preserve existing midnight/update infrastructure; use supported inexact scheduling (no exact-alarm permission). OS/launcher/Doze may delay updates; correct on next permitted update. Test actual midnight update without app run under supported conditions and best-effort catch-up after force-stop/reboot/timezone/clock changes; never promise exact background timing.

Retain all 3 existing size families (1, up to 3, up to 8). P0 full design fidelity for single-item widgets; multi-item designs use distinct adaptive compact variants. If particular host size cannot convey a design legibly, disable unsupported combination with clear reason and keep legacy layout, rather than silently saving a different paid design. Legacy list behavior always works. Resizes adapt safely. Every active bound widget has independently scoped config; auto-order output respects Home's current ordering and archived/deleted state. If selected item deleted/archived, show placeholder or choose next item as appropriate to existing selection semantics, never private stale content. Tap actual item opens correct route from cold/warm state. No launcher guarantees for pin, preview fidelity, rounded corners or widget host scaling; test Pixel + at least one materially different OEM/launcher if available and report missing coverage.

**Proposed storage contract (adapt to existing bridge, no duplicate DB):**

- Widget config per appWidgetId: schema version, stable style ID, existing selection mode/list IDs, layout, theme, background, optional palette/font/photo crop/progress start where supported, last-updated metadata. Preserve original config and selections.
- Shared snapshot: schemaVersion, date-only raw item/occurrence/due inputs per existing Kotlin logic, title/appearance fields required for local render, plus safe minimal cached rights verdict (status, validated timestamp, expiration if relevant, version). Keep private widget snapshots app-private; never transmit to analytics. Never include raw purchase tokens or identity credentials.
- JS central gate validates saves; Kotlin native config checks cached rights and same style registry. Keep one canonical style/tier contract with generated/shared fixture or parity tests across languages; fail safe on unknown style. Rendering must adapt if cached Pro expires even if JS does not run; reads of valid lifetime/grace state follow §9. Store preferred paid style separately from effective fallback so reactivation restores the chosen style. If policy changes on refresh, republish snapshot and update all active widget instances.
- Never delete widgets or erase config on lapse. Render Calendar Classic or legacy style with actual counter data; keep optional subtle in-app upgrade messaging, not a launcher-sized advertisement. Old legacy widgets always render as before. A paid preferred style restored from backup on free device remains preserved but displays free effective style. Widget binding IDs are device-local and not restored across devices; item-level style preferences/assets can be backed up. Don't back up raw appWidgetIds or entitlement cache.
- Launcher configure starts canceled and returns success only once valid configuration is persisted and an update requested. Distinguish pin request accepted vs launcher confirmation vs actual configured widget; don't infer add metric from preview. Handle unsupported pin, canceled Activity, widget deletion cleanup, deep link return, interrupted save, permission-denied photo and multiple widgets on different items.

### 7.5 Widget acceptance criteria

- All original widget sizes, modes, options and installed widgets survive an in-place upgrade.
- All eight styles demonstrably render in a real launcher; two free can be applied offline; six paid can be previewed free, cannot be applied free via either UI or deep link, and apply with a verified Pro state.
- Show actual screenshots for each style, light/dark where supported, 1/3/8 variants or documented unsupported cases, all three counter types and edge states.
- Native render is correct after app process is killed normally, reboot, date changes and item edits; test delayed catch-up separately; no excessive battery work/ANRs.
- Counts and labels agree with TS on fixture matrix. Invalid or incompatible snapshots produce a usable fallback with no crash and no disclosure outside the user's chosen home screen.
- Expired/refunded annual/lifetime entitlement updates effective visuals on next available refresh; user data remains visible. Reactivation restores preferences. No false purchase prompt for basic widgets.

## 8. Premium card customization and sharing (P1, planned for same release after P0)

Keep existing calendar card and all previously included customization free. Extend current Look sheet with previewable, original optional premium styles: Editorial (large type with ruled line), Film Frame (photo/contrast with dated caption), and Paper Collage (layered paper texture, not a copy of another app). Owner reviews actual concepts. Proposed 3 card styles, 3 coordinated share template styles (existing default remains free), at least 3 new widget palettes and 2 distinct bundled/font treatments if compatible with native rendering and license. Exact style IDs stable. Do not misrepresent system fonts as custom loaded fonts. Audit licenses/assets and APK size. If native custom fonts impractical, use distinct supported type treatments and disclose. Keep one clear style chooser, not a second form copy.

For countdown/since sharing, reuse view-shot + expo-sharing; preview free default PNG, premium templates and optional remove attribution only for Pro. Text sharing remains free for all; do not add new attribution to previously unbranded text. Actual export must match selected template, 1080 × 1350, contain correct counter/date/title, correct contrast and photo, no clipped long text, local generation, existing text fallback on failure. Preview-only premium export blocked at actual export operation (not simply UI). No hidden local network upload. Avoid caching personal images in logs; clean temporary images according to existing sharing lifecycle. Existing activity sharing is out of scope. A missing photo uses safe fallback. For lapsed Pro, keep stored choice but use free effective style in Home/detail/editor and sharing; allow explicit free style switch without upgrade, preserve actual item data. Add style fields to DB/backup only as necessary; older backups default to current existing style. Acceptance: existing users can still create all old cards and share default PNG; premium preview blocked on free save/export; valid Pro can create/export; lapse and restore retain preferences and facts.

## 9. Billing and entitlement architecture (P0)

### 9.1 Integration

Keep Expo/RN stack and local Gradle process. Audit compatibility of chosen `react-native-purchases` version with Expo SDK/RN architecture and Google Play Billing requirements; verify release build, R8 and native fingerprint updates. Use a custom React Native paywall so it matches app design; RevenueCat SDK handles products, purchase and restore. Do not add another purchase SDK or backend. Configure RevenueCat Android app with existing `com.prashantdev11.daystracker`; one Pro entitlement maps to annual and lifetime products. Public SDK key via existing environment/config conventions; secret API/service-account credentials never in repo/client logs, backups or analytics. Keep Google Drive identity independent of billing; default anonymous RevenueCat ID (no email, Google account token or counter content). Audit RC anonymous transfer configuration; recommended restore behavior supports same Play account across reinstall/new phone, verify actual dashboard behavior and ownership; don't claim Google Drive restore grants Pro. Durable lifetime must be configured as non-consumable/not consumed; test reinstall and restore on configured billing SDK. Avoid new app identity dependencies. Store account association and anonymous restore limitations should be explained in support copy.

Suggested modules (match repository patterns):
- `src/features/pro/`: pure access policy, entitlement store/hooks, paywall + UI adapters, tests.
- `src/services/purchases/` or existing service layout: configure once, fetch offerings, getCustomerInfo, install/uninstall customer-info update listener, restore/purchase/manage links, error mapping; initialization isolated from database startup.
- `src/features/onboarding/` and `src/features/widgets/`: consume one policy, no independent hard-coded paid IDs.
- Extend existing native widget bridge to persist minimized trusted SDK-derived access snapshot for background rendering; never purchase in Kotlin widget renderer.
- Dedicated analytics/crash wrapper, injectable no-op for development/testing.

Suggested domain contract (illustrative; adapt exact SDK types):

```ts
type AccessState =
  | { kind: 'unknown' }                 // no valid cached verdict yet
  | { kind: 'free' }                    // validated no active entitlement
  | { kind: 'proLifetime'; validatedAt: number }
  | { kind: 'proAnnual'; validatedAt: number; expiresAt: number }
  | { kind: 'proGrace'; validatedAt: number; graceUntil: number };
type AccessContext = { access: AccessState; legacyUnlimited: boolean; activeCount: number };
// Central selectors: canIncreaseActiveCount, canApplyDesign,
// canExportShareTemplate, effectiveStyle, canRemoveAttribution.
// Only adapter-derived entitlement can transition to Pro; never infer from payment UI.
```

### 9.2 Offline and lifecycle policy

- Launch DB and free app immediately while SDK initializes. Configure once per runtime, handle SDK exception and unsupported preview builds gracefully. Network failure ≠ confirmed free. Fetch cached CustomerInfo first when available, refresh foreground/purchase/restore and before gated operations with sensible throttling; subscribe to customer updates, clean up. Use SDK documented behaviors, not private SDK fields. Only active mapped entitlement / documented verification yields Pro; never optimistically unlock on pressing purchase button, receipt pending, local boolean or fake test status.
- Proposed offline policy for owner approval: honor previously verified lifetime entitlement offline until a successful authoritative revocation/refund result; accept tradeoff that indefinitely offline devices won't see refund. Annual valid until known expiration, plus a bounded 72-hour offline grace from expiry solely when last known annual was active and network/revalidation unavailable (not when fresh authority confirms inactive/revoked). Honor actual verified store grace/renewal semantics first. At startup without trustworthy timestamp/expiry, don't invent one; use documented SDK state or show unknown with basic functionality and restore guidance. No indefinite offline annual access; local wall-clock manipulation is not robust DRM; avoid extending known grace repeatedly; if time rollback detected, require authoritative refresh for new paid actions, keep data safe. Document exact policy after SDK audit and obtain owner approval if adjusted.
- Treat a temporary renewal boundary per SDK/store documented behavior; do not conflate explicit inactive/refund with transient failure, and do not silently override verified revocation. Native widget gate computes same effective expiry/grace using cached validated timestamps; if fresh refresh is unavailable after lapse, fallback free. Existing widget can be delayed by OS scheduling; when app resumes/purchase changes, force refresh permitted by launcher.
- Fresh offline install: unknown/free UX, can use all basic features and free cap; no fabricated premium SKU, no required sign-in, no crash. Offline cached active Pro: apply and render supported premium style. Offerings failure does not revoke Pro. If airplane mode and no cached pricing, upgrade entry shows "Connect to the internet to see plans" with Retry and Continue free.
- After verified inactive, keep >5 items and data; gate only count increases. Premium visual preferences remain stored; fallback effective visuals. Active lifetime beats annual if both somehow exist; explain manage current subscription in Settings if overlapping.
- Restore explicit button in paywall and Settings uses store/SDK restore, handles no purchase, pending, offline, wrong store account, transfer/store account mismatch, success and failure with actionable messages. Restore does not touch SQLite data. Google backup restore remains separate. One restore/purchase at a time; no duplicated events on retries. Purchases survive reinstallation when restored via supported store/account behavior; verify rather than assume.

### 9.3 Paywall UX & outcomes

Full-screen/modal matching calendar desk identity; dismiss control plus "Continue free" visible and accessible immediately, Android Back equivalent. Header: "Make every day uniquely yours" and small carousel/gallery of actual widget previews (no dummy unlocked taps). Source-specific hero for widget/style/limit. Three benefit lines: all widget designs, unlimited active counters (do not exaggerate to legacy users; use relevant styles), premium card/share customization. Only market features actually shipped via release feature flags. Plans with radio semantics, accessible selection, recurring period and store localized price; lifetime explicitly one-time. Annual text: "Renews each year unless canceled. Manage or cancel in Google Play." CTA matches chosen plan ("Unlock lifetime Pro" / "Subscribe annually"); disable while pending. Footer restore, Terms, Privacy and annual manage link where appropriate; all links verified. No false urgency, timed close, hidden dismiss, trial claim, savings claim without computed comparable price, double charge, misleading purchase state.

| SDK outcome | UX |
| --- | --- |
| Loading | Skeleton plan area, dismiss active, no purchase until real package identified |
| Product unavailable | Other available plan or connect/retry; no false default price |
| User cancels | Return to paywall/source with no error alarm |
| Pending incl. delayed payment | Show pending confirmation; no paid unlock until verified active |
| Verified active | Show success, refresh effective rights/widgets, return to context |
| Transaction success but entitlement absent | "Checking your purchase"; refresh/restore/support, do not charge again blindly |
| Error/network/store unavailable | Non-destructive retry, restore and free path |
| Duplicate tap | Disabled/in-flight guard; exactly one native purchase |
| Restore no active | Friendly no-purchase message, suggest correct Play account/support |
| Launch as active Pro | Skip onboarding offer; Pro status, manage/restore links instead of upsell |

Acceptance: billing sandbox demonstrates annual/lifetime, localized real prices, verify pending/canceled/failed purchases, duplicate suppression, expiry/refund and restore with real test store build. No purchase in Expo Go or unsupported preview unless mocked; clearly label mock behavior and never ship test bypass.

## 10. Analytics, crash reporting and privacy (P0)

Keep local-first promise: counter content is stored on device / optional personal Drive. RevenueCat sends purchase/account identifiers required for billing; independent of optional diagnostic telemetry. Proposed provider: Firebase Analytics + Crashlytics **only if** current Expo/native compatibility, consent/privacy behavior, package size, R8 and data collection review acceptable; otherwise choose a minimal supported alternative and document, or ship no-op telemetry until owner approves. No advertising ID use, ad personalization, new tracking SDKs beyond approved providers, third-party analytics account linking, user properties that reveal private habits/health/relationship, counter titles, dates, categories/idea titles, notes, photos, widget labels/IDs, Google tokens, email, precise location, backup contents, raw receipt IDs or free-text exceptions. Avoid putting user input in crash messages/log breadcrumbs. Disable optional SDK collection by default until clear opt-in; implement Settings → Privacy analytics/crash toggle(s), honoring disable on startup including SDK auto-init config; opt-out stops future events and clears queued telemetry where SDK supports it; document limitations. Crash reports may be sent only with applicable consent and sanitization. No blocking onboarding consent prompt; present unobtrusive optional setting and explain what is collected. Owner approves choice before adding dependency/native build. Billing essential processing and its privacy disclosure remain separate. Review applicable legal/policy obligations with current official docs before release; this PRD is not legal advice.

### 10.1 Event schema (approved low-cardinality allowlist)

Every event has schema/version and standard provider-managed app version/platform; no custom persistent identity beyond SDK defaults. Use coarse screen/source/type, stable style/product enumerations, boolean/result codes. Never send IDs of user-generated items, dates, dates of birth or arbitrary text. Keep analytics calls non-blocking, failure-safe, disabled in tests/dev or dedicated test property. Central wrapper validates allowed fields, strips unknowns and normalizes errors. Avoid double-counting from React re-render or app resume.

| Name | Trigger / allowed metadata |
| --- | --- |
| onboarding_started | First wizard entry once, flow_version |
| onboarding_step_completed | Explicit forward completion once per step, step enum, flow_version |
| onboarding_skipped | Explicit exit, step enum |
| onboarding_completed | Terminal completion, path enum (created/restored/skipped) |
| first_counter_created | First committed real creation per install, source enum, type enum |
| first_counter_restored | First successful nonempty restore per install; not created event |
| counter_created | Durable create/duplicate, type enum, source enum |
| widget_studio_viewed | Screen impression once per navigation, source enum |
| widget_previewed | Explicit design choice, style_id, size_family (dedupe repeated taps) |
| widget_pin_requested | Request handed to system, style_id, size_family |
| widget_added | Confirmed persisted/configured launcher widget once per instance; style_id, size_family; if cannot reliably confirm, omit metric and distinguish request |
| premium_feature_tapped | Explicit gated Apply/Create/Export, feature enum, source enum |
| paywall_viewed | Visible once per modal session after presentation, source enum |
| paywall_dismissed | Explicit close/back, source enum, reason enum |
| purchase_started | SDK purchase invocation, plan enum, source enum |
| purchase_completed | Verified entitlement transition after user purchase, plan enum; dedupe stable transaction internally without uploading raw identifiers |
| purchase_failed | Noncancel failure, bounded error enum |
| purchase_canceled | User canceled |
| restore_completed | purchase restore outcome enum (active/no purchase/error) |
| activity_logged | Committed occurrence, no title/date/notes/target; don't emit again if DB reload |
| session/first_open | Prefer provider definitions and consent-aware coverage; no redundant bespoke events without audit |

RevenueCat/Play revenue reports are authoritative for transactions/refunds/renewals; optional analytics is directional behavioral funnel, not accounting. Don't re-emit purchase_completed for refresh, refund, app open or restore. "Paywall conversion" = unique purchasers attributable to eligible paywall sessions/users divided by corresponding exposures with specified window; do not mix transaction count with user count. Track paywall→purchase-start→verified conversion and per-source results; distinguish cohort denominator and time zone. Activation = first committed create or nonempty restore within 24h of measurable first launch (count each install once). Widget activation = confirmed add within seven days of activated cohort. D1/D7 = return on corresponding day using provider definitions. Track Play Console visitor→acquisition conversion separately from impressions, Android vitals crashes/ANRs/slow frames, refunds, revenue separated by plan/market, review feedback and opt-in rate. With low volume prioritize qualitative feedback and correctness; do not A/B test pricing before meaningful traffic.

### 10.2 Privacy and Settings

Add Terms and Pro help links; owner supplies/reviews public URLs, subscription terms, cancellation/refund support contact and privacy policy covering billing/diagnostics. Update Google Play Data safety and declarations accurately before production. Add "What's backed up" explanation in Account if feasible (items/logs/categories/settings/photos, not purchase rights; optional backup date), not required for Pro. Clear all data remains separate follow-up: no destructive delete by surprise; existing delete-backup flow unchanged. Ensure policy links available via web or local explanatory fallback if offline, no link to fabricated URL. Document explicitly that optional analytics traffic is distinct from local-first operation.

## 11. Technical quality and edge cases

### 11.1 Architectural guardrails

- Existing calculations under `src/domain/calculations/` are sole TS source of date truth; Kotlin independently mirrors with fixtures. Existing DB hooks as reactive source; do not add state library just for small entitlement/onboarding state. Keep screen-only `src/app`, feature/service separation, theme tokens and existing local Expo modules.
- Keep reminder planner/reconciler and limits intact; new creates use existing transaction + side-effect pathways. Failure to schedule or update widget must not duplicate or undo an otherwise durable item unexpectedly; follow existing safety pattern. No new permissions except SDK-required audited manifest entries. Maintain blocked camera/mic/overlay and no exact alarms per source report.
- Preserve package, Play upload/signing workflow and Google client mappings. No native SDK via old OTA runtime; native fingerprint change means new signed Play binary. Do not assume older app can downgrade after DB migration. Check Expo update config/runtimes for current branch.
- Startup performance: baseline p50/p90 cold start and Home with 0/10/100/500 items on representative Android device; billing/init nonblocking; no >10% median startup regression target absent justification; consider virtualization only if measured bottleneck and scoped separately. Bound bitmap allocations/file sizes; no rendering every second. Profile widget update/scroll and release memory. Preserve accessibility >=4.5:1 for normal text, readable contrast including photos, touch targets ~48dp, TalkBack labels/action semantics, enlarged font/device zoom, keyboard, reduced motion.
- Network optional: no failed fetch blocks navigation, SQLite, reminders or widget reads. App-wide error handling uses existing UI patterns, no personal details dumped to logs.
- Rollout controls: compile/config flags default off for unconfigured monetization or diagnostics, default free functional. If owner wants to disable cap/promotion remotely without backend, use safe version-compatible JS OTA for JS-only surfaces; native gating may require native release, don't promise a global remote kill switch. Feature flag disabling must not revoke purchases or delete data.

### 11.2 Test matrix (minimum)

| ID | Scenario | Expected result |
| --- | --- | --- |
| MIG-01 | v0.3.0 populated upgrade, all entities and active legacy widgets | Data/IDs/photos/preferences unchanged; existing rights; widgets still work |
| MIG-02 | Old install with 0 entities, fresh install, upgrade interrupted, repeated migration | Correct durable classification, no false cap on old, no duplicate rows |
| MIG-03 | Old/new Drive backup merge, restore >5, old backup no style fields, unknown style version | No data loss; rights per classification; safe default; no purchase cache restored |
| GATE-01 | New-free at 4→5→6, concurrent create, duplicate and unarchive | Exactly five active allowed; blocked increments only; draft preserved |
| GATE-02 | Legacy free creates >5; archived logs; lapsed Pro with >5 | Existing rights intact; all records/log/edit/restore available |
| ONB-01 | New online/offline, skip/back at each screen, restore canceled/success | No required billing/account, accurate state, Home accessible |
| ONB-02 | Kill process before/after first save and before/after paywall | No duplicate, resume or terminal Home; existing upgrade bypasses |
| BILL-01 | Play test purchase annual/lifetime, pending/cancel/error, double tap | Only verified entitlement unlock; no duplicate charge |
| BILL-02 | Same Play account reinstall/new device paid restore; no purchase/wrong account | Correct access or clear support; no counter mutation |
| BILL-03 | Offline active, unknown, annual grace before/after, expiry/refund, return online, clock change | Central policy and native parity, no data loss, preferred style preserved |
| BILL-04 | Offer missing, one SKU only, annual active / lifetime active | Accurate localized UI, no duplicate CTA; dismissal and basic app remain available |
| WID-01 | Each design × type × supported size, long titles/large counts, missing photo, large font | Correct hierarchy, readable, safe adaptation |
| WID-02 | Future/today/past, end recurrence, month-end, DST, leap day, zero/no target, due/overdue | TS/Kotlin fixture parity; no fake progress or negative countdown |
| WID-03 | Existing/added launcher widget, resize, multiple instances, delete/archive, unsupported pin/cancel | Correct selection/placeholder; config scoped; no false success |
| WID-04 | Midnight/background/reboot/clock zone/normal process death; force-stop recovery | Best-effort refresh on OS schedule and catch-up; no exact alarms |
| WID-05 | Free bypass from native config/deep link/snapshot; expire/reactivate | Same policy, fallback data and preserved preferred style |
| STYLE-01 | Old Look/default PNG, paid preview/save/export, lapsed style, photo errors | No regression, no premium bypass, fallback valid, original 1080×1350 |
| PRIV-01 | Consent off/opt-in/off again, offline queue, synthetic private title | No off-consent sends; only allowlisted metadata; no private data in logs |
| NAV-01 | Reminder/widget deep link cold/warm, back in wizard/paywall, deleted target | Correct item/Home fallback, no loop, draft retained |
| REG-01 | Existing ~280 Jest + Kotlin tests, lint/typecheck, signed release | No failures; production build opens, no R8 release-only crash |
| A11Y-01 | TalkBack, font scaling, reduced motion, light/dark, narrow sizes, price localization | No clipping or invisible dismiss; contrast/action labels verified |

Use unit tests on pure policy and date calculations, adapter mocks for SDK outcomes, integration tests for migrations + backup + cap transaction, native Kotlin fixtures and instrumented config tests where feasible, and manual real-device release test. Include screenshot comparison for widget design review; don't count simulator screenshots as native launcher verification on every OEM. Run existing project scripts discovered from package.json and Gradle tasks; suggested commands only if present: lint, typecheck, Jest, module Kotlin test tasks, production assemble/bundle. Record exact commands, exit codes, skips and reasons. Testing purchase on Play: use authorized internal testing track/test accounts with correct signing/build, license-test transaction methods, product readiness. Do not run real-money purchases on owner's account. Ensure developer can reproduce expiry, refunds and restore using actual test environment or label simulated-only gaps as blockers for release.

## 12. Phased implementation plan

Target first monetization-ready internal build in roughly 7–10 focused working days **if** existing architecture/SDK compatibility and widget native work are straightforward. Eight designs, real device review and billing setup may extend to 2–4 weeks; schedule not a promise. Milestones are dependency ordered; parallelize only when risk is isolated. Do not release unfinished paid features or advertise features absent from binary.

| Phase | Scope / dependency | Required deliverable / gate |
| --- | --- | --- |
| 0 — Audit & decisions (0.5–1d) | Inspect actual source and current release; design audit, existing widget/backup schema, legacy signal feasibility, RC/analytics native compatibility, consent and owner commercial approvals | Baseline test/build results; actual file map; owner decisions + risk log; no destructive changes |
| 1 — Foundations (1–2d) | Pure access policy, legacy flag/migration, cap transaction, billing adapter with mock tests, native bridge rights snapshot, versioned backup metadata | MIG/GATE/BILL mocks pass; free offline Home; existing install/backup unchanged |
| 2 — Widget Studio (2–4d+) | Style registry, live previews, Kotlin designs, native config/gating, progressive fallbacks, snapshots/theme/accessibility and parity | All eight real widget screenshots, legacy widget upgrade, WID tests pass; review actual fidelity |
| 3 — Activation & purchases (1–2d+) | Onboarding, paywall, contextual gates, RevenueCat product config (owner), test build purchase/restore | ONB/BILL/NAV test matrix; real billing results, close/skip works offline |
| 4 — Premium visuals & telemetry (1–2d+) | Card/share templates and palette treatments; approved privacy-safe analytics/crash; Terms/settings | STYLE/PRIV tests, copy only markets implemented features; analytics validation with synthetic content |
| 5 — Release readiness (1–2d+) | Migration rehearsal and release AAB, Play internal/closed track, device matrix, listing assets/policy, staged rollout plan | All P0 passed, P1 shipped or clearly excluded from copy, approved signing/release, QA report and rollback |

If schedule tight, cut P1 new card/share/palette features and remove them from all marketing/paywall copy; do not cut core widget fidelity, testing, existing-user protection or restore to meet date. If eight widgets cannot meet quality bar, hold release or get explicit owner approval for a reduced collection with adjusted price/copy and follow-up date. If reliable grandfathering is blocked, start uncapped as specified. If analytics consent/compliance not ready, ship no-op optional telemetry and rely on Play + RevenueCat as disclosed, not covert collection.

## 13. Release plan and operational checklist

### 13.1 Before production

- Owner approves prices/localization/products, grandfather policy and reinstall limitation, offline grace, final visual collection, data collection provider/consent, Terms/privacy/support links and release scope.
- Verify package and signing, current Play target SDK/build billing requirements, R8 release smoke, native fingerprint/runtime/channel, non-debug AAB, version code greater than any uploaded build. Do not assume code 6 is unused; inspect Play Console. New version name proposed 2.0.0 for clear marketing, owner approves.
- Google Drive backup current+old restore, upgrade from signed production build, notification reminder persistence, existing widgets survive update. Back up representative local fixture and verify with checksum/record counts.
- Configure Play annual subscription base plan and lifetime one-time product, regional prices, availability and RevenueCat credentials/offerings/entitlements. Verify current documentation and first-party console setup. Confirm refund/cancellation/support paths; validate product IDs and absence of sandbox bypass in production. Use internal track first.
- Update Play listing for Widget Studio (real launcher screenshots from shipped code: classic and minimal; 6 premium designs with clear labeling; practical routine and personal milestone; show onboarding if useful). Highlight countdown/since/activities and no required account. Avoid unverified claims about instant midnight updates, savings, reviews, or number of designs beyond shipping build. Do not replace current icon absent a separate experiment.
- Update Terms, privacy and data safety; review media/content rating and any declarations for new SDK/permissions. Audit manifest restrictions and no secrets. Test Play Console pre-launch report; fix release-blocking issues.

### 13.2 Controlled rollout

Use internal testing, then optional closed testing with consenting testers; use actual Play-installed update and license-test transactions. Owner approves promotion. Suggested staged production rollout 5% → 25% → 50% → 100% only where Play supports these settings; small installs may make percentages statistically weak. Hold 24–48h per stage or until enough evidence; verify crashes/ANRs, purchase/restore, onboarding, update migration, reviews, support reports and nonempty paid events before increasing. Stop for any data loss, DB corruption, grandfather failure, incorrect charge/purchase entitlement, blocked Home, native widget regression, severe crash spike or privacy incident. With very few users do not mistake no reports for proof of safety; require manual QA.

### 13.3 Rollback and recovery

Halt rollout if needed; already-installed users may retain affected binary. Do not downgrade schema, issue destructive migration or roll back old incompatible OTA. Prefer forward corrective migration/binary with higher version code; JS-only UI fixes via compatible EAS Update runtime after owner approval. Document precise affected versions and migration compatibility. If paywall/offerings unavailable, allow free use and preserve active cached entitlements. If new widget style renderer has issue, fallback to legacy/free renderer without erasing preference, fix native binary. Restore transactions from correct Play account; backup restore cannot create paid rights. Support needs app version, optional user-provided screenshots stripped of private info and bounded diagnostic IDs (no personal event titles/dates or payment credentials).

### 13.4 30-day post-release review

Weekly: Play impressions, listing visitors/conversion, acquisitions, first opens, activation and widget confirmations (consent-aware), D1/D7 cohorts, paywall exposures by source, verified purchase counts by plan/country, gross/net revenue/fees/refunds, cancellations and crashes/ANRs. Separate monthly new annual sales from recurring renewals and lifetime one-time sales; don't call lifetime MRR. Record numerators and uncertainty. Diagnose drop-offs first; consider listing screenshots, onboarding friction, widget discoverability and only then pricing experiments. No promise about growth. Next candidates: activity sharing, more widget packs, optional milestone visuals, better backup visibility, iOS feasibility and icon experiment; advanced analytics/live sync need separate product decision.

## 14. Owner decisions / unresolved questions

| Decision | Default proposal | Approval / validation |
| --- | --- | --- |
| Annual + lifetime | $9.99/year, $14.99 once; India ₹499/year, ₹799 once | Owner approves; confirm regional pricing/Play tiers |
| Free cap | 5 active new-user counters; legacy unlimited; no destructive lapse | Verify robust old-install classification or launch unlimited |
| Widget Studio | 8 new designs, 2 free, 6 Pro, preserve old styles | Review actual native screenshots + size compatibility |
| Offline Pro | Durable lifetime until verified revocation; annual known expiry + bounded 72h only when revalidation unavailable | Verify SDK semantics and owner accepts tradeoff |
| Purchase identity | Anonymous RC, store-account restore, no mandatory login | Dashboard transfer policy and real restore test; anonymous lifetime non-consumable |
| Telemetry | Optional opt-in Firebase Analytics/Crashlytics if compatible and approved | Privacy policy, consent behavior, SDK audit; no-op otherwise |
| P1 scope | 3 card styles/3 share templates, palette/font enhancements | Cut if not high quality/ready; copy truthful |
| Launch timing | Android staged rollout first; iOS deferred | Owner approves signed binary, code/version and rollout |

## 15. Definition of done

- [ ] Repo baseline audited; source-report discrepancies documented; feature branch clean and owner changes preserved.
- [ ] Existing data, free capabilities, old widget IDs/config and unlimited legacy rights verified in real in-place upgrade.
- [ ] New free cap applies consistently to count-increasing operations only, or approved compatibility fallback is documented.
- [ ] Five-step onboarding is resumable, skip/restore/back/offline friendly and first record is transactional.
- [ ] Eight original live native designs reviewed, two free/six Pro, size adaptations verified; no fake progress, correct background date behavior.
- [ ] Central entitlement + mirrored native policy covered by fixtures; verified purchase, pending, expiry, restore and failure states validated.
- [ ] Annual/lifetime plans configured with localized store pricing; soft paywall, no false claims, always dismissible.
- [ ] Premium card/sharing scope either implemented and checked or removed from listing/paywall.
- [ ] SQLite/backup migrations compatible and idempotent; no source of derived counts added, no paid entitlement in backups.
- [ ] Optional analytics/crash collection either approved and consent/sanitization verified or no-op, with clear documentation.
- [ ] Terms/privacy/data-safety reviewed; package/signing/permissions unchanged unless explicitly approved.
- [ ] All original and new automated tests pass, lint/typecheck clean, release build + actual device/launcher and billing tests recorded.
- [ ] Play release plan, test results/screenshots, owner approvals, known limitations and rollback procedure delivered; no publication without authorization.

## 16. Sources and implementation reference links

**Primary source:** `days-tracker-progress.md`, dated 30 December 2026, sections 1–10. It establishes reported baseline, architecture, constraints and gaps; not proof of current working-tree state. Earlier Play Console screenshot and prior competitor research inform proposed strategy. Competitor store descriptions, prices and rankings may have changed; do not use them as production pricing or revenue evidence. The owner supplied no current app UI/widget screenshots in the progress report; original designs in this PRD need screenshot review.

**Official technical references checked for this PRD (31 December 2026):**
- Android Developers, [Manage and update GlanceAppWidget](https://developer.android.com/develop/ui/compose/glance/glance-app-widget) and [Create an app widget with Glance](https://developer.android.com/develop/ui/compose/glance/create-app-widget) — native widget state/update constraints and launcher configuration.
- RevenueCat, [CustomerInfo and entitlement status](https://www.revenuecat.com/docs/customers/customer-info) — cached status, refresh and store renewal nuances.
- RevenueCat, [Restoring purchases](https://www.revenuecat.com/docs/getting-started/restoring-purchases) — explicit restore, anonymous user/non-consumed durable purchase limitations in newer Google Billing.
- RevenueCat, [Customer user IDs](https://www.revenuecat.com/docs/customers/user-ids) — anonymous/customer identity model.

**Required implementation-time checks (not asserted as verified here):** SDK compatibility and exact method names, current Play billing library/version and policy, current permission/data safety/privacy/target API requirements, Play product setup and test procedures. Claude should consult current official Android, Expo, Play Console and RevenueCat documentation as part of Phase 0. No current vendor dashboard or project repository was accessed to prepare this PRD.
