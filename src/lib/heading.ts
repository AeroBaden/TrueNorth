import { normalizeDeg } from './angles';

export interface SensorReading {
  heading: number;
  /** True when the reading is referenced to magnetic/true north rather than a drifting relative frame. */
  absolute: boolean;
  /** Platform-reported accuracy in degrees (iOS webkitCompassAccuracy). -1 means uncalibrated. */
  accuracy: number | null;
  /** Forward/back tilt in degrees, 0 when the phone lies flat. */
  pitch: number;
  /** Left/right tilt in degrees. */
  roll: number;
}

function screenAngle(): number {
  const orientation = window.screen?.orientation;
  if (orientation && typeof orientation.angle === 'number') return orientation.angle;
  const legacy = (window as unknown as { orientation?: number }).orientation;
  return typeof legacy === 'number' ? legacy : 0;
}

function pitchFromBeta(beta: number): number {
  if (beta > 90) return 180 - beta;
  if (beta < -90) return -180 - beta;
  return beta;
}

/**
 * Resolves a compass heading from a device orientation event.
 *
 * W3C alpha is the counter-clockwise azimuth of the device's top edge: 0 when
 * the top points north, 90 when it points west. Heading is therefore -alpha.
 * Beta tells which way the phone is pitched; past vertical the top edge points
 * the other way, so the heading flips by 180 degrees.
 */
export function readHeading(event: DeviceOrientationEvent): SensorReading | null {
  const rawAccuracy = (event as DeviceOrientationEvent & { webkitCompassAccuracy?: number })
    .webkitCompassAccuracy;
  const accuracy =
    typeof rawAccuracy === 'number' && Number.isFinite(rawAccuracy) ? rawAccuracy : null;

  const beta = typeof event.beta === 'number' && Number.isFinite(event.beta) ? event.beta : 0;
  const gamma = typeof event.gamma === 'number' && Number.isFinite(event.gamma) ? event.gamma : 0;
  const pitch = pitchFromBeta(beta);
  const roll = gamma;

  const iosHeading = (event as DeviceOrientationEvent & { webkitCompassHeading?: number })
    .webkitCompassHeading;
  if (typeof iosHeading === 'number' && Number.isFinite(iosHeading)) {
    return {
      heading: normalizeDeg(iosHeading + screenAngle()),
      absolute: true,
      accuracy,
      pitch,
      roll,
    };
  }

  const { alpha } = event;
  if (typeof alpha !== 'number' || !Number.isFinite(alpha)) return null;

  return {
    heading: normalizeDeg(360 - alpha + (beta > 90 ? 180 : 0) + screenAngle()),
    absolute: event.absolute === true,
    accuracy,
    pitch,
    roll,
  };
}
