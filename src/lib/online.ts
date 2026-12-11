import type { SunTimes } from './sun';

/**
 * Online correction for sun times and magnetic declination.
 * Both requests are optional: on any failure the caller keeps the offline value.
 */

const TIMEOUT_MS = 9000;
const NOAA_KEY = 'zNEw7';

interface SunriseResult {
  status?: string;
  results?: {
    sunset?: string;
    civil_twilight_end?: string;
    civil_twilight_begin?: string;
  };
}

interface DeclinationResult {
  result?: Array<{ declination?: number | string }>;
}

function offline(): boolean {
  return typeof navigator !== 'undefined' && navigator.onLine === false;
}

function validPoint(latitude: number, longitude: number): boolean {
  return (
    Number.isFinite(latitude) &&
    Number.isFinite(longitude) &&
    Math.abs(latitude) <= 90 &&
    Math.abs(longitude) <= 180
  );
}

async function getJson<T>(url: string, signal?: AbortSignal): Promise<T | null> {
  if (offline()) return null;

  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), TIMEOUT_MS);
  const forwardAbort = () => controller.abort();
  signal?.addEventListener('abort', forwardAbort);

  try {
    const response = await fetch(url, {
      signal: controller.signal,
      headers: { Accept: 'application/json' },
      cache: 'no-store',
    });
    if (!response.ok) return null;
    return (await response.json()) as T;
  } catch {
    return null;
  } finally {
    window.clearTimeout(timer);
    signal?.removeEventListener('abort', forwardAbort);
  }
}

function parseDate(value: string | undefined): Date | null {
  if (!value) return null;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

/** Sunset and civil twilight for one day from sunrise-sunset.org. */
export async function fetchSunTimesOnline(
  date: Date,
  latitude: number,
  longitude: number,
  signal?: AbortSignal,
): Promise<SunTimes | null> {
  if (!validPoint(latitude, longitude)) return null;

  const day = [
    date.getFullYear(),
    String(date.getMonth() + 1).padStart(2, '0'),
    String(date.getDate()).padStart(2, '0'),
  ].join('-');
  const url =
    'https://api.sunrise-sunset.org/json?formatted=0' +
    `&lat=${latitude.toFixed(4)}&lng=${longitude.toFixed(4)}&date=${day}`;

  const data = await getJson<SunriseResult>(url, signal);
  if (!data || data.status !== 'OK' || !data.results) return null;

  const sunset = parseDate(data.results.sunset);
  const civilDusk = parseDate(data.results.civil_twilight_end);
  const civilDawn = parseDate(data.results.civil_twilight_begin);
  if (!sunset || !civilDusk) return null;

  return { sunset, civilDusk, civilDawn };
}

/** Magnetic declination for the current position from NOAA/NCEI. */
export async function fetchDeclinationOnline(
  latitude: number,
  longitude: number,
  signal?: AbortSignal,
): Promise<number | null> {
  if (!validPoint(latitude, longitude)) return null;

  const url =
    'https://www.ngdc.noaa.gov/geomag-web/calculators/calculateDeclination' +
    `?lat1=${latitude.toFixed(4)}&lon1=${longitude.toFixed(4)}` +
    `&resultFormat=json&key=${NOAA_KEY}`;

  const data = await getJson<DeclinationResult>(url, signal);
  const value = Number(data?.result?.[0]?.declination);
  return Number.isFinite(value) && Math.abs(value) <= 180 ? value : null;
}
