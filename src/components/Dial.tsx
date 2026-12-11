import { memo } from 'react';
import { padDegrees, shortestDelta } from '../lib/angles';
import { cardinalFor, fill, STRINGS, type Lang } from '../i18n';
import type { SunBadge } from '../lib/sun';
import type { SensorMode, SensorState } from '../hooks/useCompass';

export type CompassStyle = 'minimal' | 'precision' | 'aviation';
export const COMPASS_STYLES: readonly CompassStyle[] = ['minimal', 'precision', 'aviation'];

const MINIMAL_TICKS = Array.from({ length: 36 }, (_, index) => index * 10);
const PRECISION_TICKS = Array.from({ length: 180 }, (_, index) => index * 2);
const AVIATION_TICKS = Array.from({ length: 72 }, (_, index) => index * 5);
const NUMBERS = Array.from({ length: 12 }, (_, index) => index * 30);

function polar(deg: number, radius: number) {
  const rad = ((deg - 90) * Math.PI) / 180;
  return { x: 200 + radius * Math.cos(rad), y: 200 + radius * Math.sin(rad) };
}

const Rose = memo(function Rose({ style, lang }: { style: CompassStyle; lang: Lang }) {
  const letters =
    lang === 'de'
      ? [
          { label: 'N', deg: 0 },
          { label: 'O', deg: 90 },
          { label: 'S', deg: 180 },
          { label: 'W', deg: 270 },
        ]
      : [
          { label: 'N', deg: 0 },
          { label: 'E', deg: 90 },
          { label: 'S', deg: 180 },
          { label: 'W', deg: 270 },
        ];

  const cardinalNodes = (radius: number, size: number) =>
    letters.map(({ label, deg }) => (
      <g key={label} transform={`rotate(${deg} 200 200)`}>
        <text
          className={`cardinal${label === 'N' ? ' cardinal--north' : ''}`}
          x="200"
          y={200 - radius}
          textAnchor="middle"
          dominantBaseline="central"
          fontSize={size}
        >
          {label}
        </text>
      </g>
    ));

  const numberNodes = (radius: number) =>
    NUMBERS.map((deg) => (
      <g key={`number-${deg}`} transform={`rotate(${deg} 200 200)`}>
        <text
          className="num"
          x="200"
          y={200 - radius}
          textAnchor="middle"
          dominantBaseline="central"
        >
          {String(deg).padStart(3, '0')}
        </text>
      </g>
    ));

  if (style === 'minimal') {
    return (
      <g>
        <circle className="bezel" cx="200" cy="200" r="196" />
        {MINIMAL_TICKS.map((deg) => {
          const major = deg % 30 === 0;
          const from = polar(deg, major ? 175 : 185);
          const to = polar(deg, 192);
          return (
            <line
              key={deg}
              className={`tick ${major ? 'tick--major' : 'tick--minor'}${deg === 0 ? ' tick--north' : ''}`}
              x1={from.x}
              y1={from.y}
              x2={to.x}
              y2={to.y}
              strokeWidth={major ? 1.6 : 1}
            />
          );
        })}
        {cardinalNodes(150, 17)}
      </g>
    );
  }

  if (style === 'precision') {
    return (
      <g>
        <circle className="bezel" cx="200" cy="200" r="196" />
        <circle className="bezel bezel--core" cx="200" cy="200" r="96" />
        {PRECISION_TICKS.map((deg) => {
          const major = deg % 30 === 0;
          const medium = deg % 10 === 0;
          const from = polar(deg, major ? 166 : medium ? 172 : 177);
          const to = polar(deg, 186);
          return (
            <line
              key={deg}
              className={`tick ${major ? 'tick--major' : medium ? 'tick--medium' : 'tick--minor'}`}
              x1={from.x}
              y1={from.y}
              x2={to.x}
              y2={to.y}
              strokeWidth={major ? 2 : medium ? 1.2 : 1}
            />
          );
        })}
        {numberNodes(146)}
        {cardinalNodes(118, 17)}
        <path className="north-pointer" d="M200 3 L206 18 L194 18 Z" />
      </g>
    );
  }

  return (
    <g>
      <circle className="bezel" cx="200" cy="200" r="196" />
      <circle className="bezel bezel--inner" cx="200" cy="200" r="189" />
      {AVIATION_TICKS.map((deg) => {
        const major = deg % 30 === 0;
        const medium = deg % 10 === 0;
        const from = polar(deg, major ? 164 : medium ? 174 : 181);
        const to = polar(deg, 188);
        return (
          <line
            key={deg}
            className={`tick ${major ? 'tick--major' : medium ? 'tick--medium' : 'tick--minor'}`}
            x1={from.x}
            y1={from.y}
            x2={to.x}
            y2={to.y}
            strokeWidth={major ? 2.2 : medium ? 1.2 : 1}
          />
        );
      })}
      {numberNodes(148)}
      {cardinalNodes(116, 15)}
      <path className="north-pointer" d="M200 3 L206 18 L194 18 Z" />
    </g>
  );
});

