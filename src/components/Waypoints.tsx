import { STRINGS, cardinalFor, type Lang } from '../i18n';
import {
  bearingDegrees,
  distanceMeters,
  formatDistance,
  type GpsFix,
  type Waypoint,
} from '../lib/geo';

interface WaypointsProps {
  lang: Lang;
  points: Waypoint[];
  activeId: string | null;
  fix: GpsFix | null;
  onAdd: () => void;
  onSelect: (id: string) => void;
  onDelete: (id: string) => void;
  onRename: (id: string, name: string) => void;
}

export function Waypoints({
  lang,
  points,
  activeId,
  fix,
  onAdd,
  onSelect,
  onDelete,
  onRename,
}: WaypointsProps) {
  const s = STRINGS[lang];

  return (
    <section className="panel" aria-label={s.waypoints}>
      <div className="panel__head">
        <span className="panel__title">{s.waypoints}</span>
        <span className="panel__status">
          {points.length > 0 ? `${points.length}` : ''}
        </span>
        <div className="panel__actions">
          <button type="button" className="mini" onClick={onAdd} disabled={!fix}>
            + {s.addWaypoint}
          </button>
        </div>
      </div>

      {points.length === 0 ? (
        <p className="wp-empty">{s.noWaypoints}</p>
      ) : (
        <ul className="wp-list">
          {points.map((point) => {
            const active = point.id === activeId;
            const distance = fix
              ? distanceMeters(fix.latitude, fix.longitude, point.latitude, point.longitude)
              : null;
            const bearing = fix
              ? bearingDegrees(fix.latitude, fix.longitude, point.latitude, point.longitude)
              : null;
            return (
              <li key={point.id} className={`wp${active ? ' is-active' : ''}`}>
                <button
                  type="button"
                  className="wp__select"
                  aria-pressed={active}
                  aria-label={`${s.usePoint}: ${point.name}`}
                  onClick={() => onSelect(point.id)}
                >
                  <span className="wp__dot" aria-hidden="true" />
                </button>
                <input
                  className="wp__name"
                  value={point.name}
                  aria-label={s.waypointName}
                  maxLength={18}
                  spellCheck={false}
                  onChange={(event) => onRename(point.id, event.target.value)}
                  onFocus={() => onSelect(point.id)}
                />
                <span className="wp__dist">
                  {distance != null ? formatDistance(distance) : '—'}
                </span>
                <span className="wp__brg">
                  {bearing != null ? cardinalFor(bearing, lang) : '—'}
                </span>
                <button
                  type="button"
                  className="wp__del"
                  aria-label={`${s.deletePoint}: ${point.name}`}
                  onClick={() => onDelete(point.id)}
                >
                  <svg
                    viewBox="0 0 24 24"
                    width="12"
                    height="12"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.8"
                    strokeLinecap="round"
                    aria-hidden="true"
                  >
                    <path d="M6 6l12 12M18 6 6 18" />
                  </svg>
                </button>
              </li>
            );
          })}
        </ul>
      )}
      {points.length > 0 && <p className="wp-hint">{s.waypointHint}</p>}
    </section>
  );
}
