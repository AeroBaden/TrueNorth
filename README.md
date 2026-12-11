# TrueNorth

A minimal tactical compass for Android. Built with Capacitor, React and TypeScript.
No account and no tracking. All core features work offline.

## Features

- Three compass styles: Minimal, Precision and Aviation (fixed card).
- Three themes: OLED black, Light and Night cockpit.
- GNSS block: latitude, longitude, altitude, magnetic declination, fix accuracy.
- Native Android satellite status: GPS, GLONASS, Galileo and BeiDou.
- **Mark Base / Backtrack**: save the current position and see an amber pointer
  and the live straight-line distance back to it in every compass style.
- **Aviation daylight badge**: sunset and the remaining VFR daylight until the
  end of civil twilight. Calculated from GPS coordinates and the device date,
  fully offline. Only shown in Aviation style.
- **Online correction**: when a connection is available, sunset / civil twilight
  and magnetic declination are refreshed from sunrise-sunset.org and NOAA/NCEI.
  Without a connection the app uses its own offline models.
- German and English UI, metric / imperial / both units, decimal or DMS coordinates.
- Eco 10 Hz and Performance full-rate sensor modes.

## Build

```bash
npm install
npm run build
npm run dev
```

## Android APK

The native layer lives in `native/`. It adds the offline GNSS satellite plugin
and the location permissions. The helper script creates the Capacitor Android
project when needed and copies the native files in:

```bash
npm run build
./scripts/prepare-android.sh
cd android
./gradlew assembleDebug
```

The APK is written to `android/app/build/outputs/apk/debug/app-debug.apk`.

GitHub Actions runs the same steps on every push and uploads `app-debug-apk`
as a workflow artifact. See `.github/workflows/build-apk.yml`.

## Offline first

All compass, GPS, base and sunlight calculations run on the device. With a
connection the app may send the current coordinates to sunrise-sunset.org and
NOAA/NCEI to correct sun times and declination; no other data is sent and there
is no account. Offline the built-in sun model is used, which can differ from
official tables by a few minutes. Displayed clock times use the device time zone.

## Permissions

- `ACCESS_FINE_LOCATION` and `ACCESS_COARSE_LOCATION` for GNSS and the base mark.
- `VIBRATE` for haptic ticks.
- Motion sensors are used through the WebView sensor API; no permission is declared.