interface DialProps {
  heading: number | null;
  locked: number | null;
  mode: SensorMode;
  sensor: SensorState;
  style: CompassStyle;
  lang: Lang;
  baseBearing: number | null;
  sunBadge: SunBadge | null;
  onSetLock: () => void;
}

export function Dial({
  heading,
  locked,
  mode,
  sensor,
  style,
  lang,
  baseBearing,
  sunBadge,
  onSetLock,
}: DialProps) {
  const s = STRINGS[lang];
  const fixedCard = style === 'aviation';
  const roseAngle = fixedCard || heading == null ? 0 : -heading;
  const bugAngle = fixedCard
    ? (locked ?? 0)
    : heading == null || locked == null
      ? 0
      : shortestDelta(heading, locked);
  const baseAngle =
    baseBearing == null
      ? 0
      : fixedCard || heading == null
        ? baseBearing
        : shortestDelta(heading, baseBearing);
  const hasHeading = heading != null;

  const label =
    heading != null
      ? fill(s.dialAria, {
          deg: padDegrees(heading),
          card: cardinalFor(heading, lang),
        })
      : s.dialEmptyAria;

  return (
    <div
      className="dial"
      role="button"
      tabIndex={0}
      aria-label={label}
      onClick={() => {
        if (hasHeading) onSetLock();
      }}
      onKeyDown={(event) => {
        if (!hasHeading) return;
        if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault();
          onSetLock();
        }
      }}
    >
      {!fixedCard && <span className="lubber" aria-hidden="true" />}
      <svg className="dial__svg" viewBox="0 0 400 400" aria-hidden="true" focusable="false">
        <g
          className={`rose rose--${mode}`}
          style={{ transform: `rotate(${roseAngle}deg)`, transformOrigin: '200px 200px' }}
        >
          <Rose style={style} lang={lang} />
        </g>

        {fixedCard && heading != null && (
          <g
            className={`needle-group needle-group--${mode}`}
            style={{ transform: `rotate(${heading}deg)`, transformOrigin: '200px 200px' }}
          >
            <path className="needle" d="M200 14 L203.2 118 L200 126 L196.8 118 Z" />
          </g>
        )}

        {fixedCard && <circle className="readout-mask" cx="200" cy="200" r="92" />}

        {locked != null && (
          <g className="bug" transform={`rotate(${bugAngle} 200 200)`}>
            <line className="bug__stem" x1="200" y1="6" x2="200" y2="16" />
            <circle className="bug__dot" cx="200" cy="11" r="2.6" />
          </g>
        )}

        {baseBearing != null && (fixedCard || hasHeading) && (
          <g className="base-mark" transform={`rotate(${baseAngle} 200 200)`} aria-hidden="true">
            <path d="M200 26 L206 14 L194 14 Z" />
          </g>
        )}
      </svg>

      <div className="readout" aria-hidden="true">
        <span className="readout__label">{s.heading}</span>
        <span className="readout__deg">
          {heading != null ? padDegrees(heading) : '---'}
          {heading != null && <span className="readout__unit">°</span>}
        </span>
        <span className="readout__card">
          {heading != null
            ? cardinalFor(heading, lang)
            : sensor === 'missing'
              ? s.noSensor
              : s.acquiring}
        </span>
        {style === 'aviation' && sunBadge && (
          <span className="readout__sun">
            <span className="readout__sun-label">{s.sunset}</span> <span>{sunBadge.sunset}</span>
            <b className={sunBadge.remaining ? '' : 'is-night'}>
              VFR {sunBadge.remaining ?? s.nightShort}
            </b>
          </span>
        )}
      </div>
    </div>
  );
}
