# Inner — What's New

This is the working release-notes ledger for Inner. Add user-visible improvements to the **Unreleased** section as they land. At release time, replace `Unreleased` with the shipped version, build numbers, and date; preserve the detailed notes; then create a fresh Unreleased section.

## Unreleased

## Inner 3.8 — Personal orbs and Saved Nights

iOS build 2093 · Android version code 76. On January 1, 2027, EAS submitted Android to Google Play production and uploaded iOS to App Store Connect. On January 2, 2027, Apple confirmed build 2093 was Waiting for Review. Manual release is selected for iOS. Public availability on both stores remains unconfirmed.

### Your personal orb

- Everyone can explore Within, choose a fingerprint and see it grow through practice. No membership is required.
- Inner creates a personal fingerprint on this installation. Look for the same curve in Inner’s blue light, the stardust of Guardians and the copper surface of Flame.
- The orb takes its first breath on the opening screen. Light moves across its surface as it breathes on Home. Swipe up to see Guardians, or tap Inner to enter Lucid Journeys without a flash of the original artwork.
- Spread two fingers on either Home orb or choose Explore Within in Settings. Drag to rotate, pinch to zoom and explore all three surfaces. Pinch in at normal size or tap Done to return. You can turn off the ten-second idle return in Settings.
- Tap Mine to return to your personal pattern. At 3, 7, 14 and 30 practice days, the orb develops new light, depth and a second vein. Preview growth lets you see these changes without changing your progress.
- Compare 12 designs in Within. A selection follows you for the session. Tap the design name to restore Original. Larger screens also describe the shape of your fingerprint.
- Your pattern appears in Garden, soundscape players, Point Zero, Clean Slate and Inner Flame. The Garden orb sits above the altar across screen sizes. Inner Flame brightens with each breath.
- Home and the opening screen reuse your saved orb between launches. Original artwork remains available in Settings for the session and appears automatically if rendering fails. Android uses smaller fallback files.

### Journeys and daily practice

- Open Overnight Journey in Lucid Journeys and save a named setup. In Saved Nights, review it before starting a fresh night, update its settings, rename it, duplicate it or remove it.
- Use the ••• menu beside a saved created journey to rename it without losing its audio or remove it with confirmation. Naming dialogs adjust to the Android keyboard.
- Press and hold the main Home button, including Resume, to choose Point Zero, Clean Slate or Inner Flame.
- Morning Return appears only on the first open of your local day. Returning Home won’t bring back a dismissed card.

### App Store release notes

Your orb now carries a personal fingerprint that grows as you practice. Spread two fingers on the Home orb to enter Within. Turn it, zoom in and follow your pattern through Inner, Guardians and Flame. Everyone can explore it for free.

Save your favorite Overnight Journey settings in Saved Nights. Give each setup a name, make a copy or adjust it for tonight. You can also rename and remove journeys you’ve created.

Press and hold the main Home button for Quick Rituals. Morning Return now appears only on your first visit of the day.

### Google Play release notes

Your orb grows with your practice. Spread two fingers on the Home orb to explore Within, rotate your orb and see your personal fingerprint across Inner, Guardians and Flame. Free for everyone.

Save and reuse Overnight Journey settings in Saved Nights. Rename, duplicate or update a setup, and manage your created journeys.

Hold the main Home button for Quick Rituals. Morning Return now appears only on your first visit of the day.

## Inner 3.7 — iOS build 2092 · Android version code 75

Status: live on both stores. Android went live on 2026-12-19 and iOS on 2026-12-20.

### Detailed product log

- The Induction is now offered only until you answer: skipping it or starting it means it no longer returns as a card on Home. It is still available in Lucid Journeys.
- A new 48-second introduction to Inner, with a spoken voice and sound that steps through a mirror. New visitors are offered it in the first welcome, which also points to The Induction as the longer, more immersive introduction. It is listed in Lucid Journeys above The Induction.
- A new overnight world, the Mirror, for members: glass notes with long tails through the early night, a recurring walk through the glass that gives way to the soft bed as you sleep, and a space that is wider and deeper than before. It is in the world picker for overnight journeys and in the Journey Creator.
- Overnight journeys no longer begin with a tone that swells and fades away, and the faint 528 Hz tone under the overnight worlds has been removed. Live Mix keeps its tone control.
- Ocean, Forest and Fire overnight journeys sound wider and more spacious, with sounds that lean slowly from side to side and a larger room around them. Temple, Cosmic and Abyssal Glass get a gentler version of the same. The same applies to custom journeys in those worlds.
- The Home tour's first step now describes what the orb does today: tap for Lucid Journeys, double-tap for a moment of calm, press and hold for the moon phase. It no longer mentions starting a daily ritual.
- Settings on Android: the list scrolls again, the Cancel and Save buttons stay in view at the bottom, and the Android back button or gesture closes it.

### Privacy and analytics notes (3.7)

- `intro_answered` reports how the 48-second introduction was answered, with `outcome` `completed`, `skipped` or `left_early`, plus `elapsed_s` and `progress_pct`. The detailed `intro_*` events are kept.
- `tour_started` reports the Home walkthrough starting, and `tour_finished` reports it ending with `outcome` `completed` or `skipped`. The detailed `tour_completed` and `tour_skipped` are kept. Every tour event carries `source` (`auto` for the first run, `replay` from the Home "?" button), so replays stay out of first-run analysis. `tour_finished` and `tour_skipped` also carry `step` (1 to 8) and a stable `step_id` (`orb`, `guardians`, `guardian_hall`, `garden`, `chambers`, `dream_journal`, `aeris`, `archive`).
- `first_practice_completed` fires once per install the first time a real practice is finished, with `kind` one of `chamber`, `daily_ritual`, `guardian`, `lucid_journey` or `overnight_journey`, and `since_start_s` since onboarding began. The 48-second introduction and The Induction never count.
- New installs are tagged `onboarding_flow_version=intro_v1` on `onboarding_started`, `first_practice_completed` and every later event. Installs that began before this have no tag, so a filter on it leaves them out.
- Funnel: `onboarding_started` → `intro_answered` → `tour_started` (`source=auto`) → `tour_finished` (`source=auto`) → `first_practice_completed`, filtered to `onboarding_flow_version=intro_v1`.
- Privacy: these are structural events only. They carry an outcome, a source, a step, a duration or percentage, and a practice kind. They contain no journal, intention, dream-sign or other personal content, and add no new data collection.
- Verification: typecheck clean; 1,041 tests passed and 2 skipped. Checked in PostHog on 2026-12-19 from Lab builds on a Pixel 8 Pro: `intro_started`, `intro_answered` (`left_early` at 16 s and 33%, and `completed` at 48 s) with the detailed `intro_left_early` and `intro_completed`, `tour_started`, `tour_finished` and `tour_skipped` (all `source=replay`, `step` and `step_id` present) arrived, tagged `build_channel` lab. Not yet seen: `first_practice_completed`, `intro_answered` with `skipped`, and `source=auto` tour events, because that install predates the first-run flow.

