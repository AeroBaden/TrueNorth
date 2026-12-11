import { useCallback, useEffect, useRef, useState } from 'react';
import { normalizeDeg, shortestDelta } from '../lib/angles';
import { readHeading, type SensorReading } from '../lib/heading';

export type SensorMode = 'eco' | 'perf';
export type SensorAccuracy = 'high' | 'fair' | 'calibrate' | 'unknown';
export type SensorState = 'starting' | 'live' | 'missing';

export interface Tilt {
  pitch: number;
  roll: number;
}

export interface CompassApi {
  heading: number | null;
  hz: number;
  accuracy: SensorAccuracy;
  sensor: SensorState;
  tilt: Tilt | null;
  needsPermission: boolean;
  permissionDenied: boolean;
  requestAccess: () => Promise<void>;
}

/** Eco mode processes samples at 10 Hz. */
const ECO_INTERVAL_MS = 100;
/** Low-pass time constants, in seconds. */
const ECO_TAU = 0.16;
const PERF_TAU = 0.012;
const TILT_TAU = 0.12;

interface RawSample {
  h: number;
  t: number;
  absolute: boolean;
  accuracy: number | null;
}

type OrientationWithPermission = typeof window.DeviceOrientationEvent & {
  requestPermission?: () => Promise<PermissionState>;
};

