#!/bin/sh
# Usage: sh scripts/profile-home-orb.sh png-inner 60
# Set ANDROID_SERIAL when multiple devices are connected. Keep Lab Home
# visible and untouched, with fixed brightness, refresh rate and power state.
# Compare repeated runs in alternating order after the same warmup period.
# gfxinfo measures app frames, not device GPU utilization or energy.
# PSS here is for the app process and excludes isolated WebView renderers.
set -eu
label=${1:?Supply a descriptive run label}
seconds=${2:-60}
case "$seconds" in ''|*[!0-9]*) exit 2;; esac
[ "$seconds" -ge 1 ] || exit 2
printf '%s | %ss | ' "$label" "$seconds"
adb shell getprop ro.product.model
adb shell sh -s "$seconds" <<'DEVICE'
set -eu
pkg=com.getinner.app.proceduraldev
check() {
  dumpsys window | grep mCurrentFocus | grep -Fq "$pkg" || {
    echo "Lab lost focus. Discard this run." >&2
    exit 1
  }
  dumpsys battery | grep -E 'powered|temperature:| level:'
}
check
dumpsys gfxinfo "$pkg" reset >/dev/null
sleep "$1"
check
dumpsys gfxinfo "$pkg" | grep -E 'Total frames rendered|Janky frames:|[0-9]th .*percentile:'
dumpsys meminfo "$pkg" | grep -E 'Graphics:|TOTAL PSS:|TOTAL RSS:|WebViews:'
DEVICE