### Store release notes (both stores)

App Store:

```
What's new in 3.7
• A new 48-second introduction to Inner, with a spoken voice. New visitors are offered it first, and it lives in Lucid Journeys.
• A new overnight world for members, the Mirror world: long glass notes through the early night that give way to a soft bed as you sleep.
• Overnight journeys now begin without a swelling tone, and the faint low tone under the overnight worlds is gone.
• Ocean, Forest and Fire sound wider and more spacious, and Temple, Cosmic and Abyssal Glass gain a gentler version. Custom journeys too.
• Android: Settings scrolls again, Cancel and Save stay in view, and Back closes it.
• The Home tour now describes the orb accurately.
```

Google Play (500-character limit):

```
What's new in 3.7
• A new 48-second introduction to Inner, with a spoken voice. New visitors are offered it, and it is in Lucid Journeys.
• A new overnight world for members, the Mirror world: long glass notes early in the night, giving way to a soft bed as you sleep.
• Overnight journeys no longer begin with a swelling tone, and the faint low tone under the overnight worlds is gone.
• Ocean, Forest and Fire sound wider.
• Android: Settings scrolls again, and Back closes it.
```

## Inner 3.6.1 — iOS build 2091 · Android version code 74

### Detailed product log

- The opening screen's orb and wordmark now sit in the same place on the artwork across phones and tablets. On smaller phones, tapping the middle of the orb works; before, the wordmark's invisible box caught the touch.
- On iPads and Android tablets, Home now matches the phone layout: a larger orb centred in the portal, and the top card, side plaques, Archives and My Journey sized together. On wide screens the "Set your path" title is no longer cut off. The Guardians sigil now sits on the engraved circle above the portal on tablets too, with the top card below the Journal and Aeris sigils. On short phones the cards above the portal are more compact, so they no longer overlap the sigil.

- On iPad mini (iOS build 2091 only), Home now uses the tablet layout: the top card sits below the Journal and Aeris sigils, where it no longer covers "Not now", and the Garden and Chambers plaques are larger.

Checked on eight simulator and emulator sizes, then by touch on a Pixel 8 Pro and an iPhone 12 Pro (Inner Lab builds).

### Store release notes (both stores)

```
What's new in 3.6.1
• Home and the opening screen now line up properly across phones and tablets.
• Fixed taps near the orb, sigils and cards that could be missed or open the wrong thing.
• The "Set your path" title is no longer cut off on wide screens.
```

## Inner 3.6 — iOS build 2089 · Android version code 73

### Detailed product log

