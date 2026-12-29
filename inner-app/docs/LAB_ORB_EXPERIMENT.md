# Inner Lab — procedural Home orbs

This is an opt-in visual experiment, not a replacement for production assets.
Home > Settings > **Procedural orbs (Lab)** starts OFF and returns to OFF on
relaunch. The switch is gated by the existing `INNER_LAB_BUILD` guard. Close
Settings to render Home, and drag upward/downward to switch Inner/Guardians.
When re-opening Settings the last render status is shown. A renderer timeout,
WebGL/context failure or WebView process failure returns to the original PNG.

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
  loop. Framebuffer is released by unmount when Home blurs or app backgrounds.
- The original image stays visible until the WebView reports draw success;
  on failure the renderer is removed. Lab status reports the last result.
- Both original images stay bundled. The GPU material is an independent
  runtime representation, not the complex editable SVG gradient mesh master.
  This stage makes no claim of lower installed size, memory, or energy use.

## Device validation (not yet run)

1. Build the existing Lab profile from this branch; do not ship/merge first.
2. Confirm the setting is absent in a production release build. Lab starts
   with the original asset; flip both faces and compare against toggle ON.
3. Compare crop/placement, edges and texture at phone and tablet dimensions,
   light/dark backgrounds, and iOS + Android WebView transparency.
4. Exercise tap, double tap, long press, slow drag both directions, sigil,
   moon whisper, Quick Calm, onboarding and returning to Home.
5. Toggle repeatedly, navigate away/background, rotate device, return; confirm
   no blank or opaque frame, stuck renderer or gesture hijack. Check last status.
6. Assess GPU/memory and thermal/battery impact with profiler; compare PNG mode.
   Test low-end device, context loss/WebView unavailable and fallback.
7. Run `npm ci`, `npm run typecheck` and `npm test` in the app checkout.

## Validation available before device build

The fitted Home shader compiled, linked and rendered under Mesa GLES2;
both prior Guardian shader passes were rendered under Mesa in the prototype.
A Node WebGL test double verified both local HTML draw paths (one draw for
Inner, three for Guardian), bounded resolution, fallback on missing context,
GL error and context loss. Full React Native build, typecheck/Jest and mobile
performance were not available in the editing environment. New Jest tests
cover resolution and generated document syntax.
