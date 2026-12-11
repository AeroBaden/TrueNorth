import { Geolocation } from '@capacitor/geolocation';
import * as geomagnetism from 'geomagnetism';
import { normalizeDeg } from './angles';

export interface GpsFix {
  latitude: number;
  longitude: number;
  altitude: number | null;
  accuracy: number | null;
  declination: number | null;
}

export type GpsErrorKind = 'denied' | 'noFix' | 'unavailable';
export type UnitSystem = 'metric' | 'imperial' | 'both';

export interface BasePoint {
  latitude: number;
  longitude: number;
}

/** A named target the compass can point at. Stored on the device. */
export interface Waypoint extends BasePoint {
  id: string;
  name: string;
}
export type CoordFormat = 'decimal' | 'dms';

export const UNIT_SYSTEMS: readonly UnitSystem[] = ['metric', 'imperial', 'both'];
export const COORD_FORMATS: readonly CoordFormat[] = ['decimal', 'dms'];

/** True when location access was already granted. Never shows a prompt. */
export async function locationGranted(): Promise<boolean> {
  try {
    const status = await Geolocation.checkPermissions();
    return status.location === 'granted';
  } catch {
    return false;
  }
}

/** Reads one GPS fix and computes magnetic declination for that point. */
export async function requestFix(): Promise<GpsFix> {
  try {
    const status = await Geolocation.checkPermissions();
    if (status.location !== 'granted') {
      const requested = await Geolocation.requestPermissions();
      if (requested.location !== 'granted') throw new Error('Location permission denied');
    }
  } catch (error) {
    // Web fallback: the browser prompt runs on getCurrentPosition.
    if (error instanceof Error && /denied/i.test(error.message)) throw error;
  }

  const position = await Geolocation.getCurrentPosition({
    enableHighAccuracy: true,
    timeout: 15000,
    maximumAge: 0,
  });

  const { latitude, longitude, altitude, accuracy } = position.coords;

  let declination: number | null = null;
  try {
    const altKm = typeof altitude === 'number' ? altitude / 1000 : 0;
    const result = geomagnetism.model(new Date()).point([latitude, longitude, altKm]);
    if (Number.isFinite(result.decl)) declination = result.decl;
  } catch {
    declination = null;
  }

  return {
    latitude,
    longitude,
    altitude: typeof altitude === 'number' && Number.isFinite(altitude) ? altitude : null,
    accuracy: typeof accuracy === 'number' && Number.isFinite(accuracy) ? accuracy : null,
    declination,
  };
}

export function formatLatitude(value: number, format: CoordFormat = 'decimal'): string {
  if (format === 'dms') return `${formatDms(value, 2)} ${value >= 0 ? 'N' : 'S'}`;
  const text = Math.abs(value).toFixed(5).padStart(8, '0');
  return `${text}° ${value >= 0 ? 'N' : 'S'}`;
}

export function formatLongitude(
  value: number,
  lang: 'de' | 'en',
  format: CoordFormat = 'decimal',
): string {
  const east = lang === 'de' ? 'O' : 'E';
  if (format === 'dms') return `${formatDms(value, 3)} ${value >= 0 ? east : 'W'}`;
  const text = Math.abs(value).toFixed(5).padStart(9, '0');
  return `${text}° ${value >= 0 ? east : 'W'}`;
}

/** Degrees, minutes and tenths of a second, e.g. 52°31'12.0". */
function formatDms(value: number, degreePad: number): string {
  const abs = Math.abs(value);
  let total = Math.round(abs * 3600 * 10) / 10;
  const degrees = Math.floor(total / 3600);
  total -= degrees * 3600;
  const minutes = Math.floor(total / 60);
  const seconds = total - minutes * 60;
  return `${String(degrees).padStart(degreePad, '0')}°${String(minutes).padStart(2, '0')}'${seconds
    .toFixed(1)
    .padStart(4, '0')}"`;
}

export function metersToFeet(meters: number): number {
  return Math.round(meters * 3.28084);
}

export function formatAltitude(meters: number, units: UnitSystem): string {
  return units === 'imperial' ? `${metersToFeet(meters)} ft` : `${Math.round(meters)} m`;
}

/** Only the "both" mode shows the second unit below the main value. */
export function formatAltitudeSecondary(meters: number, units: UnitSystem): string | null {
  return units === 'both' ? `${metersToFeet(meters)} ft` : null;
}

export function formatAccuracy(meters: number, units: UnitSystem): string {
  return units === 'imperial' ? `±${metersToFeet(meters)} ft` : `±${Math.round(meters)} m`;
}

const EARTH_RADIUS_M = 6371000;

/** Great-circle distance in meters. */
export function distanceMeters(
  fromLat: number,
  fromLon: number,
  toLat: number,
  toLon: number,
): number {
  const dLat = ((toLat - fromLat) * Math.PI) / 180;
  const dLon = ((toLon - fromLon) * Math.PI) / 180;
  const lat1 = (fromLat * Math.PI) / 180;
  const lat2 = (toLat * Math.PI) / 180;
  const h =
    Math.sin(dLat / 2) ** 2 + Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLon / 2) ** 2;
  return 2 * EARTH_RADIUS_M * Math.asin(Math.min(1, Math.sqrt(h)));
}

/** Initial bearing in degrees from the first point to the second. */
export function bearingDegrees(
  fromLat: number,
  fromLon: number,
  toLat: number,
  toLon: number,
): number {
  const lat1 = (fromLat * Math.PI) / 180;
  const lat2 = (toLat * Math.PI) / 180;
  const dLon = ((toLon - fromLon) * Math.PI) / 180;
  const y = Math.sin(dLon) * Math.cos(lat2);
  const x =
    Math.cos(lat1) * Math.sin(lat2) - Math.sin(lat1) * Math.cos(lat2) * Math.cos(dLon);
  return normalizeDeg((Math.atan2(y, x) * 180) / Math.PI);
}

export function formatDistance(meters: number): string {
  if (meters < 1000) return `${Math.round(meters)} m`;
  const km = meters / 1000;
  return `${km < 10 ? km.toFixed(2) : km.toFixed(1)} km`;
}

export function formatDeclination(declination: number, lang: 'de' | 'en'): string {
  const east = lang === 'de' ? 'O' : 'E';
  const sign = declination >= 0 ? '+' : '-';
  return `${sign}${Math.abs(declination).toFixed(1)}° ${declination >= 0 ? east : 'W'}`;
}

export function gpsErrorKind(error: unknown): GpsErrorKind {
  const message = error instanceof Error ? error.message : String(error);
  if (/denied|permission/i.test(message)) return 'denied';
  if (/timeout|timed out/i.test(message)) return 'noFix';
  return 'unavailable';
}