export function useCompass(mode: SensorMode, appActive: boolean): CompassApi {
  const [heading, setHeading] = useState<number | null>(null);
  const [hz, setHz] = useState(0);
  const [accuracy, setAccuracy] = useState<SensorAccuracy>('unknown');
  const [sensor, setSensor] = useState<SensorState>('starting');
  const [tilt, setTilt] = useState<Tilt | null>(null);
  const [needsPermission, setNeedsPermission] = useState(false);
  const [permissionDenied, setPermissionDenied] = useState(false);
  const [permission, setPermission] = useState<'ready' | 'prompt' | 'denied'>('ready');

  const modeRef = useRef(mode);
  modeRef.current = mode;
  const smoothedRef = useRef<number | null>(null);
  const shownRef = useRef<number | null>(null);
  const tiltRef = useRef<Tilt | null>(null);
  const tiltShownRef = useRef('');
  const lastSampleAtRef = useRef(0);
  const sampleTimesRef = useRef<number[]>([]);
  const rawRef = useRef<RawSample[]>([]);

  // iOS 13+ needs an explicit, user-driven sensor permission request.
  useEffect(() => {
    const orientation = window.DeviceOrientationEvent as OrientationWithPermission | undefined;
    if (typeof orientation?.requestPermission === 'function') {
      setNeedsPermission(true);
      setPermission('prompt');
    }
  }, []);

  const requestAccess = useCallback(async () => {
    const orientation = window.DeviceOrientationEvent as OrientationWithPermission | undefined;
    if (typeof orientation?.requestPermission === 'function') {
      try {
        const answer = await orientation.requestPermission();
        if (answer === 'granted') {
          setPermission('ready');
          setNeedsPermission(false);
          setPermissionDenied(false);
        } else {
          setPermission('denied');
          setPermissionDenied(true);
          setNeedsPermission(false);
        }
      } catch {
        setPermission('denied');
        setPermissionDenied(true);
        setNeedsPermission(false);
      }
      return;
    }
    setPermission('ready');
    setNeedsPermission(false);
  }, []);

  useEffect(() => {
    if (!appActive || permission !== 'ready') return;

    let disposed = false;
    let pending: SensorReading | null = null;
    let lastAbsoluteAt = 0;
    let seenSample = false;
    let ecoTimer = 0;
    let rafId = 0;

    smoothedRef.current = null;
    shownRef.current = null;
    tiltRef.current = null;
    tiltShownRef.current = '';
    lastSampleAtRef.current = 0;
    sampleTimesRef.current = [];
    rawRef.current = [];
    setTilt(null);

    const commit = () => {
      const value = smoothedRef.current;
      if (value == null) return;
      const rounded = Math.round(value * 10) / 10;
      if (shownRef.current !== rounded) {
        shownRef.current = rounded;
        setHeading(value);
      }

      const currentTilt = tiltRef.current;
      if (currentTilt) {
        const pitch = Math.round(currentTilt.pitch);
        const roll = Math.round(currentTilt.roll);
        const key = `${pitch}:${roll}`;
        if (tiltShownRef.current !== key) {
          tiltShownRef.current = key;
          setTilt({ pitch, roll });
        }
      }
    };

    const ingest = (reading: SensorReading, now: number) => {
      const previous = smoothedRef.current;
      const dt = lastSampleAtRef.current
        ? Math.min(Math.max((now - lastSampleAtRef.current) / 1000, 0.004), 0.25)
        : 0;

      if (previous == null) {
        smoothedRef.current = reading.heading;
      } else {
        const tau = modeRef.current === 'eco' ? ECO_TAU : PERF_TAU;
        const alpha = 1 - Math.exp(-dt / tau);
        smoothedRef.current = normalizeDeg(previous + shortestDelta(previous, reading.heading) * alpha);
      }

      const previousTilt = tiltRef.current;
      if (previousTilt == null) {
        tiltRef.current = { pitch: reading.pitch, roll: reading.roll };
      } else if (dt > 0) {
        const tiltAlpha = 1 - Math.exp(-dt / TILT_TAU);
        tiltRef.current = {
          pitch: previousTilt.pitch + (reading.pitch - previousTilt.pitch) * tiltAlpha,
          roll: previousTilt.roll + (reading.roll - previousTilt.roll) * tiltAlpha,
        };
      }

      lastSampleAtRef.current = now;
      seenSample = true;

      sampleTimesRef.current.push(now);
      rawRef.current.push({
        h: reading.heading,
        t: now,
        absolute: reading.absolute,
        accuracy: reading.accuracy,
      });

      const timeCutoff = now - 2000;
      while (sampleTimesRef.current.length > 0 && sampleTimesRef.current[0] < timeCutoff) {
        sampleTimesRef.current.shift();
      }
      while (rawRef.current.length > 0 && rawRef.current[0].t < now - 2000) {
        rawRef.current.shift();
      }

      if (!disposed) setSensor('live');
    };

    const onOrientation = (event: DeviceOrientationEvent, absoluteChannel: boolean) => {
      const now = performance.now();
      const reading = readHeading(event);
      if (!reading) return;
      // Prefer the absolute sensor stream; ignore the relative stream while it is fresh.
      if (!absoluteChannel && lastAbsoluteAt > 0 && now - lastAbsoluteAt < 3000) return;
      if (absoluteChannel || reading.absolute) lastAbsoluteAt = now;

      if (modeRef.current === 'perf') {
        ingest(reading, now);
      } else {
        pending = reading;
      }
    };

    const absoluteHandler = (event: DeviceOrientationEvent) => onOrientation(event, true);
    const relativeHandler = (event: DeviceOrientationEvent) => onOrientation(event, false);

    window.addEventListener('deviceorientationabsolute', absoluteHandler, true);
    window.addEventListener('deviceorientation', relativeHandler, true);

    if (modeRef.current === 'perf') {
      const loop = () => {
        if (disposed) return;
        commit();
        rafId = window.requestAnimationFrame(loop);
      };
      rafId = window.requestAnimationFrame(loop);
    } else {
      ecoTimer = window.setInterval(() => {
        if (!pending) return;
        const sample = pending;
        pending = null;
        ingest(sample, performance.now());
        commit();
      }, ECO_INTERVAL_MS);
    }

    const statsTimer = window.setInterval(() => {
      if (disposed) return;
      const now = performance.now();
      // Average over two seconds so the 10 Hz eco rate reads as 10, not 11.
      const recent = sampleTimesRef.current.filter((t) => t > now - 2000).length / 2;
      setHz(Math.round(recent));

      if (seenSample && now - lastSampleAtRef.current > 2000) {
        setSensor('missing');
        setHz(0);
      }

      const raw = rawRef.current;
      if (raw.length === 0) {
        setAccuracy('unknown');
        return;
      }

      let platformAccuracy: number | null = null;
      let hasRelative = false;
      for (const sample of raw) {
        if (sample.accuracy != null) platformAccuracy = sample.accuracy;
        if (!sample.absolute) hasRelative = true;
      }

      if (platformAccuracy != null) {
        if (platformAccuracy < 0) setAccuracy('calibrate');
        else if (platformAccuracy <= 20) setAccuracy('high');
        else setAccuracy('fair');
        return;
      }

      let sin = 0;
      let cos = 0;
      for (const sample of raw) {
        const rad = (sample.h * Math.PI) / 180;
        sin += Math.sin(rad);
        cos += Math.cos(rad);
      }
      const mean = (Math.atan2(sin, cos) * 180) / Math.PI;
      let squared = 0;
      for (const sample of raw) {
        const delta = shortestDelta(mean, sample.h);
        squared += delta * delta;
      }
      const rms = Math.sqrt(squared / raw.length);

      if (raw.length < 8) setAccuracy('unknown');
      else if (hasRelative || rms > 3) setAccuracy('calibrate');
      else if (rms > 1.4) setAccuracy('fair');
      else setAccuracy('high');
    }, 500);

    const missingTimer = window.setTimeout(() => {
      if (!disposed && !seenSample) setSensor('missing');
    }, 2600);

    return () => {
      disposed = true;
      window.removeEventListener('deviceorientationabsolute', absoluteHandler, true);
      window.removeEventListener('deviceorientation', relativeHandler, true);
      window.clearInterval(ecoTimer);
      window.clearInterval(statsTimer);
      window.clearTimeout(missingTimer);
      window.cancelAnimationFrame(rafId);
      pending = null;
      smoothedRef.current = null;
      shownRef.current = null;
      lastSampleAtRef.current = 0;
      sampleTimesRef.current = [];
    };
  }, [appActive, permission, mode]);

  return {
    heading,
    hz,
    accuracy,
    sensor,
    tilt,
    needsPermission,
    permissionDenied,
    requestAccess,
  };
}
