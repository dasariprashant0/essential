#!/usr/bin/env bash
# Installs the preview APK on the emulator, loads sample data and screenshots every screen in light and
# dark mode. Run by .github/workflows/screens.yml inside android-emulator-runner.
set -euo pipefail
PKG=com.prashantdasari.munshi.preview
SCHEME=lifedesk-preview
OUT=screens
mkdir -p "$OUT"
adb install -r apps/mobile/android/app/build/outputs/apk/release/app-release.apk
adb shell pm grant "$PKG" android.permission.POST_NOTIFICATIONS || true
adb shell settings put global window_animation_scale 0
adb shell settings put global transition_animation_scale 0
adb shell settings put global animator_duration_scale 0
# The emulator's launcher often throws an "isn't responding" dialog over every shot.
adb shell settings put global hide_error_dialogs 1 || true

open_route() { adb shell am start -W -a android.intent.action.VIEW -d "$SCHEME://$1" "$PKG" >/dev/null; sleep "${2:-4}"; }
shot() {
  adb shell am broadcast -a android.intent.action.CLOSE_SYSTEM_DIALOGS >/dev/null 2>&1 || true
  adb exec-out screencap -p > "$OUT/$1.png"
}

# First run, before any data.
adb shell am start -W -n "$PKG/.MainActivity" >/dev/null
sleep 10
shot 00-welcome

open_route sample 12

for mode in light dark; do
  if [ "$mode" = dark ]; then adb shell cmd uimode night yes; else adb shell cmd uimode night no; fi
  sleep 2
  for route in "" things money you plan expense add add/quick backup alarm-check; do
    open_route "$route"
    name=${route:-today}
    shot "$mode-${name//\//-}"
  done
  # Things month view and the bottom of Money need a gesture.
  open_route money
  adb shell input swipe 540 1800 540 500 300
  sleep 2
  shot "$mode-money-scrolled"
done
adb logcat -d -s ReactNativeJS:V > "$OUT/logcat-js.txt" || true