- Home has a Guardians sigil set into the engraved circle on the archway above the portal, the same size as the Journal and Aeris sigils and softened to blend with the stone. Tapping it opens the Guardian Hall directly; the orb gesture is no longer the only way in. Screen readers announce it as "Guardians".
- Revealing the Guardian orb is easier: a short upward drag that starts on the orb works at any speed, instead of only a quick flick. Quick flicks still work, and an upward flick elsewhere still opens the Learn Hub. The same drag downward on the Guardian orb returns to the regular orb.
- The Home tour teaches the easier drag and points out the Guardians sigil.
- Guardian Hall shows what is available honestly: Guardian I's Cultivation is marked **Free**; its other paths and Guardians II–V are marked **In production**. Pressing unfinished work says "Still in production" and never shows a paywall. Screen readers say "in production", not "locked".
- A "?" button in the top-right corner of the Guardian Hall opens a short note, styled like The Garden's, that explains that Guardians are cultivated felt signatures whose form is personal and need not be an entity, and states current availability. The same clarification is in the "Your First Guardian" lesson.
- The rating request ("Has this resonated?") now also counts finished Lucid Journeys, The Induction and Overnight Journeys. One finished journey is never enough on its own, and nobody is asked on their first day with Inner. The existing limits stay: at most three requests per install, at least seven days apart.
- Lucid Journeys, Overnight Journey, Live Mix and Create a Journey no longer cover the top of the screen with a dark band. The background video shows above the title, and the dark backing now sits only behind the title text. Lists scroll up and disappear behind the title instead of showing above it. Checked on a Pixel 8 Pro; Create a Journey was not viewable on the Lab build (paywalled), so it is untested on a device.
- On Android, the Home orb could stop responding to touches after a Quick Calm. It now keeps responding, including after repeated Quick Calms. Checked on a Pixel 8 Pro: ten Quick Calms in a row, then a single tap to Lucid Journeys and a long press for the lunar whisper all worked.
- On Home, the orb and the sigils now line up with the portal on every phone. Before, on shorter screens like the iPhone 12 Pro, the orb sat low in the opening and the Guardians sigil drifted toward it. They now follow the portal artwork itself. Checked on an iPhone 12 Pro and a Pixel 8 Pro; tablets keep their previous placement.
- The card above the orb on Home (The Induction, tonight's suggestion and similar) shrinks if needed so it never crowds the Guardians sigil on smaller screens.

### Privacy and analytics notes

- New events, no personal data: `guardian_entry_selected` (`during_tour`), `guardian_orb_revealed` (`method`: pan or fling, `during_tour`), `guardian_hall_opened` (`source`: home_entry or orb). Each fires once per action.
- New events `review_prompt_shown`, `review_prompt_accepted` and `review_prompt_dismissed`, with no properties.

### Verification

- Automated: tests for the orb gesture decision (slow and fast upward, too short, downward, too sideways, starting off the orb, once per gesture) and for Guardian availability; see the combined run at the end of this section. No linter is configured in this repository.
- iOS Simulator (iPhone 17 Pro Max, Release build): the sigil sits in the engraved circle and opens the Guardian Hall; the "?" sheet opens and closes; Guardian I shows Cultivation as Free and Calibration and Field as In production; pressing Calibration showed no paywall and did not navigate; sideways swipe to the Chambers still works.
- Not verifiable in the Simulator: the orb drag. Injected vertical swipes reach neither the new pan nor the old fling on `main`, so this needs a real phone.
- Pixel 8 Pro (Inner Lab release build): slow and quick upward drags on the orb reveal the Guardian orb; an upward flick away from the orb opens the Learn Hub; sideways swipes reach the Garden and Chambers; the Guardians sigil opens the hall; a slow or quick downward drag on the Guardian orb returns to the regular orb. (The first build missed slow drags on Android because the start point was checked against layout coordinates; the drag is now attached to the orb's own touch area.)
- iPhone 12 Pro (Inner Lab release build): the slow upward drag on the orb reveals the Guardian orb and the slow downward drag returns it to the regular orb. The orb and sigil placement, the card above the orb and the Home tour were checked on this phone too.
- Pixel 8 Pro: after the Home orb fix, ten Quick Calms in a row, a single orb tap to Lucid Journeys and a long press for the lunar whisper all worked.
- Still to check on iPhone: the quick flick on the orb, the Learn Hub flick and sideways swipes. Still to check on both platforms: orb tap, double-tap and long-press unchanged on iPhone; the Android edge-back gesture; the tour's drag and sigil steps; the "Still in production" message; VoiceOver and TalkBack labels; the three events arriving in PostHog from a device build.
- Rating request, automated: new tests for the first-day wait, the cooldown and limit, and that only a completed journey earns points.
- Rating request, not yet observed on a device: the request appearing after two finished journeys on a later day, and the events in PostHog.
- Combined run with both changes on `main`: real type check clean; full jest suite passes (970 passed, 1 skipped).

### Website companion (getinner.app, ships separately)

- `guardians.html`: a "What are the Guardians?" section after About the Book, a visible "Are Guardians dream entities?" FAQ before the closing call to action, FAQPage structured data in the same form as `lucid-dreaming.html`, and the availability note now says Guardian 1 Cultivation is free in Inner, everything else is in production, and a subscription does not unlock it yet. Deployed to www.getinner.app on December 10, 2026 (`04199a7`).

### Future book revision (not part of this release)

- The Guardians manuscript source is `learn/content/research/guardian_ecology_manuscript.md` (with `guardian_ecology_formatted.docx`). A future subsection belongs in "The Phenomenology of Guardian Presence", between "I. Phenomenology as Method" and "II. The Recognition Guardian": felt presence versus a visualized entity; internal, environmental and externally perceived forms; dream personification; metaphysical openness; function as the measure of success. Do not rebuild or republish the book until then.

## Inner 3.5 — iOS build 2088 · Android version code 72 · Android live November 1, 2026 · iOS live November 2, 2026

Built from main at `3704ca2`. Previous production baseline: Inner 3.4 · iOS build 2086 · Android version code 70

### Store-ready draft (3.5)

The Induction is a new free, six-minute listening experience set in a vast resonant hall, with a recorded voice at the start and the end. New visitors are offered it on first open, and it stays at the top of Lucid Journeys. Best with headphones, which are suggested but optional.

Live Mix and the chamber mixer now let you try Temple, Abyssal Glass, Cosmic and Fire for 5 minutes each. The membership is now called Inner: Deeper. Fire in the mixers sounds fuller, and the practices on Lucid Journeys sit under one heading.

#### Google Play release notes (limit 500 characters)

```
What's new in 3.5
• The Induction: a free, guided six-minute listening experience. Best with headphones.
• Live Mix and the chamber mixer: try Temple, Abyssal Glass, Cosmic and Fire for 5 minutes each.
• Full Experience is now Inner: Deeper.
• Fire in the mixers sounds fuller.
• Lucid Journeys: the practices sit under one heading.
```

#### App Store "What's New" (limit 4,000 characters)

```
What's new in Inner 3.5

• The Induction: a free, six-minute listening experience set in a resonant hall, with a recorded voice at the start and the end. New visitors are offered it on first open, and it stays at the top of Lucid Journeys. Best with headphones, which are suggested but optional.
• Try before you go deeper: Live Mix and the chamber mixer now let you hear Temple, Abyssal Glass, Cosmic and Fire for 5 minutes each. Ocean, Forest and Quiet stay free.
• Inner: Deeper is the new name of the membership that includes Temple, Abyssal Glass, Cosmic and Fire as Overnight environments, and the Journey Creator. What it includes is unchanged.
• Fire in Live Mix and the chamber mixer now plays with the fuller version of its own sounds: more chimney wind, logs that each settle differently, and the window answering some gusts.
• Lucid Journeys: Lucid Return, Lucid Threshold and Lucid Signal now sit under one closed Practices heading, so the screen opens with less on it.
```

### Detailed product log (3.5)

#### The Induction: a first experience of Inner

- The Induction is a free, optional six-minute listening experience, set in a new Sanctum world: a low drone that rises from silence, hesitant footsteps, a brown noise bed with a binaural field, a heavy body that passes overhead, four Aum chants, and one Bell that is introduced and returns. It is best with headphones, which are suggested but not required.
- A recorded voice speaks five times: twice at the start, once just before the Bell is introduced, once just after it returns, and once at the end. The long middle is left to the sound. The same words appear on screen as the voice speaks them. The recordings ship inside the app (about 5 MB), so it never waits on the network.
- A new visitor meets a "Welcome to Inner" screen over their first Home, offering The Induction with Listen or Skip. Skip leaves it as a "Start here" card at the top of Home; someone who has already used Inner sees that card instead. "Not now" on the card removes it. In every build it also has its own place at the top of the Lucid Journeys screen, so anyone can find and replay it there.
- The spotlight tour waits until the welcome has been answered. The Arrive screen no longer meets a new visitor until the home tour is done, so the first opens are the welcome and the tour rather than a run of screens.
- It is free for everyone. Nothing about Full Experience, the paywall, or any environment's access changes, and Temple remains a Full Experience environment.
- Analytics record only that it was offered, listened to, skipped, begun, finished or left early (with how far), and that the card was dismissed. They carry no content.
- Checked by the owner on Inner Lab builds: on a Pixel 8 Pro, the welcome screen, the card and the whole six minutes with the voice; on an iPhone 12 Pro, the whole journey with the voice, which they reported sounds the same as on Android, and, on a fresh install, the Home welcome over its overlay and the "Start here" card, which they reported look right and work as intended. The Android engine was also rendered offline and checked for clipping, for both Bells firing, and for all five voice clips starting on time.
- Analytics, checked in PostHog on 2026-11-01: events from the owner's Lab builds arrived, each tagged `build_channel` lab and internal, so they can be excluded from public metrics. Received: `induction_offered`, `induction_listen_pressed`, `induction_started`, `induction_left_early` and `induction_completed`. Their properties are only the entry, the surface, the duration or progress, and PostHog's standard device fields; no content. `induction_skipped` and `induction_dismissed` have not been received yet, which may only mean Skip and "Not now" were not tapped on a device since analytics went in.
- Not yet observed: those two events, and playing it from the Home card to the end on a production-flavor build.

#### Inner: Deeper and mixer previews

- The membership is now called Inner: Deeper in the app: the paywall title and headline, the "Move Deeper" button and its legal text, the reasons shown at each gate, and the Settings label. What it includes is unchanged: Temple, Abyssal Glass, Cosmic and Fire as Overnight environments and the Journey Creator. Ocean, Forest and Quiet stay free.
- Live Mix and the chamber mixer let you try Temple, Abyssal Glass, Cosmic, and Fire for 5 minutes each. Each world has its own 5 minutes, and the time is shared between Live Mix and the chamber mixer. Ocean, Forest, and Quiet stay free. Full Experience removes the limit. Clearing app data resets the preview time.
- Checked by the owner on an iPhone 12 Pro (Inner Lab build, fresh install, non-member): the countdown shows while a premium world plays; that world fades out when its time ends; selecting it again offers "Move Deeper", which opens the paywall; pausing and switching to another world pauses the clock; the clock kept counting with the screen locked while Fire played; and killing the app mid-preview did not give the time back.
- Not yet looked at on Android: the mixer previews.
- The paywall's legal line under the purchase button is now specific to the platform and the plan: on a free trial it names App Store account settings on iOS and Google Play account settings on Android, and Lifetime is described as a one-time purchase that is not a subscription and does not renew. The subscription wording is unchanged, and a few points of spacing below the plans were trimmed so more of that legal text is visible. Covered by automated tests; not yet looked at on a device.

#### Interface polish (3.5)

- Lucid Return, Lucid Threshold and Lucid Signal now sit under a closed "Practices" heading on the Lucid Journeys screen, so the screen opens with less on it. Tapping the heading opens the three; tapping it again closes them, and closes any practice that was open inside it. Overnight Journey, Create a Journey, Saved Journeys, Explore Live Mix and Return stay where they were. Seen by the owner on a Pixel 8 Pro and an iPhone 12 Pro.
- Fire in Live Mix and the chamber mixer now plays with the fuller version of its own sounds: the chimney wind is easier to hear, each settling log has its own gesture, and the window answers some gusts. Before, the mixers always played the plainer version that Overnight calls Gentle. Other worlds in the mixers are unchanged. Compared by the owner as rendered audio (the mixer's Fire against the fuller version); not yet heard in the app.

### Privacy and analytics notes (3.5)

- The Induction records `induction_offered`, `induction_listen_pressed`, `induction_skipped`, `induction_dismissed`, `induction_started`, `induction_completed` and `induction_left_early`. Their properties are only the entry, the surface, the duration or progress, and PostHog's standard device fields, so no dream text, intention text or other content is sent. It adds no new data collection.
- The voice ships inside the app, so nothing about it is fetched at run time.

### Verification for 3.5

- Devices, Inner Lab builds from the merged branch: on an iPhone 12 Pro (fresh install), the Home welcome and card, the whole Induction with its voice (which the owner reported sounds the same as on Android), the Lucid Journeys screen, the Inner: Deeper paywall and the 5-minute mixer previews; on a Pixel 8 Pro, the Home welcome and card, the whole Induction with its voice, the Lucid Journeys screen and the Inner: Deeper paywall.
- Automated: the full jest suite passes (933 tests, 1 skipped) and a real type check is clean. The Android engine was rendered offline and checked for clipping, for both Bells firing and for all five voice clips starting on time. The iOS app builds cleanly.
- PostHog received the Induction events from Lab builds, tagged `build_channel` lab: `induction_offered`, `induction_listen_pressed`, `induction_started`, `induction_left_early`, `induction_completed` and `induction_skipped`. A property audit found only structural values.
- Store builds (production profile; iOS via TestFlight, Android via the Play internal track), owner pass: on iPhone, a full Induction run, the paywall legal line, premium gating, the Fire change in Live Mix, and both "Skip" and "Not now" on the Home card; on Android, a full Induction run and the paywall legal line. PostHog received `induction_offered`, `induction_skipped`, `induction_dismissed`, `induction_started`, `induction_completed` and `induction_listen_pressed` tagged `build_channel` production.
- Not observed: the mixer previews on the Android store build (the tester was subscribed, and members never see them; they were verified on iPhone as a non-member); `induction_left_early` from a production build; the paywall legal line for every plan (monthly, yearly, Lifetime, a trial) on both platforms; and a Restore Purchases that finds a live purchase.

### Before publishing (completed for 3.5)

- Version numbers: `app.json` is set to 3.5 with Android `versionCode` 71 and iOS `buildNumber` 2087, which two cancelled EAS builds had taken; nothing with them reached a store. Both production profiles use `autoIncrement`, so the next builds become Android 72 and iOS 2088. Do not lower these. 3.4 is live in both stores, so the next release has to be 3.5.
- Build both platforms with the `production` profile and send them to the Play **internal** track and TestFlight first (`eas submit --profile internal`). Do not use the `production` submit profile until the device pass below is done: it sends Android straight to production review.
- Device pass on those store builds, both platforms: first launch and the Home welcome; the Induction from the Home card to the end; "Not now" on the card; a premium gate as a non-member; and, on Android, the 5-minute mixer previews and the Fire change.
- Confirm in PostHog that the Induction events arrive from those builds tagged `production`, with no content in their properties.
- Recheck the App Store privacy answers and the Google Play Data safety form. The Induction adds no new data, but the voice and the new events should be reflected if the forms list them.
- The Induction adds native audio code (Android and iOS) and about 5 MB of bundled voice, so it needs new store builds, not an over-the-air update.
- Paste the store notes above into Play Console and App Store Connect. They use "Inner: Deeper"; the 3.4 notes below used "Full Experience".
- Still unobserved on a device: a Restore Purchases that finds a live purchase.

## Inner 3.4 — iOS build 2086 · Android version code 70 · built October 25, 2026 from main at `068f4e6`

Current production baseline: Inner 3.3 · iOS build 2080 · Android version code 66

### Store-ready draft (3.4)

Recognition Only is a new Overnight option that turns off every continuous layer, so only your recognition signal plays, at the planned times, with silence between.

Temple, Abyssal Glass, Cosmic, and Fire are now Overnight environments in Full Experience, together with the Journey Creator. Ocean, Forest, and Quiet remain free, and factory journeys stay free.

The Dream Log now keeps the original recollection of each dream separate from later additions and dated reflections, and exports all three. First launch is shorter, with the Intention screen as the one onboarding question (Lucidity, OBE, Focus, Grounding, Healing, Expansion).

#### Google Play release notes (limit 500 characters)

```
What's new in 3.4
• Recognition Only: an Overnight option with no background sound, just your signal at the planned times.
• Full Experience now includes Temple, Abyssal Glass, Cosmic and Fire for Overnight, plus Journey Creator. Ocean, Forest and Quiet stay free.
• Dream Log keeps your original recollection, with dated additions and reflections.
• A shorter first launch.
• Your app version now shows in Settings.
```

#### App Store "What's New" (limit 4,000 characters)

```
What's new in Inner 3.4

• Recognition Only: a new Overnight option with no background sound. You hear only your recognition signal, at the times your night planned, with silence between.
• Full Experience: Temple, Abyssal Glass, Cosmic and Fire are now Overnight environments included in Full Experience, and so is the Journey Creator. Ocean, Forest and Quiet stay free. Journeys you have already saved stay playable if Full Experience ends.
• Dream Log: each entry now keeps your first account of the dream separate from later changes. Add a remembered detail or a reflection, each with its own date, and export the original, details and reflections in your Dream Archive.
• A shorter first launch: tap the orb, choose your path on the Intention screen, and arrive at Home. Intentions now read Lucidity, OBE, Focus, Grounding, Healing and Expansion, and your earlier choices carry over.
• Your app version and build number now show at the bottom of Settings.
• Polish: text is no longer clipped on some Android screens.
```

### Detailed product log (3.4)

- Settings now shows the app version and build number at the bottom, which makes it easier to confirm which version you are running when reporting an issue.

#### Shorter first launch

- First launch is now: tap the orb, choose your path on the Intention screen, then arrive at Home through the daily Arrive screen. The separate questionnaire, cinematic intro, and Essence screens no longer run on first launch; the intro remains available by long-pressing the orb.
- Intention options now read Lucidity, OBE, Focus, Grounding, Healing, and Expansion. Existing selections carry over (earlier Clarity choices now read as Focus and Reawakening choices as OBE), and Home affirmations and nudge wording were updated to match.
- The subscription paywall no longer opens at the end of onboarding. It appears when you open locked content, and its headline follows your first intention (Lucidity, OBE, or Focus).
- The name and wake-time prompts were removed from first launch; both can still be set in Settings.
- Not yet device-tested.

#### Access and Full Experience

- Temple, Abyssal Glass, Cosmic, and Fire are now Overnight environments included in Full Experience. Ocean, Forest, and Quiet remain free.
- Temple comparison nights (Ocean and Temple) require Full Experience. Non-members are told before the night starts.
- Journey Creator requires Full Experience to open and to save a new journey. Saved journeys stay playable if Full Experience ends. Deleting them stays free.
- Factory journeys, Dream Log, Morning Return, and essential playback controls stay free.
- Access is checked before a new session starts. An active session is never interrupted, and a session that is resumed is not blocked by a membership check.
- If membership cannot be verified, Inner says so and offers to retry. It does not treat you as a non-member.

#### Dream Log: original recollections and dated reflections

- Each journal entry now keeps its first account separate from later changes. Open an entry and use "Return to this dream" to add a remembered detail or a reflection, each with its own date, or to view history. Your original recollection is labelled as such and is never rewritten by later notes.
- Entries saved before this update keep their current text as a "First saved version", since it may already have been edited.
- Dream Archive exports (JSON, PDF) include the preserved original, remembered details, and reflections.
- Not yet device-tested.

#### Recognition Only

- A new switch on the Overnight screen turns off every continuous layer (preparation, descent, sleep windows, return). Only the scheduled recognition cues play, with silence between. Preparation is also silent. When it is on, the environment and feel choices are hidden.
- A cue fades in over about 100 ms, so a bell or chime does not start with a sharp attack. Signal volume starts at a capped level (0.8) that never overwrites the level saved for full journeys.
- Recognition Only nights are kept as labeled records and are excluded from environment and signal-level learning.
- It has no access gate of its own. It plays no premium environment, so it is free under the current access rules.
- Checked on Inner Lab builds before this release's merges: full 7.1-hour Recognition Only nights on a Pixel 8 Pro and an iPhone 12 Pro delivered all 10 signals on schedule with no drift, and only the cues were heard. The merged build has not been re-run on a device.

#### Interface polish (3.4)

- Fixed text being clipped on some Android screens by removing a small letter spacing that made shrink-to-fit text overflow. Verified on a Pixel 8 Pro.
- Fixed the Android first-run walkthrough highlight sitting too high since the SDK 54 update. Verified on a Pixel 8 Pro.
- Lucid Journeys and Live Mix now fade their scrolling content as it passes behind the title and subtitle, the way Overnight Journey does, so the two no longer clash and become hard to read. Overnight Journey's title now sits at the same height as the other two. Checked on an iPhone 12 Pro and a Pixel 8 Pro.

### Privacy and analytics notes (3.4)

- Intention Tuning sends `intention_screen_viewed` and `intentions_selected` with only the source (onboarding or re-tune), the number selected, and whether the selection was unchanged; the chosen intentions are never sent.
- New onboarding funnel events (`onboarding_splash_tapped`, `onboarding_intro_viewed`, `onboarding_intro_cta_shown`, `onboarding_intro_cta_pressed`, `onboarding_intro_skipped`) carry only timing, never survey answers. `onboarding_value_hook_completed` is no longer sent.
- Analytics captures lifecycle events only (Overnight started, resumed and interrupted, Morning Return, Dream Log entry created and revisited, Guardian practice, Practice Memory opened). Properties are short values such as a kind, a capture method, a count or a timing. The shared helper drops free-text-style keys (text, title, body, note, intention, sign, name, email and similar) and any string over 64 characters before anything is sent, so dream text and intention text cannot ride along.
- `onboarding_started` is recorded when a new install taps the splash orb, and `onboarding_completed` when that install first reaches Home (with only the elapsed seconds). Before this, the start was recorded on the Intro screen, which the new first launch skips, so neither event fired for new users.
- Builds are tagged as production, beta, internal, lab or dev so team and test traffic can be excluded from public metrics.
- RevenueCat is now configured when the app starts, so a subscriber's entitlement is read correctly on a cold start, and customers are linked to the analytics person through a random analytics id.

### Verification for 3.4

- Access gating, on physical devices, from a build of the merged gating:
  - Pixel 8 Pro (Inner Lab, non-member): free Overnight worlds start, premium worlds and Journey Creator show the paywall, an interrupted night resumes from Home with no prompt, and a factory journey and Dream Log work.
  - iPhone 12 Pro (TestFlight 3.4, sandbox): the same non-member checks pass, the paywall shows correct prices and the 7-day trial, a sandbox purchase unlocks every Overnight world and Journey Creator, and a journey with a premium stage saved.
  - Pixel 8 Pro (Play internal build, member): Temple starts with no paywall.
- Not observed on a device: a Restore Purchases that finds a live purchase, and the unknown-membership message with no cached data. The saved-journey rule is also covered by automated tests.
- Automated checks, in a clean environment (fresh checkout, `npm ci` from the lockfile): `tsc --noEmit` exits 0 and the full jest suite passes (95 suites, 839 tests, 1 skipped) on the branch that combines gating, analytics and Recognition Only.
- Merged `main` as TestFlight 3.4 (build 2083) on an iPhone 12 Pro: the Intention screen shows Lucidity, OBE and Focus; as a non-member, an Ocean Overnight starts, Temple shows the paywall, a Recognition Only night starts with no paywall and plays only the signal, and a Dream Log entry saves with its original recollection. After the sandbox subscription expired, Journey Creator was gated again, the saved journey with a premium stage still played, Dream Log still opened, and Restore Purchases found nothing and unlocked nothing.
- Final test builds from merged `main` (`f4ae749`): TestFlight 3.4 build 2085 on an iPhone 12 Pro (non-member) and Play internal 3.4 `versionCode` 69 on a Pixel 8 Pro (member). Reported as passing by the owner: the Intention screen, Lucid Journeys, Live Mix and Overnight title fade, an Ocean Overnight, the Temple paywall, a Recognition Only night, Journey Creator gated, the saved journey playing, Dream Log entries, and resuming an interrupted night from Home. On the Pixel: Temple, Abyssal Glass and Fire Overnights open without a paywall as a member.
- PostHog received the matching events from both builds (Overnight configured, started, ended, interrupted and resumed, with `mode` full or recognition_only; paywall views from the Overnight and Journey Creator gates; Morning Return; Dream Log entry created; voice capture). A property audit found only structural properties: counts, durations, kinds, booleans, random session ids and enumerated answers, with no free text. An Android internal build also recorded `onboarding_splash_tapped`, `onboarding_started`, the intention events and `onboarding_completed` in order, which shows the first-launch events firing.
- Not yet observed: an old pre-update Dream Log entry showing "First saved version" (not explicitly confirmed on a device), RevenueCat `rc_*` events in PostHog (the integration is active but no subscription activity has happened since), and a Restore Purchases that finds a live purchase.

## Inner 3.3 — iOS build 2080 · Android version code 66 · October 18, 2026

Released to the App Store and Google Play. This release also moved Inner to Expo SDK 54.

### Store-ready draft

Inner now connects nighttime practice with what you remember in the morning. Morning Return offers a quick reflection after an eligible Overnight Journey, including one-tap voice entry, and can carry the result directly into the Dream Log.

Dream entries can now capture lucid awareness, agency, attempted control, what changed, and whether an Inner cue appeared. These details remain optional so it is still fast to record a dream.

New on-device Practice Memory begins connecting journeys, signals, environments, and dream outcomes. Inner can surface recurring dream signs, explain possible personal patterns, suggest a relevant next practice, and support small multi-night comparisons without treating correlation as proof.

Ocean, Forest, and Temple have gained more natural environmental detail, while Overnight Journeys now preserve an explicit Night Recipe, place recognition signals within the duration you choose, and include additional recovery and long-session reliability improvements. Inner can also make small, explained signal-level suggestions after enough comparable nights confirm whether cues were noticed or caused waking.

The 7-minute preparation before an Overnight Journey can now be spoken aloud, so you can follow it with your eyes closed. With a recognition sign set, the voice names it. You can turn spoken guidance off at any time.

If a night is interrupted, Home now offers to continue it from where it left off, or to end it. Overnight audio on Android is smoother, and screen transitions and the opening intro are more polished.

#### Google Play release notes (limit 500 characters)

```
What's new in 3.3
• Morning Return: a quick reflection after an Overnight Journey, with one-tap voice entry, saved to your Dream Log.
• Richer dream entries: lucid awareness, agency and whether an Inner cue appeared (all optional).
• Spoken preparation: follow the 7-minute prep with your eyes closed. You can turn it off.
• Continue your journey: if a night is interrupted, pick it up from Home.
• More natural Ocean, Forest and Temple soundscapes.
• Smoother overnight audio and reliability fixes.
```

#### App Store "What's New" (limit 4,000 characters)

```
What's new in Inner 3.3

Inner now connects your nights with what you remember in the morning.

• Morning Return: after an eligible Overnight Journey, a quick reflection with one-tap voice entry that can go straight into your Dream Log.
• Richer dream entries: optionally capture lucid awareness, agency, attempted control, what changed, and whether an Inner cue appeared.
• Practice Memory: on your device, Inner begins connecting your journeys, signals, environments and dream outcomes. It can surface recurring dream signs, explain possible personal patterns and suggest a relevant next practice, without treating correlation as proof. After enough comparable nights it can also make small, explained signal-level suggestions.
• Spoken preparation: the 7-minute preparation before an Overnight Journey can be spoken aloud, so you can follow it with your eyes closed. If you have a recognition sign set, the voice names it. You can turn it off at any time.
• Continue your journey: if a night is interrupted, Home offers to continue it from where it left off, or to end it.
• Overnight Journeys: each night keeps a clear record of how it was built, recognition signals land within the duration you choose, and recovery and long-session reliability are improved.
• Soundscapes: Ocean, Forest and Temple have more natural detail.
• Polish: smoother screen transitions and a more polished opening intro.
```

### Detailed product log

#### Overnight reliability

- Android now releases cached image memory when the app goes to the background, to lower the chance of the app process being removed during a long Overnight Journey. Not yet confirmed to prevent it.
- Preserves Android process-exit evidence when an interrupted night is continued, so later diagnostics still explain why continuation was needed.
- Android Overnight playback now uses a larger audio buffer in the system's background-playback mode, to avoid brief audio dropouts while the screen is off. A full-length test night ran with none.
- Dropout reports now include the phone's state at that moment (screen, battery saver, thermal status), so any that remain can be traced.

#### Morning Return and voice journaling

- Added Morning Return after eligible Overnight Journeys and valid early completions.
- Presents Morning Return when the app next opens or returns to the foreground, rather than interrupting overnight playback.
- Keeps the initial reflection short: dream recall, lucidity, signal recognition, and clarity can be recorded before opening the full journal.
- Added a direct path from Morning Return into the Dream Log.
- Added one-tap speech-to-text for the morning reflection and journal entry flow.
- Preserves dictated words in the editable text field before saving.
- Keeps listening across natural pauses and preserves each spoken fragment until the practitioner taps stop.
- Suggests likely dream signs from a dictated Morning Return on-device and saves only the signs the practitioner confirms.
- Improved Android speech startup by using the platform microphone permission state, accepting the audio-start event, adding a startup timeout, and allowing a pending start to be cancelled.
- Coordinated global Morning Return visibility with Home prompts so competing modals do not flash, dismiss one another, or repeatedly reappear.
- Makes Morning Return wait until Daily Arrival is completed or skipped, then presents the pending reflection instead of losing it behind the arrival screen.

#### Dream Log as a measurement system

- Expanded lucid-dream classification beyond a single yes/no field.
- Added optional awareness values: No, Maybe, and Yes.
- Added optional agency values: No, A little, and Yes.
- Added control-attempt tracking.
- Added control domains for body, emotion, movement, characters or people, place or environment, story or narrative, physics or impossible actions, and other attempts.
- Added control results: Did not work, Partly worked, and Worked.
- Added Inner cue recognition for sound, symbol, phrase, Guardian, place or environment, feeling, no recognition, and uncertainty.
- Kept all structured details skippable so freeform journaling remains the primary action.
- Reduced Dream Journal clutter by placing structured Dream Details behind a compact progressive-disclosure section.
- Added readable structured summaries to saved dream entries.
- Preserved compatibility with existing dream entries that do not contain the new metadata.
- Extended Dream Archive data handling so the new structured details can remain part of the user's record.

#### Night-to-dream connection

- Added automatic practice context that can associate a dream with relevant recent Inner activity.
- Added night records and practice links for Overnight Journeys, journey configuration, recognition signals, environments, timing, and available playback context.
- Added the foundation for showing the night that preceded a dream.
- Connected supported Chamber, Soundscape, Guardian, Tuning, and lucid-practice activity to the broader practice history where data is available.

#### Night Recipes and duration-aware signals

- Added Night Recipe v2 as a versioned snapshot of the night the practitioner reviewed and began.
- Records the selected goal, duration, environment, feel, preparation, signal, cue plan, exact recognition windows, procedural arc, and random seed.
- Preserves the recipe with the Night Plan so later outcomes can be compared with what was actually intended.
- Carries an accepted recurring dream sign into Overnight setup as an optional recognition focus and freezes that intention into the Night Recipe.
- Replaced fixed clock offsets with recognition windows that scale to the selected night length.
- Standard nights now retain three recognition opportunities and gentle signal plans retain two across the supported durations.
- A seven-hour standard night now places signals near 4h 10m, 5h 35m, and 6h 25m instead of discarding a signal scheduled beyond the end of the night.
- Shows the planned signal times in the Overnight Journey review card before the practitioner begins.
- Defines cue times as the moment the signal actually plays, with protected quiet space before and after it.
- Uses the saved recipe as the playback source for signal level, number of presentations, environmental ducking, recovery time, selected signal, and procedural seed.
- Added a durable night execution receipt that separates planned recognition signals from signals the native audio renderer confirms were delivered.
- Carries delivered cue IDs and timing, missing cues, completion state, interruptions, audio route when available, and playback errors into Morning Return and Dream Log practice context.
- Added conservative personal signal-level adaptation: repeated confirmed waking can lower the next signal slightly, while repeated confirmed non-recognition without waking can raise it slightly.
- Added a stepped signal-volume control beside the Overnight Journey signal picker. Selecting a signal or releasing the slider previews the exact cue at that level before the journey begins, and Inner remembers a separate starting level for each signal.
- Keeps calibration inside Night setup, records the reviewed level in the Night Recipe, and reminds practitioners that their device media volume also affects what they hear.
- Aligned the Signal Volume, Quiet Night, and Your Night cards into one consistent setup column.
- Requires at least three comparable completed nights with full cue delivery, the same signal, cue plan, cue count, and audio route before proposing a signal-level change.
- Excludes accelerated tests, interrupted nights, incomplete delivery, missing sleep answers, and overridden signal levels from cue-volume learning.
- Added a Quiet Night switch to the Overnight Journey review. Nights played deliberately low, such as beside someone sleeping, are kept out of signal-level learning so a signal that was too quiet to hear is not mistaken for one that needs to be louder.
- Overnight Journeys now record the device's media volume, and cue-level learning skips nights played near mute or at a changing volume, and only compares nights heard at a similar volume. The first 15 minutes are ignored, so adjusting the volume while settling in does not count against a night. Nights from earlier builds have no volume record and are treated as before.
- Overnight Journeys now also record whether the audio output switched between headphones and speaker during the night, and cue-level learning skips any night where it did after the first 15 minutes. Nights from earlier builds have no route record and are treated as before.
- After playback resumes from an interruption, such as an alarm or a call, an overnight recognition signal that comes due within the next 90 seconds now waits until that window ends instead of sounding right as you may have just been woken. A signal is never held more than five minutes past its scheduled time, and the delay is recorded with the night.
- Shows an explained adaptive signal-level suggestion in the same control before the night begins while leaving the final starting level with the practitioner.

- Overnight Journeys now name your recognition sign in the 7-minute waking preparation, using the same wording as Recognition practice. The sleep audio, signal timing and sound are unchanged, so the sign cannot shape what plays while you sleep.
- Each Night Recipe now records which settings the night used and why each took its value: chosen by you, accepted from a recommendation, experiment or adaptive rule, or set by your dream sign. This is the groundwork for comparing one change at a time.

- Added spoken guidance to the 7-minute waking preparation of an Overnight Journey. Three short lines are played by the audio engine, so they are heard with your eyes closed: after the first tone, during rehearsal, and at release. With a recognition sign set, the lines name it; otherwise a generic set plays. The soundscape eases down a little underneath, and the sleep audio and signal timing are unchanged.
- Each spoken line follows the tone it belongs to: the first word is heard 0.9 seconds after the tone ends, whichever recognition signal is selected, so changing signal does not change the pacing.
- Added a Voice Guidance switch to the Overnight review, on by default and remembered. Quiet Night and accelerated tests skip the voice. If the clips are not on the device, the night starts with the on-screen text instead.
- The switch shows the voice pack's state in plain words: checking, downloading with a count, ready with the number of clips on the phone, or the reason it could not be fetched. A night that starts without voice records why.
- Recorded as 33 clips: the ten recognition signs plus a generic set, three lines each. A sign with fewer than three clips uses the generic lines. The pack is published with a manifest, so clips can be added or re-mixed later without an app update.
- Checked on a physical Pixel 8 Pro: the pack downloaded in full, the lines played after the tones, and the levels and the easing of the soundscape were judged good by ear. It has not yet been run on an iPhone.

#### Inner Lab experiments (not in production builds)

- Added record-only bedside motion for Overnight Journeys in Inner Lab and development builds. It summarises the phone's accelerometer into one-minute readings (average, largest change, and how many readings arrived), stored on the device for the most recent 14 nights.
- Nothing in playback, signal timing, or learning reads this data yet. The aim is to learn whether a phone on a nightstand picks up anything useful, and what the recording costs in battery.
- Production installs do not record motion. The Journey Memory inspector in Inner Lab builds shows the latest night's summary.
- Needs a new native build, and has not yet been run on a physical device.

#### Practice Memory and personal patterns

- Added an on-device Practice Memory that organizes nights, practices, dream outcomes, and recognition results into a coherent history.
- Added a dedicated Practice Memory view.
- Added recurring dream-signal detection so repeated signs can become material for later recognition practice.
- Morning Return now asks separately whether the chosen dream sign appeared and whether it was recognized, then preserves that outcome with the dream and night record.
- Morning Return now distinguishes a recognition signal experienced in the dream, heard while waking, experienced in both states, or not noticed.
- When no dream was recalled, Morning Return limits signal-location answers to waking, uncertainty, or no recognition so contradictory outcomes are not recorded.
- Practice Memory summarizes recognition-focus outcomes with explicit observation and insufficient-evidence language; after three answered focus nights, those outcomes can refine and explain the next recognition-practice recommendation.
- Completing a personalized Recognition practice now links that exact session, dream sign, signal, and number of rehearsals to the next Night Recipe.
- Overnight setup shows whether tonight's signal matches the one used to rehearse the dream sign while leaving the final choice with the practitioner.
- Added Practice State v1, which keeps recall, sleep disruption, signal experience, and dream-sign recognition separate and identifies one transparent learning objective for the next night.
- Home can now recommend repeating the last verified Night Recipe when another comparable night is more useful than changing a setting; one tap restores the reviewed duration, environment, feel, signal, cue plan, and signal level.
- Every new Night Recipe freezes the Practice State objective and rules version that shaped it, so later reflections retain why the night was constructed.
- Practice Memory now includes a compact recent-night evidence ledger showing planned-versus-delivered signals, reported outcomes, whether a night was comparable, and why interrupted or incomplete nights were excluded from adaptation.
- Added transparent recommendation logic that explains the observations behind a suggestion.
- Uses careful confidence language to distinguish recorded observations, possible personal patterns, and cases where there is not enough information.
- Added local adaptive-night planning foundations that can select a relevant next practice from the user's history.
- Adaptive Night plans now propose one editable recipe change at a time. Environment suggestions compare only otherwise-matched completed nights with full cue delivery, stable playback, and no interruptions.
- Interrupted, incomplete, quiet, test, route-changing, and otherwise incomparable nights no longer count as evidence for an environment adjustment or its later evaluation.
- Added personal practice experiments for comparing conditions over multiple nights.
- Added Home cards for the current experiment, tonight's recommendation, and the next meaningful continuation.
- Removed the older general suggestion system after the more specific recommendation and continuation systems replaced it.
- Kept personalization local and rule-based; the system does not require AI or population research participation.

#### Home continuity

- Made Home prioritize what the practitioner should do next based on unfinished or recently completed practice.
- Allows the Morning Return continuation to replace the standard “Tonight, a door is open” area when a return is available.
- Restyled the Home continuation card with a clear, lightweight surface consistent with the Dream Log add button.
- Improved eligibility handling so morning prompts appear only for relevant nights and do not compete with onboarding, navigation, or other global prompts.

#### Overnight Journey reliability

- Made accelerated-night controls available in standalone Inner Lab builds without requiring Metro or a cloud-build-only environment flag.
- Added native journey checkpoints to improve recovery after interruption or process loss.
- Added a paused-night continuation on Home. A recent interrupted Overnight Journey is preserved with its exact playback position, remaining time, frozen timeline, and Night Recipe instead of being finalized immediately.
- The paused night appears on Home's main button as "Continue your journey" with the time remaining, with a quiet "End this night" link beneath it, instead of a separate card.
- Continue reattaches to a still-running native journey without rebuilding its audio, or reconstructs a lost native timeline from Journey Memory and resumes at the checkpoint. End Journey deliberately closes the night while retaining its interruption record.
- Added wall-clock reconciliation so long sessions can recover their correct position.
- Added a render heartbeat for stronger full-night playback monitoring.
- Preserved the established behavior of alarms and external audio routing during overnight playback.

#### Generative environments

- Added a continuous procedural cricket layer to Forest, integrated into its environmental bed.
- Added rare procedural seagull passes to Ocean.
- Added sparse, distant procedural footsteps to Temple.
- Tuned Temple footstep groupings so roughly 20% contain no footstep, 60% contain one, and 20% contain two.
- Increased the perceived distance of Temple footsteps so they sit within the environment instead of sounding close to the listener.
- Added Android/iOS parity coverage for crickets, gulls, and footsteps.

#### Recognition signals

- Added Guardian as a selectable recognition signal, drawn from Guardian 1's Cultivation track.
- Added stereo playback for recognition signals, so a signal's natural left/right character is preserved instead of being played identically to both ears.
- Level-matched Guardian to the same -21 to -22 LU window as every other recognition signal.

#### Interface polish

- Moved the orb-backed titles down by 24 pixels on Lucid Journeys, Lucid Return, Lucid Threshold, Lucid Signal, Create a Journey, and Live Mix.
- Kept Overnight Journey unchanged because that screen has no orb above its title.
- Moved dependent playback and mixer controls with their headings to preserve spacing.
- Fixed descriptor-chip clipping caused by wider bold text.
- Fixed the Lucid Journeys list overlapping the subtitle on iPhone. The list now starts below the measured title and subtitle.
- Removed a one-frame flash at the end of the opening intro video, where the first frame of the video briefly showed before the final picture.
- Removed the account-creation prompt shown after the first journal entry. Account backup isn't available yet, so the prompt led to a "coming soon" screen.
- Fixed an oversized, cropped flash of the Home background when leaving Home on Android.
- Fixed the brief ghost of the previous screen and the blank background flash when moving between screens with video backgrounds (for example Arrive to Home). The previous background now stays on screen until the next one fades in.

### Privacy and analytics notes

- Practice Memory and personalized recommendations are designed to work locally on the device.
- Structured dream outcomes can support aggregate event counts without sending freeform dream text.
- Freeform journal content should remain outside analytics unless a future, explicit policy and consent flow says otherwise.
- Population research remains separate from personal adaptation and requires an explicit opt-in before collection.
- Error-report breadcrumbs are now filtered where they are created. Only screen names, lifecycle events and the fact that a tap happened are kept; touch labels, console output and anything not on an allowlist are dropped, so nothing derived from a dream, such as a dream sign in a button label, can reach crash reporting.
- Dictated text is no longer written to Android's system log. The speech library now records only how many results arrived, and a test fails if the logging ever returns.
- The voice guidance clips are downloaded as one complete pack, whatever dream sign you work with, and starting a night never requests a clip over the network. A request to the audio host therefore never reveals which sign you are focused on.

### Release verification completed so far

- TypeScript type checking passes.
- Full automated suite passes: 72 suites, 602 tests, and 6 snapshots.
- Android's native InnerAudio module compiles with recipe-driven gain and recovery fields; the matching iOS source passes Swift parsing.
- Android standalone release builds successfully after a clean native build.
- A standalone Inner Lab accelerated night completed on a physical Pixel 8 Pro and produced the expected Morning Return without Metro.
- Android Morning Return voice capture was verified on a physical Pixel 8 Pro: permission, recording, automatic stop, transcription, text insertion, save, and Dream Log persistence.
- Audio behavior has parity coverage across Android and iOS for the new procedural environment elements.
- Accelerated long-journey runs were previously reported as passing for the generative environments.
- Android offline full-night renders of all six worlds (7.12 hours each) pass against the native engine; the production and Temple nights were re-run after the voice slot was added.
- Sentry React Native was updated from 8.14.0 to 8.15.1, which fixes an Android error that dropped every breadcrumb from native crash reports. On a physical Pixel 8 Pro no breadcrumb errors appeared during normal use, and a spoken test phrase left no trace of its words in the system log.
- A new Inner Lab release build with spoken guidance, the signal-cue guard, and the volume and route evidence was installed on a physical Pixel 8 Pro as an update, preserving data.
- Spoken guidance was verified on a physical iPhone 16 Pro: the voice pack downloaded (33 of 33 clips), all three lines played with the right timing and level, audio kept playing with the screen locked, and a phone call paused playback and resumed cleanly.
- A full 7.1-hour Overnight Journey completed on a physical iPhone 12 Pro (iOS 18.6.2): all 10 signals fired on schedule, all three voice lines played, and the wall clock matched the rendered position to within a second. It ran on the phone speaker; earbuds are untested on iOS.
- Paused-night continuation was verified on devices. On the Pixel, a night killed in the background was continued the next morning from its checkpoint. On an iPhone, after the app was swiped away, Home offered Continue, which resumed from the point left off, and End closed the night.
- Morning Return voice capture was verified on a physical iPhone 12 Pro after the microphone permission prompt.
- A first overnight test on the Pixel ran 3 hours 37 minutes before the Bluetooth earbuds' battery ended it; Android's records show the app itself was not terminated.
- After the Android audio buffer was enlarged to 1 second, two consecutive full 7.1-hour nights on the Pixel completed with zero underruns, all 10 signals firing on schedule, and no interruptions. Both ran on the phone speaker.
- Physical-device overnight validation now includes two successful post-buffer Android nights and one successful iOS night, with every planned recognition signal delivered correctly.
