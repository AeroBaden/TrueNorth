import { useMemo } from 'react';
import { useTrack } from '../hooks/useTrack';
import { distanceMeters, formatDistance } from '../lib/geo';

const SIZE = 240;
const PAD = 18;
/** Minimum span in metres so a single point still fills the frame. */
const MIN_SPAN_M = 20;

const T = {
  de: {
    title: 'Spur',
    start: 'Start',
    stop: 'Stop',
    clear: 'Löschen',
    running: 'Aufzeichnung',
    idle: 'Bereit',
    empty: 'Noch keine Punkte',
    distance: 'Strecke',
    points: 'Punkte',
    hint: 'Nur auf dem Gerät. Kein Karten-Download.',
    denied: 'Standort-Freigabe fehlt',
    unavailable: 'Standort nicht verfügbar',
    north: 'N',
  },
  en: {
    title: 'Track',
    start: 'Start',
    stop: 'Stop',
    clear: 'Clear',
    running: 'Recording',
    idle: 'Ready',
    empty: 'No points yet',
    distance: 'Distance',
    points: 'Points',
    hint: 'On device only. No map download.',
    denied: 'Location permission missing',
    unavailable: 'Location unavailable',
    north: 'N',
  },
} as const;

interface TrackRadarProps {
  lang: 'de' | 'en';
  enabled: boolean;
}

interface Projected {
  x: number;
  y: number;
}

export function TrackRadar({ lang, enabled }: TrackRadarProps) {
  const t = T[lang];
  const { points, recording, start, stop, clear, error } = useTrack(enabled);
  const s = { ...t };

  const total = useMemo(() => {
    let sum = 0;
    for (let i = 1; i < points.length; i += 1) {
      sum += distanceMeters(
        points[i - 1].latitude,
        points[i - 1].longitude,
        points[i].latitude,
        points[i].longitude,
      );
    }
    return sum;
  }, [points]);

  const projected = useMemo(() => {
    if (points.length === 0) return { path: [] as Projected[], span: 0, scaleLabel: '' };
    const origin = points[0];
    const cosLat = Math.cos((origin.latitude * Math.PI) / 180);
    const local = points.map((point) => ({
      x: (point.longitude - origin.longitude) * 111320 * cosLat,
      y: (point.latitude - origin.latitude) * 110540,
    }));
    const xs = local.map((p) => p.x);
    const ys = local.map((p) => p.y);
    const minX = Math.min(...xs);
    const maxX = Math.max(...xs);
    const minY = Math.min(...ys);
    const maxY = Math.max(...ys);
    const span = Math.max(maxX - minX, maxY - minY, MIN_SPAN_M);
    const scale = (SIZE - 2 * PAD) / span;
    const midX = (minX + maxX) / 2;
    const midY = (minY + maxY) / 2;
    return {
      path: local.map((p) => ({
        x: SIZE / 2 + (p.x - midX) * scale,
        y: SIZE / 2 - (p.y - midY) * scale,
      })),
      span,
      scaleLabel: formatDistance(span),
    };
  }, [points]);

  const last = projected.path[projected.path.length - 1] ?? null;
  const first = projected.path[0] ?? null;
  const grid = [0.25, 0.5, 0.75];

  return (
    <section className="panel track" aria-label={s.title}>
      <div className="panel__head">
        <span className="panel__title">{s.title}</span>
        <span className="panel__status">{recording ? s.running : s.idle}</span>
        <div className="panel__actions">
          {points.length > 0 && (
            <button type="button" className="mini" onClick={clear}>
              {s.clear}
            </button>
          )}
          <button
            type="button"
            className={`mini${recording ? ' mini--active' : ''}`}
            aria-pressed={recording}
            onClick={recording ? stop : start}
          >
            {recording ? s.stop : s.start}
          </button>
        </div>
      </div>

      <div className="track__map">
        <svg
          className="track__svg"
          viewBox={`0 0 ${SIZE} ${SIZE}`}
          role="img"
          aria-label={s.title}
        >
          {grid.map((fraction) => (
            <g key={fraction} className="track__grid">
              <line x1={SIZE * fraction} y1={0} x2={SIZE * fraction} y2={SIZE} />
              <line x1={0} y1={SIZE * fraction} x2={SIZE} y2={SIZE * fraction} />
            </g>
          ))}

          <text className="track__north" x={SIZE / 2} y={PAD - 6} textAnchor="middle">
            {s.north}
          </text>

          {projected.path.length > 1 && (
            <polyline
              className="track__path"
              points={projected.path.map((p) => `${p.x},${p.y}`).join(' ')}
            />
          )}

          {first && <circle className="track__start" cx={first.x} cy={first.y} r={3.2} />}
          {last && <circle className="track__now" cx={last.x} cy={last.y} r={3.6} />}
        </svg>

        {points.length === 0 && <span className="track__empty">{s.empty}</span>}
        {projected.scaleLabel && (
          <span className="track__scale">{projected.scaleLabel}</span>
        )}
      </div>

      <div className="track__stats">
        <span>
          {s.distance} <b>{formatDistance(total)}</b>
        </span>
        <span>
          {s.points} <b>{points.length}</b>
        </span>
        <span className="track__hint">{s.hint}</span>
      </div>

      {error && (
        <p className="track__error" role="status">
          {error === 'denied' ? s.denied : s.unavailable}
        </p>
      )}
    </section>
  );
}
