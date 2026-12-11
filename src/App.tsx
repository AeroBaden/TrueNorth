import { useEffect, useMemo, useRef, useState } from 'react';
import { Dial, type CompassStyle } from './components/Dial';
import { Settings } from './components/Settings';
import { GpsPanel } from './components/GpsPanel';
import { Waypoints } from './components/Waypoints';
import { TrackRadar } from './components/TrackRadar';
import { Sos } from './components/Sos';
import { Logo } from './components/Logo';
import { useAppActive } from './hooks/useAppActive';
import { useCompass } from './hooks/useCompass';
import { useGps } from './hooks/useGps';
import { useOnlineCorrection } from './hooks/useOnlineCorrection';
import { useSatellites } from './hooks/useSatellites';
import { usePersistentState } from './hooks/usePersistentState';
import { hapticTick } from './lib/haptics';
import { normalizeDeg, padDegrees, padTwo, shortestDelta } from './lib/angles';
import { detectLang, STRINGS, type Lang } from './i18n';
import {
  bearingDegrees,
  type CoordFormat,
  type UnitSystem,
  type Waypoint,
} from './lib/geo';
import { formatSunBadge, getSunTimes } from './lib/sun';
import { getMoonPosition, getSunPosition } from './lib/sky';
import {
  isNative,
  setKeepAwake,
  startWidgetService,
  updateWidgetHeading,
} from './lib/native';
import type { Theme } from './theme';

function SettingsIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      width="20"
      height="20"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      aria-hidden="true"
    >
      <path d="M4 7h9M17 7h3M4 12h3M11 12h9M4 17h7M15 17h5" />
      <circle cx="15" cy="7" r="2" />
      <circle cx="9" cy="12" r="2" />
      <circle cx="13" cy="17" r="2" />
    </svg>
  );
}

function signedAngle(value: number): string {
  const rounded = Math.round(value);
  const sign = rounded > 0 ? '+' : rounded < 0 ? '-' : '';
  return `${sign}${String(Math.abs(rounded)).padStart(2, '0')}°`;
}

/** Moves a base mark from app version 1.0 into the waypoint list. */
function initialWaypoints(): Waypoint[] {
  try {
    const raw = window.localStorage.getItem('truenorth.base');
    if (!raw) return [];
    const base = JSON.parse(raw) as { latitude?: number; longitude?: number } | null;
    if (
      base &&
      Number.isFinite(base.latitude) &&
      Number.isFinite(base.longitude) &&
      base.latitude != null &&
      base.longitude != null
    ) {
      return [
        { id: 'base', name: 'Base', latitude: base.latitude, longitude: base.longitude },
      ];
    }
  } catch {
    /* ignore a broken legacy value */
  }
  return [];
}

