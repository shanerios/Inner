# Inner Lab — procedural Home orbs

Lab and the internal `orb-candidate` profile start with personal orbs enabled.
Production retains the original artwork. Home > Settings > **Procedural orbs**
can disable them until the next launch. Swipe vertically to switch materials.
Only Lab shows renderer status and the splash preview. Renderer failures
fall back to the bundled artwork.

## Combined release check

The candidate uses the regular app ID and its own update channel. Use a test
device without a store install. Check that membership overrides and accelerated
nights are absent. Verify cold launch, Within, Quick Rituals and the artwork
switch. Open Lucid Journeys > Overnight Journey, save a named night, relaunch,
and verify its settings before starting it. Check playback while locked and
return to Home. Compare unplugged Home energy separately as described below.
Use a fresh native build from app.json for distribution, since an older local
Android project can retain stale version numbers.

Splash and Home store one lossless PNG per surface and material in the app cache.
A cold launch waits for the local fingerprint before looking up the matching
resolution and renderer version. A missing or unreadable image regenerates from
the shader with the original artwork visible. Bump the version in
core/orbFrameCache.ts when changing how frames are drawn. Cache eviction is safe.

Garden and practice screens use a temporary snapshot for each mount. Within
needs a live surface for gestures. Android may retain a WebView process after
its last view unmounts. Check service bindings on a subsequent cold launch.

## Implementation

- Existing WebView dependency (no native dependency, package or lock changes).
- One local, transparent WebGL canvas at a time. GLSL and sparse geometry only;
  no external URL, remote requests, user data, bitmap texture or image loading.
- The blue material uses the actual Home `orb-enhanced.png` lighting fit.
  Guardians uses the provided `guardian_orb.webp` reference fit.
- First stage renders a neutral pose once at bounded native density, at most
  1024 x 1024 pixels, with breathing scale headroom. The existing measured
  background-cover anchor, native breath/parallax/press/flip/Quick Calm/heartbeat
  transforms, gestures and moon overlay remain unchanged. No extra animation
  loop. Home unmounts the WebView when it receives the frame.
- The original image stays visible until the snapshot loads or the live surface reports success;
  on failure the renderer is removed. Lab status reports the last result.
- Production keeps the original artwork. Android Lab bundles smaller fallback files. The GPU material is an independent
  runtime representation, not the complex editable SVG gradient mesh master.
  This stage makes no claim of lower installed size, memory, or energy use.

## Device validation checklist

1. Build the existing Lab profile from this branch; do not ship/merge first.
2. Confirm the setting is absent in a production release build. Lab starts
   with Mine. Compare both faces with the switch on and off.
3. Compare crop/placement, edges and texture at phone and tablet dimensions,
   light/dark backgrounds, and iOS + Android WebView transparency.
4. Exercise tap, double tap, long press, slow drag both directions, sigil,
   moon whisper, Quick Calm, onboarding and returning to Home.
5. Toggle repeatedly, navigate away/background, rotate device, return; confirm
   no blank or opaque frame, stuck renderer or gesture hijack. Check last status.
6. Assess GPU/memory and thermal/battery impact with profiler; compare PNG mode.
   Test low-end device, context loss/WebView unavailable and fallback.
7. Run `npm ci`, `npm run typecheck` and `npm test` in the app checkout.

## Artwork review

The Android Lab build uses the original local seed across all three materials.
The second revision of the frame cache refreshes Halo and the rim fade on
evolved strands. Within starts with the selected fingerprint and retains its
WebView during preview changes so the pose stays stable. Verify the first
frame on entry, turn the surface toward the rim, and compare all growth stages.

Rendered all 36 named combinations in local Chromium WebGL and checked the
first and final stages after rotation. Pixel checks on the previous Lab build
covered the original and procedural surfaces and cold launch cache reuse.
The combined Lab build on Pixel 8 Pro showed Mine on Splash, Home and Within,
the 30-day preview on all three materials, Guardians rotation and Halo on Flame.
Returning to Mine restored the initial appearance. The same Lab source (3c88b06) was signed and installed over USB on an
iPhone 12 Pro running iOS 18.6.2. Xcode captures verified splash placement,
both Home faces centered in the portal and the full Guardians inspector
with the idle timer disabled. The splash and both Home cache files used
the same local seed. Both Settings and pinch entry honor the idle switch.
Remaining checks include iOS Flame and growth interaction, smaller screens,
fallback recovery and sustained power use.

