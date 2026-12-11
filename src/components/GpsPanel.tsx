import { STRINGS, type Lang } from '../i18n';
import {
  formatAccuracy,
  formatAltitude,
  formatAltitudeSecondary,
  formatDeclination,
  formatDistance,
  formatLatitude,
  formatLongitude,
  type BasePoint,
  type CoordFormat,
  type GpsErrorKind,
  type GpsFix,
  type UnitSystem,
} from '../lib/geo';
import type { GnssSnapshot } from '../lib/gnss';
import type { GpsStatus } from '../hooks/useGps';
import type { OnlineSource } from '../hooks/useOnlineCorrection';

const ERROR_KEY: Record<GpsErrorKind, 'locationDenied' | 'locationUnavailable' | 'noFix'> = {
  denied: 'locationDenied',
  noFix: 'noFix',
  unavailable: 'locationUnavailable',
};

interface GpsPanelProps {
  lang: Lang;
  fix: GpsFix | null;
  status: GpsStatus;
  error: GpsErrorKind | null;
  updatedAt: number | null;
  auto: boolean;
  onToggleAuto: () => void;
  satellites: GnssSnapshot | null;
  units: UnitSystem;
  coordFormat: CoordFormat;
  base: BasePoint | null;
  baseDistance: number | null;
  declination: number | null;
  onlineSource: OnlineSource;
  onMarkBase: () => void;
  onClearBase: () => void;
  onRefresh: () => void;
}

export function GpsPanel({
  lang,
  fix,
  status,
  error,
  updatedAt,
  auto,
  onToggleAuto,
  satellites,
  units,
  coordFormat,
  base,
  baseDistance,
  declination,
  onlineSource,
  onMarkBase,
  onClearBase,
  onRefresh,
}: GpsPanelProps) {
  const s = STRINGS[lang];
  const loading = status === 'loading';
  const altitude = fix?.altitude ?? null;
  const onlineLabel =
    onlineSource === 'online'
      ? s.onlineNow
      : onlineSource === 'pending'
        ? s.syncing
        : onlineSource === 'offline'
          ? s.offlineNow
          : null;

  const statusLabel = loading
    ? s.gnssAcquiring
    : status === 'error'
      ? s.gnssUnavailable
      : fix
        ? `${s.gnssLocked}${fix.accuracy != null ? ` · ${formatAccuracy(fix.accuracy, units)}` : ''}`
        : s.standby;

  const updatedLabel = updatedAt
    ? new Date(updatedAt).toLocaleTimeString(lang === 'de' ? 'de-DE' : 'en-GB', {
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
        hour12: false,
      })
    : null;

  return (
    <section className="panel" aria-label={s.gnss}>
      <div className="panel__head">
        <span className="panel__title">{s.gnss}</span>
        <span className={`panel__status${loading ? ' is-pending' : ''}`}>{statusLabel}</span>
        <div className="panel__actions">
          <button
            type="button"
            className={`auto-btn${auto ? ' is-on' : ''}`}
            aria-pressed={auto}
            onClick={onToggleAuto}
          >
            {s.auto}
          </button>
          <button type="button" className="mini" onClick={onRefresh} disabled={loading}>
            {fix ? s.update : s.acquire}
          </button>
        </div>
      </div>

      <div className="data-grid">
        <div className="cell">
          <span className="cell__label">{s.latitude}</span>
          <span className="cell__value">
            {fix ? formatLatitude(fix.latitude, coordFormat) : '—'}
          </span>
        </div>
        <div className="cell">
          <span className="cell__label">{s.longitude}</span>
          <span className="cell__value">
            {fix ? formatLongitude(fix.longitude, lang, coordFormat) : '—'}
          </span>
        </div>
        <div className="cell">
          <span className="cell__label">{s.altitude}</span>
          <span className="cell__value">
            {altitude != null ? formatAltitude(altitude, units) : '—'}
            {altitude == null ? (
              <span className="cell__sub">{s.noBarometer}</span>
            ) : (
              formatAltitudeSecondary(altitude, units) && (
                <span className="cell__sub">{formatAltitudeSecondary(altitude, units)}</span>
              )
            )}
          </span>
        </div>
        <div className="cell">
          <span className="cell__label">{s.declination}</span>
          <span className="cell__value">
            {declination != null ? formatDeclination(declination, lang) : '—'}
            <span
              className="cell__sub"
              style={onlineSource === 'online' ? { color: 'var(--accent)' } : undefined}
            >
              {s.magneticToTrue}
              {onlineLabel ? ` · ${onlineLabel}` : ''}
            </span>
          </span>
        </div>
      </div>

      <div className="base-row">
        <span className="panel__title">{s.baseLabel}</span>
        <span className={`base-row__value${base ? '' : ' is-empty'}`}>
          {base ? (baseDistance != null ? formatDistance(baseDistance) : '—') : '—'}
        </span>
        <button
          type="button"
          className="mini"
          onClick={base ? onClearBase : onMarkBase}
          disabled={!base && !fix}
        >
          {base ? s.clearBase : s.markBase}
        </button>
      </div>

      {satellites && satellites.total > 0 && (
        <div className="sat" aria-label={s.satAria}>
          <span className="sat__sum">
            SAT {satellites.used}/{satellites.total}
          </span>
          <span className="sat__item">
            GPS <b>{satellites.gpsUsed}/{satellites.gpsTotal}</b>
          </span>
          <span className="sat__item">
            GLONASS <b>{satellites.glonassUsed}/{satellites.glonassTotal}</b>
          </span>
          <span className="sat__item">
            GALILEO <b>{satellites.galileoUsed}/{satellites.galileoTotal}</b>
          </span>
        </div>
      )}

      {status === 'error' && error ? (
        <p className="panel__error">{s[ERROR_KEY[error]]}</p>
      ) : (
        fix &&
        updatedLabel && (
          <p className="panel__meta">
            {s.updated} {updatedLabel}
          </p>
        )
      )}
    </section>
  );
}
