# Sandhyā for Galaxy Watch (Wear OS)

A standalone Wear OS app (Wear OS 3+, e.g. Galaxy Watch 4 Classic) with the same uttama kāla
windows and languages as the web app in `public/`.

- **App:** countdown to the next sandhyā (centred, "left" below it while it is on), today's three
  windows with prāyaścitta deadlines, the verse and rule. Settings: reminders, location,
  time format (Auto follows the watch's 24-hour setting, or 12-hour / 24-hour) and language.
- **Tile:** next sandhyā, its window and a live countdown.
- **Complication:** a countdown for any watch face (short and long text).
- **Reminders:** exact alarms on the watch 30, 15 and 0 minutes before each uttama kāla,
  without the phone or the push server. Location is refreshed every time the app opens.

## How it stays in step with the web app

- `core/` is a Kotlin port of `public/sun.js` and `public/schedule.js`. `GoldenTest` checks it
  against what the JavaScript computes (`tools/gen-golden.mjs`), to the millisecond.
- The text comes from `public/i18n.js` through `tools/gen-i18n.mjs` (`app/src/main/assets/i18n.json`).
  CI fails if either generated file is out of date: run both scripts after changing `public/`.

## Build

GitHub Actions (`.github/workflows/wear.yml`) builds a signed APK on every push that touches the
watch app and attaches it to the run as `sandhya-watch-apk`. Signing uses the repository secrets
`WEAR_KEYSTORE_B64`, `WEAR_KEYSTORE_PASSWORD` and `WEAR_KEY_ALIAS`; without them the APK is signed
with a throwaway debug key and can't update an installed copy.

Locally (needs the Android SDK in `ANDROID_HOME`): `./gradlew :core:test :app:testDebugUnitTest :app:assembleRelease`.
`testDebugUnitTest` also renders the screens to `app/build/outputs/roborazzi/`.

## Install on the watch (sideloading)

1. On the watch: Settings → About watch → Software → tap **Software version** 5 times.
2. Settings → Developer options: turn on **ADB debugging** and **Wireless debugging**.
3. On a computer on the same Wi-Fi, with Google's platform-tools: `adb pair <ip:port>` (code shown
   under Wireless debugging → Pair new device), then `adb connect <ip:port>` and
   `adb install app-release.apk`.
4. Open Sandhyā on the watch and allow location, notifications and exact alarms.

If your phone's reminders also reach the watch, turn off Sandhyā (or Chrome) in
Galaxy Wearable → Notifications so each reminder buzzes once.
