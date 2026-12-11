/**
 * Offline sun and moon position.
 *
 * Compact low-precision equations in the style of SunCalc: Julian day, solar
 * mean anomaly and ecliptic longitude, sidereal time, then azimuth and
 * altitude. No network, no tables, no dependencies. Accuracy is a few degrees,
 * which is enough to spot a magnetometer that is off by a lot.
 */

const RAD = Math.PI / 180;
const DAY_MS = 86400000;
const J1970 = 2440588;
const J2000 = 2451545;
const OBLIQUITY = RAD * 23.4397;
const SUN_DISTANCE_KM = 149598000;
const sin = Math.sin;
const cos = Math.cos;

/** Position on the sky: degrees clockwise from true north, degrees above the horizon. */
export interface SkyPoint {
  azimuth: number;
  altitude: number;
}

/** Moon position plus the lit fraction of its disc, 0..1. */
export interface MoonPoint extends SkyPoint {
  illumination: number;
}

function toDays(date: Date): number {
  return date.valueOf() / DAY_MS - 0.5 + J1970 - J2000;
}

function siderealTime(days: number, lw: number): number {
  return RAD * (280.16 + 360.9856235 * days) - lw;
}

function rightAscension(l: number, b: number): number {
  return Math.atan2(
    sin(l) * cos(OBLIQUITY) - Math.tan(b) * sin(OBLIQUITY),
    cos(l),
  );
}

function declination(l: number, b: number): number {
  return Math.asin(sin(b) * cos(OBLIQUITY) + cos(b) * sin(OBLIQUITY) * sin(l));
}

/** Hour angle, latitude and declination to an angle measured from south, in radians. */
function azimuthFromSouth(hourAngle: number, phi: number, dec: number): number {
  return Math.atan2(
    sin(hourAngle),
    cos(hourAngle) * sin(phi) - Math.tan(dec) * cos(phi),
  );
}

function altitude(hourAngle: number, phi: number, dec: number): number {
  return Math.asin(
    sin(phi) * sin(dec) + cos(phi) * cos(dec) * cos(hourAngle),
  );
}

function normalizeDeg(value: number): number {
  return ((value % 360) + 360) % 360;
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function sunCoords(days: number): { ra: number; dec: number } {
  const meanAnomaly = RAD * (357.5291 + 0.98560028 * days);
  const center =
    RAD *
    (1.9148 * sin(meanAnomaly) +
      0.02 * sin(2 * meanAnomaly) +
      0.0003 * sin(3 * meanAnomaly));
  const perihelion = RAD * 102.9372;
  const longitude = meanAnomaly + center + perihelion + Math.PI;
  return {
    ra: rightAscension(longitude, 0),
    dec: declination(longitude, 0),
  };
}

function moonCoords(days: number): { ra: number; dec: number; dist: number } {
  const meanLongitude = RAD * (218.316 + 13.176396 * days);
  const meanAnomaly = RAD * (134.963 + 13.064993 * days);
  const meanDistance = RAD * (93.272 + 13.22935 * days);
  const longitude = meanLongitude + RAD * 6.289 * sin(meanAnomaly);
  const latitude = RAD * 5.128 * sin(meanDistance);
  const dist = 385001 - 20905 * cos(meanAnomaly);
  return {
    ra: rightAscension(longitude, latitude),
    dec: declination(longitude, latitude),
    dist,
  };
}

function invalidPoint(): SkyPoint {
  return { azimuth: 0, altitude: -90 };
}

/**
 * Sun azimuth and altitude for a point on Earth.
 * Azimuth is degrees clockwise from true north (0..360), altitude is degrees.
 */
export function getSunPosition(date: Date, lat: number, lon: number): SkyPoint {
  if (!Number.isFinite(lat) || !Number.isFinite(lon) || Number.isNaN(date.valueOf())) {
    return invalidPoint();
  }
  const d = toDays(date);
  const lw = -lon * RAD;
  const phi = lat * RAD;
  const sun = sunCoords(d);
  const hourAngle = siderealTime(d, lw) - sun.ra;
  return {
    azimuth: normalizeDeg(azimuthFromSouth(hourAngle, phi, sun.dec) * (180 / Math.PI) + 180),
    altitude: altitude(hourAngle, phi, sun.dec) * (180 / Math.PI),
  };
}

/**
 * Moon azimuth, altitude and illuminated fraction for a point on Earth.
 * Azimuth is degrees clockwise from true north (0..360), altitude is degrees.
 */
export function getMoonPosition(date: Date, lat: number, lon: number): MoonPoint {
  if (!Number.isFinite(lat) || !Number.isFinite(lon) || Number.isNaN(date.valueOf())) {
    return { ...invalidPoint(), illumination: 0 };
  }
  const d = toDays(date);
  const lw = -lon * RAD;
  const phi = lat * RAD;
  const sun = sunCoords(d);
  const moon = moonCoords(d);
  const hourAngle = siderealTime(d, lw) - moon.ra;

  const elongation = Math.acos(
    clamp(
      sin(sun.dec) * sin(moon.dec) +
        cos(sun.dec) * cos(moon.dec) * cos(sun.ra - moon.ra),
      -1,
      1,
    ),
  );
  const phaseAngle = Math.atan2(
    SUN_DISTANCE_KM * sin(elongation),
    moon.dist - SUN_DISTANCE_KM * cos(elongation),
  );

  return {
    azimuth: normalizeDeg(azimuthFromSouth(hourAngle, phi, moon.dec) * (180 / Math.PI) + 180),
    altitude: altitude(hourAngle, phi, moon.dec) * (180 / Math.PI),
    illumination: clamp((1 + cos(phaseAngle)) / 2, 0, 1),
  };
}
