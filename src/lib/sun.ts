/**
 * Sunset and civil twilight, computed offline from date, latitude and longitude.
 * Equations after the NOAA solar calculator, no network and no tables.
 */
const RAD = Math.PI / 180;
const DAY_MS = 86400000;
const J1970 = 2440588;
const J2000 = 2451545;
const OBLIQUITY = RAD * 23.4397;
const sin = Math.sin;
const cos = Math.cos;

export interface SunTimes {
  sunset: Date | null;
  civilDusk: Date | null;
  civilDawn: Date | null;
}

export interface SunBadge {
  sunset: string;
  remaining: string | null;
}

function toDays(date: Date): number {
  return date.valueOf() / DAY_MS - 0.5 + J1970 - J2000;
}

function fromJulian(julian: number): Date {
  return new Date((julian + 0.5 - J1970) * DAY_MS);
}

function solarMeanAnomaly(days: number): number {
  return RAD * (357.5291 + 0.98560028 * days);
}

function eclipticLongitude(meanAnomaly: number): number {
  const c =
    RAD *
    (1.9148 * sin(meanAnomaly) + 0.02 * sin(2 * meanAnomaly) + 0.0003 * sin(3 * meanAnomaly));
  const p = RAD * 102.9372;
  return meanAnomaly + c + p + Math.PI;
}

function declination(longitude: number): number {
  return Math.asin(sin(OBLIQUITY) * sin(longitude));
}

function julianCycle(days: number, lw: number): number {
  return Math.round(days - 0.0009 - lw / (2 * Math.PI));
}

function approxTransit(hourAngle: number, lw: number, cycle: number): number {
  return 0.0009 + (hourAngle + lw) / (2 * Math.PI) + cycle;
}

function solarTransitJ(transit: number, meanAnomaly: number, longitude: number): number {
  return J2000 + transit + 0.0053 * sin(meanAnomaly) - 0.0069 * sin(2 * longitude);
}

/** Hour angle for a given solar altitude, or null when the sun never reaches it. */
function hourAngle(altitude: number, latitude: number, dec: number): number | null {
  const c =
    (sin(altitude) - sin(latitude) * sin(dec)) / (cos(latitude) * cos(dec));
  if (!Number.isFinite(c) || c < -1 || c > 1) return null;
  return Math.acos(c);
}

function setJulian(
  altitude: number,
  lw: number,
  latitude: number,
  dec: number,
  cycle: number,
  meanAnomaly: number,
  longitude: number,
): number | null {
  const angle = hourAngle(altitude, latitude, dec);
  if (angle == null) return null;
  return solarTransitJ(
    approxTransit(angle, lw, cycle),
    meanAnomaly,
    longitude,
  );
}

export function getSunTimes(date: Date, latitude: number, longitude: number): SunTimes {
  if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) {
    return { sunset: null, civilDusk: null, civilDawn: null };
  }

  const lw = -longitude * RAD;
  const phi = latitude * RAD;
  const days = toDays(date);
  const cycle = julianCycle(days, lw);
  const transit = approxTransit(0, lw, cycle);
  const meanAnomaly = solarMeanAnomaly(transit);
  const longitudeEcliptic = eclipticLongitude(meanAnomaly);
  const dec = declination(longitudeEcliptic);
  const noonJ = solarTransitJ(transit, meanAnomaly, longitudeEcliptic);

  const sunsetJ = setJulian(-0.833 * RAD, lw, phi, dec, cycle, meanAnomaly, longitudeEcliptic);
  const civilJ = setJulian(-6 * RAD, lw, phi, dec, cycle, meanAnomaly, longitudeEcliptic);

  return {
    sunset: sunsetJ == null ? null : fromJulian(sunsetJ),
    civilDusk: civilJ == null ? null : fromJulian(civilJ),
    // The morning is symmetric around solar noon.
    civilDawn: civilJ == null ? null : fromJulian(2 * noonJ - civilJ),
  };
}

/**
 * Sunset clock time plus the minutes left until civil twilight ends.
 * remaining is null outside daylight (before civil dawn or after civil dusk).
 */
export function formatSunBadge(
  times: SunTimes,
  nowMs: number,
  lang: 'de' | 'en',
): SunBadge | null {
  if (!times.sunset || !times.civilDusk) return null;

  const sunset = new Intl.DateTimeFormat(lang === 'de' ? 'de-DE' : 'en-GB', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).format(times.sunset);

  const daylight =
    times.civilDawn != null &&
    nowMs >= times.civilDawn.getTime() &&
    nowMs < times.civilDusk.getTime();

  if (!daylight) return { sunset, remaining: null };

  const minutes = Math.max(0, Math.ceil((times.civilDusk.getTime() - nowMs) / 60000));
  const hours = Math.floor(minutes / 60);
  const mins = minutes % 60;
  return { sunset, remaining: `${hours}:${String(mins).padStart(2, '0')}` };
}
