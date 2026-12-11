# TrueNorth

A minimal tactical compass for Android. Built with Capacitor, React and TypeScript.
No account and no tracking. All core features work offline.

## Features

- Three compass styles: Minimal, Precision and Aviation (fixed card).
- Three themes: OLED black, Light and Night cockpit.
- **MAG / TRUE pill**: switch the heading between magnetic north and true north.
  The local declination comes from the built-in world magnetic model and is
  corrected online when a connection is available.
- **Back bearing**: the 180° reciprocal of the current heading, always visible.
- **Sun and moon markers**: two tiny symbols on the outer edge of the rose show
  where the sun and the moon are right now, computed offline from GPS position
  and time. A quick check that the magnetometer is not disturbed by metal.
- **Waypoints**: save several targets, give them names, see distance and
  cardinal direction for each, and steer with the amber arrow.
- **Quick Settings tile**: start TrueNorth from the Android status bar.
- **Home screen widget**: a styled compass rose that opens the app.
- **Keep screen on**: optional for cockpit and boat use.
- **SOS torch**: hold the SOS button for 1.5 s to blink `··· --- ···` on the
  camera flash, or on the screen when there is no flash.
- **Track recorder**: an offline mini radar. Records a green breadcrumb trail
  every 5 seconds on a black map, with no map download and no network.
- GNSS block: latitude, longitude, altitude, magnetic declination, fix accuracy.
- Native Android satellite status: GPS, GLONASS, Galileo and BeiDou.
- **Aviation daylight badge**: sunset and the remaining VFR daylight until the
  end of civil twilight, only in Aviation style.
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

The native layer lives in `native/`. It adds the GNSS satellite plugin, the
torch and keep-awake plugins, the Quick Settings tile and the home screen
widget. The helper script creates the Capacitor Android project when needed and
copies the native files in:

```bash
npm run build
./scripts/prepare-android.sh
cd android
./gradlew assembleDebug
```

The APK is written to `android/app/build/outputs/apk/debug/app-debug.apk`.

GitHub Actions runs the same steps on every push and uploads `app-debug-apk`
as a workflow artifact. See `.github/workflows/build-apk.yml`. A push to `main`
also publishes a debug-signed APK as a GitHub release.

## Offline first

All compass, GPS, waypoint, sun, moon and track calculations run on the device.
With a connection the app may send the current coordinates to sunrise-sunset.org
and NOAA/NCEI to correct sun times and declination; no other data is sent and
there is no account. Offline the built-in models are used, which can differ
from official tables by a few minutes or a few degrees. Displayed clock times
use the device time zone.

## Permissions

- `ACCESS_FINE_LOCATION` and `ACCESS_COARSE_LOCATION` for GNSS, waypoints and the track.
- `VIBRATE` for haptic ticks.
- Camera flash is used only for the SOS signal; there is no camera permission.
- Motion sensors are used through the WebView sensor API; no permission is declared.