## Fallback size trial

Full-resolution Sharp WebP encoding at quality 90 and alpha quality 100, in bytes.
These exploratory sizes measure encoded files only. The Lab build uses the higher quality settings below.

| File | PNG | WebP trial |
| --- | ---: | ---: |
| splash_ios | 3,059,308 | 308,406 |
| final-frame | 4,981,252 | 154,994 |
| orb-enhanced | 254,679 | 28,708 |
| guardian_orb | 339,737 | 95,812 |
| inner_flame_orb | 516,746 | 156,708 |

Compare the final frame against the video for a visible jump in shadow detail.
Check transparent edges on dark and light backgrounds. Verify native launch image
compatibility separately from React Native image support. A smaller encoded image
at the same dimensions can still require the same decoded memory.


## Android Lab packaging

With EXPO_PUBLIC_INNER_LAB=1 Metro substitutes five screen assets on Android
only. Native launch configuration, iOS and production retain the masters.
The three small orb surfaces use lossless WebP. The full-size video end frame
uses quality 98 WebP. Android still has its original splash.webp and a separate
936-pixel-wide truecolor PNG for the secondary fallback and practice screens.

Run `node scripts/build-lab-orb-assets.cjs` after changing a master, then
`node scripts/check-lab-orb-assets.cjs` to compare decoded pixels.
Pass the Lab APK path to the check script with Android SDK aapt2 on PATH
or AAPT2 set to its location. This checks the resource table for duplicate
masters left by incremental builds. Use fresh generated resources when switching
between the two sets. Keep all source artwork in version control.

For incremental Lab builds also regenerate the Expo embedded manifest. A stale
manifest can leave the splash background blank even if the resources are present.
With the Lab environment and fresh generated resources, run Gradle tasks
`:app:createBundleProceduralDevReleaseJsAndAssets --rerun :app:createProceduralDevReleaseUpdatesResources --rerun :app:assembleProceduralDevRelease`.
The APK check validates both Android resources and Expo manifest entries.

The local Android Lab comparison measured 141,547,170 bytes before and
136,114,666 bytes after. The five packaged resources went from 7,193,442
to 1,760,827 bytes. These figures apply to the tested APKs only.

## Personal fingerprint growth

Growth starts with this build, without backfilling history. A credited ritual
or lesson, a completed non-test journey, or a recorded player visit lasting
at least one minute can credit one local calendar day. Player duration measures
elapsed time and can include pauses. Lab stores a count and the last date locally,
stopping at 30 days. Gaps never subtract progress. Clearing private data resets
growth. The local seed and primary curve stay the same.

Mine adds detail at 3, 7, 14 and 30 days. Each new stage regenerates a frame
on first use. Named gallery designs and Original stay unchanged. Preview growth
in Within on noncompact screens only changes the live inspector. Tap Mine to
return to real progress. The preview never writes to the frame cache.

## iPhone 12 Pro follow-up (iOS 18.6.2, Lab 3c88b06)

Xcode captures showed the same copper seam in Within on Mine and its 30-day
preview. The second strand and brighter detail followed the seam with no
visible clipping. The original blue artwork stayed centered on Home when
procedural mode was switched off. Automatic failure recovery was tested in
Jest, including a missing WebGL context, iOS WebView termination, corrupt
cache entries and a stalled Flame render.

Two 60-second Instruments recordings of the same foreground Lab process on
Home while charging over USB yielded these readings. CPU is the change in
cumulative CPU time divided by the time between the first and last valid
samples. Footprint is the median physical footprint of the app process.

| Home mode | CPU | Footprint | Thermal state throughout |
| --- | ---: | ---: | --- |
| Cached Inner | 18.8% | 258.8 MiB | Fair |
| Original Inner | 21.8% | 258.1 MiB | Serious |

The phone was already Serious at the beginning of the second trace. Stop
testing at Serious. These runs cannot establish relative energy consumption.
The installed Power Profiler requires iOS 26. No direct wattage was collected.

For a follow-up, use a cool, unplugged device with fixed brightness, audio off,
the same network conditions and a warm frame cache. Record equal-duration
Home sessions, reversing the order in a second pair and returning to the same
thermal state between runs. Record starting and ending charge, duration,
thermal state and idle wakeups. Keep screen-on Home separate from locked-screen
playback. Report battery drain only if it exceeds the gauge resolution and
the result repeats across orders.