export default function App() {
  const appActive = useAppActive();
  const [mode, setMode] = usePersistentState<'eco' | 'perf'>('truenorth.mode', 'eco');
  const [theme, setTheme] = usePersistentState<Theme>('truenorth.theme', 'oled');
  const [hapticsOn, setHapticsOn] = usePersistentState('truenorth.haptics', true);
  const [lang, setLang] = usePersistentState<Lang>('truenorth.lang', detectLang());
  const [compassStyle, setCompassStyle] = usePersistentState<CompassStyle>(
    'truenorth.style',
    'precision',
  );
  const [units, setUnits] = usePersistentState<UnitSystem>('truenorth.units', 'metric');
  const [coordFormat, setCoordFormat] = usePersistentState<CoordFormat>(
    'truenorth.coords',
    'decimal',
  );
  const [reference, setReference] = usePersistentState<'mag' | 'true'>('truenorth.reference', 'mag');
  const [keepAwake, setKeepAwakeOn] = usePersistentState('truenorth.keepawake', false);
  const [waypoints, setWaypoints] = usePersistentState<Waypoint[]>(
    'truenorth.waypoints',
    initialWaypoints,
  );
  const [activePointId, setActivePointId] = usePersistentState<string | null>(
    'truenorth.waypoint',
    null,
  );
  const [sunNow, setSunNow] = useState(() => Date.now());
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [locked, setLocked] = useState<number | null>(null);

  const { heading, hz, accuracy, sensor, tilt, needsPermission, permissionDenied, requestAccess } =
    useCompass(mode, appActive);
  const gps = useGps(appActive);
  const online = useOnlineCorrection(appActive ? gps.fix : null);
  const satellites = useSatellites(appActive && gps.fix != null);
  const aviation = compassStyle === 'aviation';
  const hasFix = gps.fix != null;

  // The sun, moon and sunlight badge only need a slow clock; the compass keeps its own rate.
  useEffect(() => {
    if (!hasFix) return;
    setSunNow(Date.now());
    const id = window.setInterval(() => setSunNow(Date.now()), 30000);
    return () => window.clearInterval(id);
  }, [hasFix]);

  const s = STRINGS[lang];

  useEffect(() => {
    document.documentElement.lang = lang;
    document.documentElement.dataset.theme = theme;
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', theme === 'light' ? '#f2f1ec' : '#000000');
  }, [lang, theme]);

  const hapticsRef = useRef(hapticsOn);
  hapticsRef.current = hapticsOn;
  const sectorRef = useRef<number | null>(null);
  const lastTickRef = useRef(0);

  // Tick once when the heading crosses north, east, south or west.
  useEffect(() => {
    if (heading == null) {
      sectorRef.current = null;
      return;
    }
    const sector = Math.floor(normalizeDeg(heading) / 90);
    if (sectorRef.current == null) {
      sectorRef.current = sector;
      return;
    }
    if (sector !== sectorRef.current) {
      sectorRef.current = sector;
      const now = performance.now();
      if (hapticsRef.current && now - lastTickRef.current > 650) {
        lastTickRef.current = now;
        void hapticTick();
      }
    }
  }, [heading]);

  const declination = online.declination ?? gps.fix?.declination ?? null;
  const useTrue = reference === 'true';
  // The card, the course bug and the waypoint arrow all use the selected frame.
  const frameOffset = useTrue ? (declination ?? 0) : 0;
  const displayHeading = heading != null ? normalizeDeg(heading + frameOffset) : null;
  const trueHeading =
    heading != null && declination != null ? normalizeDeg(heading + declination) : null;
  const isLevel = tilt != null && Math.abs(tilt.pitch) <= 3 && Math.abs(tilt.roll) <= 3;

  // The bug is stored as a magnetic bearing and shown in the selected frame.
  const setBug = () => {
    if (heading == null) return;
    setLocked(Math.round(normalizeDeg(heading)) % 360);
    if (hapticsOn) void hapticTick();
  };

  const clearBug = () => {
    setLocked(null);
    if (hapticsOn) void hapticTick();
  };

  const lockedDisplay = locked != null ? normalizeDeg(locked + frameOffset) : null;
  const deviation =
    lockedDisplay != null && displayHeading != null
      ? shortestDelta(displayHeading, lockedDisplay)
      : null;
  const onCourse = deviation != null && Math.abs(deviation) < 0.5;
  const deviationText =
    deviation == null
      ? '—'
      : onCourse
        ? '00°'
        : `${deviation > 0 ? '+' : '-'}${padTwo(deviation)}° ${deviation > 0 ? 'R' : 'L'}`;
  const scaleMark = 50 + (Math.max(-30, Math.min(30, deviation ?? 0)) / 30) * 50;
  const reciprocal = displayHeading != null ? normalizeDeg(displayHeading + 180) : null;

  const activePoint = waypoints.find((point) => point.id === activePointId) ?? waypoints[0] ?? null;
  const baseBearingTrue =
    activePoint && gps.fix
      ? bearingDegrees(
          gps.fix.latitude,
          gps.fix.longitude,
          activePoint.latitude,
          activePoint.longitude,
        )
      : null;
  const baseBearing =
    baseBearingTrue != null
      ? normalizeDeg(baseBearingTrue - (useTrue ? 0 : (declination ?? 0)))
      : null;

  const dayKey = new Date(sunNow).toDateString();
  const sunTimes = useMemo(() => {
    if (!aviation || !gps.fix) return null;
    return (
      online.sunTimes ?? getSunTimes(new Date(sunNow), gps.fix.latitude, gps.fix.longitude)
    );
  }, [aviation, gps.fix?.latitude, gps.fix?.longitude, dayKey, online.sunTimes]);
  const sunBadge = useMemo(
    () => (sunTimes ? formatSunBadge(sunTimes, sunNow, lang) : null),
    [sunTimes, sunNow, lang],
  );

  const sunAzimuth = useMemo(() => {
    if (!gps.fix) return null;
    const position = getSunPosition(new Date(sunNow), gps.fix.latitude, gps.fix.longitude);
    return position.altitude > -0.9 ? position.azimuth : null;
  }, [gps.fix?.latitude, gps.fix?.longitude, sunNow]);

  const moonAzimuth = useMemo(() => {
    if (!gps.fix) return null;
    const position = getMoonPosition(new Date(sunNow), gps.fix.latitude, gps.fix.longitude);
    return position.altitude > -0.9 ? position.azimuth : null;
  }, [gps.fix?.latitude, gps.fix?.longitude, sunNow]);

  const addWaypoint = () => {
    if (!gps.fix) return;
    const point: Waypoint = {
      id: `${Date.now().toString(36)}`,
      name: `${s.pointDefault} ${waypoints.length + 1}`,
      latitude: gps.fix.latitude,
      longitude: gps.fix.longitude,
    };
    setWaypoints((prev) => [...prev, point]);
    setActivePointId(point.id);
    if (hapticsOn) void hapticTick();
  };

  const selectWaypoint = (id: string) => {
    setActivePointId(id);
    if (hapticsOn) void hapticTick();
  };

  const renameWaypoint = (id: string, name: string) => {
    setWaypoints((prev) => prev.map((point) => (point.id === id ? { ...point, name } : point)));
  };

  const deleteWaypoint = (id: string) => {
    setWaypoints((prev) => prev.filter((point) => point.id !== id));
    if (activePointId === id) setActivePointId(null);
    if (hapticsOn) void hapticTick();
  };

  // The home screen widget shows the last heading pushed from here.
  const widgetHeading = useRef<number | null>(null);
  widgetHeading.current = displayHeading;
  useEffect(() => {
    if (!isNative) return;
    const id = window.setInterval(() => {
      if (widgetHeading.current != null) void updateWidgetHeading(widgetHeading.current);
    }, 4000);
    return () => window.clearInterval(id);
  }, []);

  // Start the widget service every time the app comes back to the front.
  // A widget that was added while the app was in the background needs this.
  useEffect(() => {
    if (!isNative || !appActive) return;
    void startWidgetService();
  }, [appActive]);

  useEffect(() => {
    void setKeepAwake(keepAwake && appActive);
    return () => {
      void setKeepAwake(false);
    };
  }, [keepAwake, appActive]);

  const tone =
    needsPermission || sensor === 'missing'
      ? 'idle'
      : sensor !== 'live'
        ? 'idle'
        : accuracy === 'calibrate'
          ? 'warn'
          : 'ok';

  const sensorLabel = needsPermission
    ? s.accessShort
    : sensor === 'missing'
      ? s.noSensorShort
      : sensor === 'live'
        ? s.live
        : s.acquiring;

  const shortAccuracy =
    sensor !== 'live' || needsPermission || accuracy === 'unknown'
      ? '—'
      : accuracy === 'high'
        ? s.accuracyShortHigh
        : accuracy === 'fair'
          ? s.accuracyShortGood
          : s.accuracyShortCalibrate;

  return (
    <div className="app" data-theme={theme}>
      <header className="top">
        <div className="brand">
          <Logo />
          <span className="brand__name">{s.appName}</span>
          <span className="brand__sub">{s.brandSub}</span>
        </div>
        <div className="ref" role="group" aria-label={s.heading}>
          <button
            type="button"
            aria-pressed={!useTrue}
            onClick={() => setReference('mag')}
          >
            MAG
          </button>
          <button type="button" aria-pressed={useTrue} onClick={() => setReference('true')}>
            TRUE
          </button>
        </div>
        <button
          type="button"
          className="icon-btn"
          aria-label={s.settings}
          onClick={() => setSettingsOpen(true)}
        >
          <SettingsIcon />
        </button>
      </header>

      <main className="main">
        <div className="statusbar">
          <div className="statusbar__group">
            <span className={`led led--${tone}`} aria-hidden="true" />
            <span>{sensorLabel}</span>
            <span className="statusbar__hz">{sensor === 'live' ? `${hz} Hz` : '—'}</span>
          </div>
          <div className="modes" role="group" aria-label={s.sensorMode}>
            <button type="button" aria-pressed={mode === 'eco'} onClick={() => setMode('eco')}>
              ECO
            </button>
            <button type="button" aria-pressed={mode === 'perf'} onClick={() => setMode('perf')}>
              PERF
            </button>
          </div>
          <span className={`statusbar__acc acc--${tone}`}>{shortAccuracy}</span>
        </div>

        <div className="dial-wrap">
          <Dial
            heading={displayHeading}
            locked={lockedDisplay}
            mode={mode}
            sensor={sensor}
            style={compassStyle}
            lang={lang}
            baseBearing={baseBearing}
            sunBadge={sunBadge}
            sunAzimuth={sunAzimuth}
            moonAzimuth={moonAzimuth}
            declination={declination}
            reference={useTrue ? 'true' : 'mag'}
            referenceLabel={useTrue ? 'TRUE' : 'MAG'}
            onSetLock={setBug}
          />

          {(needsPermission || permissionDenied) && (
            <div className="sensor-gate">
              <span className="sensor-gate__title">
                {permissionDenied ? s.accessDenied : s.sensorAccess}
              </span>
              <p>{permissionDenied ? s.accessDeniedBody : s.sensorAccessBody}</p>
              <button type="button" className="mini" onClick={() => void requestAccess()}>
                {permissionDenied ? s.tryAgain : s.enableCompass}
              </button>
            </div>
          )}

          <span className="corner corner--tl" aria-hidden="true" />
          <span className="corner corner--tr" aria-hidden="true" />
          <span className="corner corner--bl" aria-hidden="true" />
          <span className="corner corner--br" aria-hidden="true" />
        </div>

        <section className="panel" aria-label={s.courseBug}>
          <div className="panel__head">
            <span className="panel__title">{s.courseBug}</span>
            <button
              type="button"
              className={`mini${locked != null ? ' mini--active' : ''}`}
              onClick={locked != null ? clearBug : setBug}
              disabled={displayHeading == null}
            >
              {locked != null ? s.clear : s.set}
            </button>
          </div>
          {locked != null ? (
            <>
              <div className="course">
                <div className="metric">
                  <span className="metric__label">{s.bug}</span>
                  <span className="metric__value">
                    {lockedDisplay != null ? `${padDegrees(lockedDisplay)}°` : '—'}
                  </span>
                </div>
                <div className="metric metric--right">
                  <span className="metric__label">
                    {onCourse ? s.onCourse : (deviation ?? 0) > 0 ? s.turnRight : s.turnLeft}
                  </span>
                  <span className={`metric__value${onCourse ? ' metric__value--ok' : ''}`}>
                    {deviationText}
                  </span>
                </div>
              </div>
              <div className="devscale" aria-hidden="true">
                <span className="devscale__track" />
                <span className="devscale__mid" />
                <span className="devscale__mark" style={{ left: `${scaleMark}%` }} />
              </div>
            </>
          ) : (
            <p className="course-hint">{s.tapToSet}</p>
          )}
          <div className="course-back">
            <span className="metric__label">{s.backBearing}</span>
            <span className="course-back__deg">{reciprocal != null ? `${padDegrees(reciprocal)}°` : '—'}</span>
          </div>
        </section>

        <section className="panel" aria-label={s.nav}>
          <div className="panel__head">
            <span className="panel__title">{s.nav}</span>
            <span className={`flag${isLevel ? ' is-on' : ''}`}>{s.level}</span>
          </div>
          <div className="data-grid">
            <div className="cell">
              <span className="cell__label">{s.mag}</span>
              <span className="cell__value">{heading != null ? `${padDegrees(heading)}°` : '—'}</span>
            </div>
            <div className="cell">
              <span className="cell__label">{s.trueHeading}</span>
              <span className="cell__value">
                {trueHeading != null ? `${padDegrees(trueHeading)}°` : '—'}
              </span>
            </div>
            <div className="cell">
              <span className="cell__label">{s.pitch}</span>
              <span className="cell__value">{tilt ? signedAngle(tilt.pitch) : '—'}</span>
            </div>
            <div className="cell">
              <span className="cell__label">{s.roll}</span>
              <span className="cell__value">{tilt ? signedAngle(tilt.roll) : '—'}</span>
            </div>
          </div>
        </section>

        <GpsPanel
          lang={lang}
          fix={gps.fix}
          status={gps.status}
          error={gps.error}
          updatedAt={gps.updatedAt}
          auto={gps.auto}
          onToggleAuto={gps.toggleAuto}
          satellites={satellites}
          units={units}
          coordFormat={coordFormat}
          declination={declination}
          onlineSource={online.source}
          onRefresh={() => void gps.refresh()}
        />

        <Waypoints
          lang={lang}
          points={waypoints}
          activeId={activePoint?.id ?? null}
          fix={gps.fix}
          onAdd={addWaypoint}
          onSelect={selectWaypoint}
          onDelete={deleteWaypoint}
          onRename={renameWaypoint}
        />

        <TrackRadar lang={lang} enabled={appActive} />

        <Sos lang={lang} />
      </main>

      <Settings
        open={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        lang={lang}
        onLang={setLang}
        theme={theme}
        onTheme={setTheme}
        compassStyle={compassStyle}
        onCompassStyle={setCompassStyle}
        units={units}
        onUnits={setUnits}
        coordFormat={coordFormat}
        onCoordFormat={setCoordFormat}
        haptics={hapticsOn}
        onHaptics={setHapticsOn}
        keepAwake={keepAwake}
        onKeepAwake={setKeepAwakeOn}
        mode={mode}
        onMode={setMode}
        accuracy={accuracy}
        sensor={sensor}
      />
    </div>
  );
}
