# Mirror: design brief for a new audio world and a 48 s first listen

Status: design brief, 2026-12-18. No native code written. Sound prototyped offline (Node scripts, not the engine) and approved by ear on headphones. Everything here marked **verify** was read from the code but not yet exercised.

## 1. What this is

A new engine world, working name **Mirror**, and a 48-second first listen built from it. The first listen replaces the 6-minute Induction as the *first* thing a new listener hears; the Induction stays in Lucid Journeys.

Why: stats showed drop-off during the Induction, and the owner wants a short piece that says what Inner is and dares the listener ("what Inner is about in under a minute"), plus a new sonic identity that is bright and open, unlike the dark, low Sanctum.

The world is sound for the space between waking and dreaming. It is atmosphere and a practice cue, with **no claim** that it entrains the brain or induces lucid dreams (see section 9).

## 2. Decisions already made (do not reopen without cause)

- New engine world, not just a Sanctum timeline (owner accepted the native Swift + Kotlin cost and a store release).
- **Decided 2026-12-18:** the name is **Mirror**; the intro gets its own state key (`inner.intro.v1`, section 10); the room is **large** ("another world"), see section 7.
- Name chosen: **Mirror**. "Lucid" clashes with the Lucid Journeys screen and implies a result; "Threshold" collides with the engine's internal threshold depth/motion effect and with Induction copy ("Awareness is the threshold"). Needs trademark clearance before it appears in the app or store text.
- Own carriers on Inner's tuning (a 55 Hz root, 4:5:6 stacks), not any third party's frequencies.
- Signature sound = **passing through a mirror** (section 4). One voice, no call-and-answer (call-and-answer read as a chord).
- Final intro cut = **G48** (section 5), with the owner's recorded lines and the shared Inner bell.

## 3. Sound palette (measured against the prototype)

Prototype script: `docs/research/lucid-experiments/clip_I59_mirror_intro.js` (run with the env in the header of section 10). All levels below are prototype dB, not engine dB; calibrate by offline render (section 8).

