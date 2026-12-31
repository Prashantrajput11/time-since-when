# Days Tracker Pro: owner set-up and 2.0 release checklist

What has to be done outside the code before 2.0 can sell Pro. None of it is done by the code or by Claude: each step changes a live account, so the owner does it. The code is ready for it: [DAYS_TRACKER_2_ROADMAP.md](DAYS_TRACKER_2_ROADMAP.md) says what's built, [DECISIONS.md](DECISIONS.md) why.

Until all of this is done, keep `PRO_LAUNCHED = false` in `src/features/pro/config.ts`. A build with it off is safe to ship: no limit, no paywall, only the free widget designs, the first-run tour without its Pro step.

## 1. Google Play Console

1. **Payments profile.** Play Console → Settings → Payments profile: a merchant account, with bank and tax details. Without it the products below can't be made.
2. **The annual subscription.** Monetize with Play → Products → Subscriptions → Create subscription.
   - Product ID: `days_pro_annual`. It can never be changed or reused.
   - One base plan, auto-renewing, billing period 1 year. Suggested base plan ID: `annual`.
   - Price: $9.99 in the US and ₹499 in India; let Play fill in the other countries, then check them.
   - No free trial and no introductory offer.
   - Activate the base plan.
3. **The lifetime purchase.** Monetize with Play → Products → One-time products → Create.
   - Product ID: `days_pro_lifetime`. Not consumable.
   - Price: $14.99 in the US and ₹799 in India.
   - Activate it.
4. **License testers.** Settings → License testing: add the Google accounts that will test. Their purchases are free test purchases, and a test yearly subscription renews about every 30 minutes.
5. **A service account for RevenueCat.** Follow RevenueCat's guide "Google Play service credentials" (in its dashboard, when you add the Play app). It needs the permissions RevenueCat lists, such as viewing financial data and managing orders and subscriptions. New credentials can take up to 36 hours to work.

## 2. RevenueCat

1. Create a project, then add the Android app with the package name `com.prashantdev11.daystracker` (`android.package` in `app.json`) and the service account JSON from step 1.5.
2. **Products:** import `days_pro_annual` (with its base plan) and `days_pro_lifetime`.
3. **Entitlement:** identifier exactly `pro`, with both products attached. The app looks for this name (`PRO_ENTITLEMENT` in `src/features/pro/entitlement.ts`).
4. **Offering:** identifier `default`, marked as the current offering, with two packages:
   - the **Annual** package type (`$rc_annual`) → `days_pro_annual`;
   - the **Lifetime** package type (`$rc_lifetime`) → `days_pro_lifetime`.

   The app shows only the Annual and Lifetime package types. A package of another type, such as a custom one, isn't shown.
5. **Optional but recommended:** Google real-time developer notifications (Pub/Sub), from RevenueCat's Play settings, so renewals and refunds arrive quickly.
6. **The public key:** Project settings → API keys → the Google public SDK key, starting `goog_`. It's public by design; never use a secret key (`sk_…`).

## 3. Into the build

1. Put the key in `.env.local` at the project root, which git ignores (`.env*.local`):

   ```bash
   EXPO_PUBLIC_REVENUECAT_ANDROID_KEY=goog_xxxxxxxx
   ```

   Expo reads it when it bundles the JavaScript. Without it, `purchasesSupported` is false: no limit, and the paywall says Pro can't be bought in this build.
2. Set `PRO_LAUNCHED = true` in `src/features/pro/config.ts`.
3. **A Terms of use page.** Publish one (it can sit next to the privacy policy, at `prashantrajput11.github.io`), then set `TERMS_URL` in `src/lib/links.ts`. The paywall shows the link only once it's set. The privacy policy link is already there.
4. **Version:** `version` 2.0.0, and `android.versionCode` one more than the highest in Play Console → App bundle explorer (5 is the last known; check before you build).

## 4. Before uploading

- **Privacy policy:** add that purchases go through Google Play and RevenueCat: RevenueCat gets an anonymous app user id and the purchase record, not the user's days.
- **Data safety form:** declare what the RevenueCat SDK collects. Use RevenueCat's current Data safety guidance (search its docs for "Data safety"); its old page has moved. Expect at least purchase history, for app functionality. The app turns off the collection of advertising and device ids (`MANUAL_ONLY`).
- **Store listing:** screenshots of Widget Studio from the real build, with the Pro designs labelled as Pro. No claims about savings, reviews or how many people use it.
- **Tests on a phone,** with the release build and a license tester:
  - Update from the 0.3.0 that Play installed, with days in it: everything stays, no limit, no tour, the "Meet Widget Studio" card shows once, old widgets keep their look.
  - A fresh install: the tour, a first day, the widget step, then the paywall.
  - Buy lifetime, buy annual, cancel a purchase, a pending payment (a license tester can choose a "slow" test card), restore on a second phone, and an annual subscription that runs out.
  - With the phone offline: Pro stays for lifetime, and for annual until it ends plus 72 hours.
  - The sixth active day on a fresh install: the alert, then See my days and Unlock unlimited.
  - Widget taps, reminder taps and Google sign-in, after the launch-mode change (`singleTop`).
- **Rollout:** internal testing first, then production with a staged rollout. Stop it for any lost data, a wrong limit on an old install, a wrong charge, or a crash spike.

## Who does what

| Step | Who |
|---|---|
| Play payments profile, products, testers, service account | Owner, in Play Console |
| RevenueCat project, entitlement, offering, key | Owner, in RevenueCat |
| `.env.local`, `PRO_LAUNCHED`, `TERMS_URL`, version | In the repo, with the owner's go-ahead |
| Privacy policy, Data safety, listing | Owner (Claude can draft the text) |
| Upload, review, rollout | Owner |
