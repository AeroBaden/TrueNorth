import { useEffect } from 'react';
import { STRINGS, type Lang } from '../i18n';
import { COMPASS_STYLES, type CompassStyle } from './Dial';
import { THEMES, type Theme } from '../theme';
import {
  COORD_FORMATS,
  UNIT_SYSTEMS,
  type CoordFormat,
  type UnitSystem,
} from '../lib/geo';
import type { SensorAccuracy, SensorMode, SensorState } from '../hooks/useCompass';

interface SettingsProps {
  open: boolean;
  onClose: () => void;
  lang: Lang;
  onLang: (lang: Lang) => void;
  theme: Theme;
  onTheme: (theme: Theme) => void;
  compassStyle: CompassStyle;
  onCompassStyle: (style: CompassStyle) => void;
  units: UnitSystem;
  onUnits: (units: UnitSystem) => void;
  coordFormat: CoordFormat;
  onCoordFormat: (format: CoordFormat) => void;
  haptics: boolean;
  onHaptics: (value: boolean) => void;
  keepAwake: boolean;
  onKeepAwake: (value: boolean) => void;
  mode: SensorMode;
  onMode: (mode: SensorMode) => void;
  accuracy: SensorAccuracy;
  sensor: SensorState;
}

function StylePreview({ style }: { style: CompassStyle }) {
  const ticks =
    style === 'minimal'
      ? [0, 90, 180, 270]
      : style === 'precision'
        ? Array.from({ length: 12 }, (_, index) => index * 30)
        : Array.from({ length: 8 }, (_, index) => index * 45);

  return (
    <svg
      className="style-preview"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1"
      aria-hidden="true"
    >
      <circle cx="12" cy="12" r="9" opacity="0.45" />
      {ticks.map((deg) => {
        const rad = ((deg - 90) * Math.PI) / 180;
        const inner = style === 'minimal' ? 7.2 : 7.8;
        return (
          <line
            key={deg}
            x1={12 + Math.cos(rad) * inner}
            y1={12 + Math.sin(rad) * inner}
            x2={12 + Math.cos(rad) * 9}
            y2={12 + Math.sin(rad) * 9}
          />
        );
      })}
      {style === 'aviation' ? (
        <path d="M12 12 L16.2 5.8" strokeWidth="1.6" />
      ) : (
        <circle cx="12" cy="12" r="1.1" fill="currentColor" stroke="none" />
      )}
      {style === 'precision' && <circle cx="12" cy="12" r="3.6" opacity="0.35" />}
    </svg>
  );
}

function CheckIcon() {
  return (
    <svg
      className="option__check"
      viewBox="0 0 24 24"
      width="16"
      height="16"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M5 12.5 10 17.5 19 6.5" />
    </svg>
  );
}