| Layer | Spec |
|---|---|
| Bed | Pink noise, low-passed about 650 Hz then 1.8 kHz, uncorrelated left/right, calm level about -35 dB. Matches the engine's noise bed concept (colour, high cut, width). |
| Low binaural stack | Carriers 220 / 275 / 330 Hz (4:5:6 on 55 Hz, tied to the 110 Hz tuning), left/right offset **3.5 Hz**. Faded in over about 5 s. |
| Arrival stack | Carriers 440 / 550 / 660 Hz, offset **8 Hz**. The low stack steps up to it over 6 s starting at the crossing. |
| Glass | Slow bowed-glass swells at 440 and 880 Hz, partial ratios 1, 1.25, 1.5, 2, 2.5, with faint air; the glass is ducked to about 12% from 4.5 s before the crossing to 9 s after, then returns fully by 24 s after. |
| Breath | Slow 4 s in / 8 s out cycle (the engine's binaural breath), about 4 dB deep, on the glass and air layers and the stacks. |
| Arrival swell | A chord (880 / 1100 / 1320 / 1760 / 2200 Hz) and an air-noise swell (high-passed 2.2 kHz, low-passed 7.5 kHz) rise from 9.5 s before the crossing and peak at it. The floor takes a roughly 5 dB breath-dip from 1.6 s before to 1.3 s after. The chord is held to 60% so the signature carries the arrival. |
| Settle | Chord fades fast; the air noise carries the bloom longer, then settles to about 38% brightness. Calm -34.8 dB, peak -20.6 dB, +8 s -30 dB, settled -32 dB. |
| Room | Prototype used a generic stereo reverb. The engine needs a decision (section 7). |

## 4. The signature: walking through the mirror

One voice at **330 Hz** (an octave under the first prototype, chosen by ear: softer, warmer, less piercing). Prototype function `walk()`.

1. **Warp (approach).** A glass tone with two detuned copies (+11 and -13 cents, weight 0.6), a slow pitch wobble (35 cents at 1.1 Hz plus 20 cents at 2.7 Hz) and light saturation (drive 0.8). It swells on a sine-squared curve over 8 s, lean left.
2. **Crossing.** The warp resolves clean (detune, wobble and drive fall to zero by the end of the swell) and the pan arrives at centre exactly as the arrival peaks.
3. **Bounces.** The tone bounces around the stereo field, each bounce a soft hump (no cut, because a cut read as a click). Gaps shrink like a dropped ball: 0.85 s, each 0.9 times the last, down to 0.14 s (about 17 bounces, about 7 s). Floor 0.2, decay 0.22 per second, pan sweeping to +/-0.75 and settling, pitch +/-25 cents decaying. After the crossing the gesture is boosted about x5 (ramped in over 1.5 s) with a drier mix (dry 1.0, wet 0.6), because at x1 the bounces were inaudible under the bloom (about 1.3 dB of level ripple against 2.8 dB at x5).
4. **Timbre.** Partials 1 / 0.05 / 0.012 (at 1x, 2x, 3.01x), a 2-pole low-pass at 1.4 kHz on the voice and 1.8 kHz on what feeds the reverb.

Scales of use:
- **Large:** the intro's arrival (above).
- **Small:** the world's anchor event in longer listening: a single walk-through at a quiet level, 4 to 8 times a minute at most (`role: 'anchor'`, salience about 0.6, recovery 4 s, to be tuned). Pitches from the 55 Hz series (330 / 412.5 / 495 Hz), levels evened out (the ear is more sensitive near 1 kHz: the 825 Hz note needed about +6 dB over the 660 Hz one in the prototype; recheck at the lower octave).
- **As a cue (experimental, optional):** a consistent sound learned beforehand is the credible route for a lucidity cue; the intro bell (below) already teaches the shared cue. No claim about effect.

## 5. The 48 s timeline (final cut G48)

| Time | Event |
|---|---|
| 0-5 s | Fade in on the low stack and bed |
| 4.0 s | Line 1: "You spend a third of your life unaware." |
| 10.5 s | Line 2: "Most people think sleep is where the day ends." |
| 16 s | Warp begins |
| 20.9-23.6 s | Line 3: "Tonight, wake up inside it." Bed ducked 6 dB from 20.2 to 24.3 s and the line lifted 2 dB, because over the build-up it sat only 1.4 dB above the bed |
| **24 s** | **Crossing:** arrival swell, stack steps up, walk-through resolves |
| 24-32 s | Bounces through the bloom (no voice) |
| 35.7 s | "Inner." |
| 36.25 s | The shared Inner bell (`assets/sounds/signal_bell.wav`) at -6 dB |
| 37.5-41.05 s | "Your overnight companion for the edge of consciousness." |
| 41.95-43.3 s | "See what's waiting." (0.9 s break after the descriptor) |
| 45-48 s | Fade out |

Source of truth for timings: `docs/research/lucid-experiments/intro_cue_sheet.md`, revision G. Voice files: `/Users/kolor/Desktop/Inner Masters/inner_introduction/leveled/` (1-5.wav and descriptor.wav, 44.1 kHz mono 16-bit, -22 LUFS, peaks -4 to -8 dBFS). The prototype whole mix measured about -18.9 LUFS, hotter than the Induction; level it in the app.

On-screen captions say the same words at the same moments (as the Induction does), so a listener without sound or without the voice loaded still reads them. A label like **"Listen · 48 sec"**.

## 6. Voice and the bell in the engine

Read from the code (**verify** each with the offline render):
- Voice events are `{ type: 'voice', clipId }`; clips load with `setVoiceClips([{ id, uri, gain }])`, gain is per clip. Existing clips are 44.1 kHz mono WAV in `assets/voice/`, ids in a file like `core/audio/inductionVoiceIds.ts`, loader like `inductionVoice.ts`.
- The engine **ducks the bed** by 0.708 (-3 dB) while a voice speaks (0.4 s attack, 1.5 s release). The prototype's 6 dB duck under line 3 is therefore 3 dB more than the engine gives for free: either lower the stage's `environmentGain` around 20-24 s, or lift line 3's clip gain, or both, then check by ear.
- A clip starts about 0.4 s after its event time (from the Induction notes): set `atMs` accordingly. Clips are padded and the engine fades 40 ms in and 80 ms out; max 20 s per clip.
- The bell is a `cue` event with `fixedRecognitionSignalId = 'bell'` and a `signalGainScale`. The prototype played the raw file at -6 dB; the app also applies a per-signal trim (about -3.1 dB for the bell), so calibrate `signalGainScale` by render.
- Android asset gotcha already solved for the Induction: new voice WAVs resolve through `getAndroidResourceIdentifier` and `materializeBundledClip`; re-check with the playback diagnostics export (`voice_clip_missing`) after adding new assets. iOS needed no workaround.

## 7. Engine work (Swift and Kotlin, kept in parity)

What exists (read from `InnerAudioModule.swift` and `ProceduralAudioEngine.kt`): one binaural pair per patch (`binauralCarrierHz` plus or minus `deltaHz / 2`), a speaker-mode crossfade (`privateOutputMix`) to a single carrier pulsed at the beat rate when no headphones/Bluetooth/USB output is present, a tone carrier with two harmonics, a breath on the binaural layer, a noise bed, a Temple-hall path that Sanctum reuses, and authored timeline events (cue, voice, footsteps, aum).

What Mirror needs that does not exist:
1. **Binaural stack.** Three simultaneous pairs at ratios 1 : 1.25 : 1.5 with the same offset, at carriers 220 / 440 Hz families, and a timed step from the low stack to the arrival stack (6 s crossfade, offset 3.5 to 8 Hz). Speaker mode needs a matching pulse for the stack. This is the only change to the shared binaural path; it must not alter other worlds.
2. **Glass model.** A bowed-glass swell generator (slow attack, partial ratios, air), like the Sanctum chorus in scope.
3. **Arrival swell.** Chord and air-noise swell with the floor breath-dip.
4. **Walk-through gesture** as an authored timeline event (like `aum` and `footsteps`): parameters pitch, warp length, bounce gap, bounce count, boost, pan range. Also usable as a rare world event.
5. **Room: large (decided).** Mirror is its own world, so it gets a large space. Open detail: whether it reuses the Temple-hall render path (as Sanctum does, with its own `acoustics`, currently `scale: 'vast', absorption 0.1, diffusion 0.94, width 0.9`) or gets its own path. The risk is the Sanctum hall's dark, heavy character swallowing the glass and the bounces: keep Mirror's absorption higher and its tail brighter than Sanctum's so the bounces stay readable, and compare the hall path against a dedicated one in the offline render before choosing.
6. **JS side:** `'mirror'` in `ProceduralEnvironment` and `WORLD_PROFILES` (foundation, acoustics, signatures, motion, events, bed, binaural), kept out of `OVERNIGHT_WORLD_PROFILES` until a decision to offer it for nights; a journey file like `inductionJourney.ts`; voice ids and loader; the offline fixture script; world-id lists in tests.

Tests to add or extend: `worldProfiles.test.ts` (id lists, unique carrier, unique event ids), a new parity test per new native model (the repo enforces Swift/Kotlin string parity), a journey test, a fixture test, voice tests. Run targeted tests only: the full Android suite renders six 8-hour nights and has run for an hour or more.

## 8. How to build and check it

- Offline render of the real Android engine to WAV (the Induction workflow): regenerate the fixture, render with the `InductionRenderTest` pattern, convert to m4a, compare against the prototype by level and by ear. A jest test fails if the fixture drifts from the TypeScript.
- Level targets (prototype dB relative to calm): peak +14 dB, +8 s about +5 dB, settled about +3 dB, voice lines about 15 dB above the bed except line 3 (9 dB with the duck).
- Device passes: Pixel 8 Pro and iPhone 12 Pro (Inner Lab builds), **on headphones and on the phone speaker** (speaker mode must still sound right: the stack becomes a pulse), plus Bluetooth earbuds. Disconnect other devices first (the earbuds are multipoint and sent a pause once).
- Verify the arrival still peaks with the speaker pulse and that the walk-through survives a mono fold (prototype folded about -2.6 dB, with a low-band pulse around 8 to 12% at the beat rate).

## 9. Wording, claims and IP

- Copy is atmosphere and practice, not outcome. Do not say or imply: entrains or synchronises the brain, induces lucid dreams, treats or improves sleep. Descriptor ("Your overnight companion for the edge of consciousness") and lines are invitations and facts; "Tonight, wake up inside it." is an imperative, not a promise, and nothing after it should read as a guarantee.
- Evidence note for any in-app text: binaural beats have weak and mixed independent evidence; no peer-reviewed study links them to lucid dreaming (`docs/research/reports/Gateway Focus levels sound design.md`; figures from abstracts, check before quoting publicly).
- IP: the Monroe patents are expired, but HEMI-SYNC, MONROE INSTITUTE and MONROE SOUND SCIENCE are registered marks. Never use those names, "Gateway" or "Focus 10/12/15/21" level names, or "like Hemi-Sync" wording, anywhere (UI, store, keywords, code comments). Never copy or sample their recordings or voice. Carriers here are Inner's own (55 Hz root). The four reference recordings were analysed locally only and are not in the repo.
- Have a trademark attorney clear **Mirror** (and "Inner") for the audio/software classes before it ships in the UI or store text.
- Privacy: no analytics or crash payload may carry dream content, intentions or typed text. The intro is listening only.

## 10. Product flow and analytics (proposal, owner to confirm)

- **Where it plays:** the first-run welcome over Home offers "Listen · 48 sec" (the Induction's welcome is the existing surface: `components/InductionWelcome.tsx`, state in `core/inductionState.ts`, key `inner.induction.v1`). After the intro, the Induction is offered once as the longer next step (and stays in Lucid Journeys). Recent behaviour to keep: the Induction offer shows only while status is `none`; skip, start, dismiss and complete all stop it (commit 7ad9d5d, unreleased).
- **Decided:** a separate state key, `inner.intro.v1`, with the same shape as the Induction's, so a person who heard the intro can still be offered the Induction once and the Induction's ordered-status logic is untouched.
- **Analytics (no content):** `intro_offered`, `intro_listen_pressed`, `intro_started`, `intro_completed` (with `duration_s`), `intro_left_early` (with `progress_pct`, to see which line people leave at), mirroring `core/inductionAnalytics.ts`. Success measure: completion rate and the later rate of paywall views and Induction starts, compared with the Induction-only first run.
- **Gating:** it is free and not part of any entitlement logic (do not touch subscription or paywall code).

## 11. Risks and open decisions

1. **Trademark and name.** Mirror needs clearance; fallback names exist but none are chosen.
2. **Binaural stack in speaker mode.** Three pulsed carriers may sound busier than one; verify, and fall back to a single pulsed carrier if so.
3. **Hot level.** Prototype mix is about -18.9 LUFS vs the Induction; calibrate in the app, and check clipping from the soft limiter.
4. **Line 3 audibility.** Needs the extra duck or gain (section 6); verify on the phone speaker as well as headphones.
5. **Engine duck vs prototype.** The engine's built-in -3 dB duck differs from the prototype's per-line choices; the descriptor and lines 1, 2, 5 may sit differently.
6. **Release scope.** The Induction-offer change (7ad9d5d) and the Android iPad mini fix are unreleased; Mirror ships in a later version. Update store text only after clearance, and add the user-visible entry to `docs/WHATS_NEW.md` when it ships.
7. **Whether Mirror also becomes an overnight world** (anchor event during nights, the cue). Separate decision, after the intro ships.
8. **Voice consistency.** The new lines are in the owner's recorded voice; keep the Induction clips and the intro in one voice and one loudness family.

## 12. Prototype reference

| What | Where |
|---|---|
| Sound script (env: `SCENE=large CH=0.6 WG=0.034 LEN=48 ARR=24 AIR=0.55 DEPTH=0.8 K=0.85 LOW=220,275,330 LOWB=3.5 HIGH=440,550,660 HIGHB=8 LP=1400 P2=0.05 P3=0.012 DR=0.8 RLP=1800 T1=8 BDRY=1.0 BWET=0.6 BF=0.2 BDEC=0.22 BG=5`) | `docs/research/lucid-experiments/clip_I59_mirror_intro.js` |
| Signature at small scale | `clip_E_mirror_soft.js` (`SCENE=d2`, `OCT=0.5`) |
| Earlier steps (accepted arrival, carriers) | `clip_C8_noise_bloom.js`, `clip_C9_own_carriers.js`, `clip_S6_mirror_arrival_bounces.js` |
| Cue sheet and voice timings | `docs/research/lucid-experiments/intro_cue_sheet.md` |
| Research | `docs/research/reports/Gateway Focus levels sound design.md` |
| Voice files (owner's masters) | `/Users/kolor/Desktop/Inner Masters/inner_introduction/` (`leveled/`, `preview/`) |