export function Settings({
  open,
  onClose,
  lang,
  onLang,
  theme,
  onTheme,
  compassStyle,
  onCompassStyle,
  units,
  onUnits,
  coordFormat,
  onCoordFormat,
  haptics,
  onHaptics,
  keepAwake,
  onKeepAwake,
  mode,
  onMode,
  accuracy,
  sensor,
}: SettingsProps) {
  const s = STRINGS[lang];

  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    const previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', onKey);
      document.body.style.overflow = previous;
    };
  }, [open, onClose]);

  if (!open) return null;

  const styleLabels: Record<CompassStyle, string> = {
    minimal: s.styleMinimal,
    precision: s.stylePrecision,
    aviation: s.styleAviation,
  };

  const unitLabels: Record<UnitSystem, string> = {
    metric: s.unitsMetric,
    imperial: s.unitsImperial,
    both: s.unitsBoth,
  };

  const unitSubs: Record<UnitSystem, string> = {
    metric: s.unitsMetricSub,
    imperial: s.unitsImperialSub,
    both: s.unitsBothSub,
  };

  const lonEast = lang === 'de' ? 'O' : 'E';

  const coordExamples: Record<CoordFormat, string> = {
    decimal: `52.52001° N · 013.40495° ${lonEast}`,
    dms: `52°31'12.0" N · 013°24'17.8" ${lonEast}`,
  };

  const themeLabels: Record<Theme, string> = {
    oled: s.themeOled,
    light: s.themeLight,
    night: s.themeNight,
  };

  const accuracyLabel =
    sensor === 'missing'
      ? s.noSensor
      : accuracy === 'calibrate'
        ? s.accuracyCalibrate
        : accuracy === 'high'
          ? s.accuracyHigh
          : accuracy === 'fair'
            ? s.accuracyGood
            : s.acquiring;

  return (
    <div className="sheet" role="dialog" aria-modal="true" aria-label={s.settings}>
      <header className="sheet__bar">
        <span className="sheet__title">{s.settings}</span>
        <button type="button" className="sheet__close" onClick={onClose} aria-label={s.close} autoFocus>
          <svg
            viewBox="0 0 24 24"
            width="18"
            height="18"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.6"
            strokeLinecap="round"
            aria-hidden="true"
          >
            <path d="M6 6l12 12M18 6 6 18" />
          </svg>
        </button>
      </header>

      <div className="sheet__body">
        <section className="group">
          <h2>{s.theme}</h2>
          {THEMES.map((value) => (
            <button
              key={value}
              type="button"
              className="option"
              aria-pressed={theme === value}
              onClick={() => onTheme(value)}
            >
              <span className="option__body option__body--row">
                <span className={`swatch swatch--${value}`} aria-hidden="true" />
                <span>{themeLabels[value]}</span>
              </span>
              <CheckIcon />
            </button>
          ))}
        </section>

        <section className="group">
          <h2>{s.language}</h2>
          <button
            type="button"
            className="option"
            aria-pressed={lang === 'en'}
            onClick={() => onLang('en')}
          >
            <span>English</span>
            <CheckIcon />
          </button>
          <button
            type="button"
            className="option"
            aria-pressed={lang === 'de'}
            onClick={() => onLang('de')}
          >
            <span>Deutsch</span>
            <CheckIcon />
          </button>
        </section>

        <section className="group">
          <h2>{s.compassStyle}</h2>
          {COMPASS_STYLES.map((style) => (
            <button
              key={style}
              type="button"
              className="option"
              aria-pressed={compassStyle === style}
              onClick={() => onCompassStyle(style)}
            >
              <span className="option__body option__body--row">
                <StylePreview style={style} />
                <span>{styleLabels[style]}</span>
              </span>
              <CheckIcon />
            </button>
          ))}
        </section>

        <section className="group">
          <h2>{s.units}</h2>
          {UNIT_SYSTEMS.map((value) => (
            <button
              key={value}
              type="button"
              className="option"
              aria-pressed={units === value}
              onClick={() => onUnits(value)}
            >
              <span className="option__body">
                <span>{unitLabels[value]}</span>
                <span className="option__sub">{unitSubs[value]}</span>
              </span>
              <CheckIcon />
            </button>
          ))}
        </section>

        <section className="group">
          <h2>{s.coordinates}</h2>
          {COORD_FORMATS.map((value) => (
            <button
              key={value}
              type="button"
              className="option"
              aria-pressed={coordFormat === value}
              onClick={() => onCoordFormat(value)}
            >
              <span className="option__body">
                <span>{value === 'decimal' ? s.coordDecimal : s.coordDms}</span>
                <span className="option__sub">{coordExamples[value]}</span>
              </span>
              <CheckIcon />
            </button>
          ))}
        </section>

        <section className="group">
          <h2>{s.sensorMode}</h2>
          <button
            type="button"
            className="option"
            aria-pressed={mode === 'eco'}
            onClick={() => onMode('eco')}
          >
            <span className="option__body">
              <span>{s.eco}</span>
              <span className="option__sub">{s.ecoSub}</span>
            </span>
            <CheckIcon />
          </button>
          <button
            type="button"
            className="option"
            aria-pressed={mode === 'perf'}
            onClick={() => onMode('perf')}
          >
            <span className="option__body">
              <span>{s.perf}</span>
              <span className="option__sub">{s.perfSub}</span>
            </span>
            <CheckIcon />
          </button>
          <p className="hint">
            {s.accuracyLine}: {accuracyLabel}
            {accuracy === 'calibrate' ? ` · ${s.calibHint}` : ''}
          </p>
        </section>

        <section className="group">
          <button
            type="button"
            className="option"
            aria-pressed={haptics}
            onClick={() => onHaptics(!haptics)}
          >
            <span>{s.haptics}</span>
            <span className="switch" aria-hidden="true">
              <i />
            </span>
          </button>
        </section>

        <section className="group">
          <h2>{s.display}</h2>
          <button
            type="button"
            className="option"
            aria-pressed={keepAwake}
            onClick={() => onKeepAwake(!keepAwake)}
          >
            <span className="option__body">
              <span>{s.keepAwake}</span>
              <span className="option__sub">{s.keepAwakeSub}</span>
            </span>
            <span className="switch" aria-hidden="true">
              <i />
            </span>
          </button>
        </section>

        <section className="group">
          <h2>{s.about}</h2>
          <div className="about">
            <strong>{s.appName} 1.1</strong>
            <p>{s.aboutBody}</p>
          </div>
        </section>
      </div>
    </div>
  );
}
