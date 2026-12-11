import { useCallback, useEffect, useRef, useState } from 'react';
import { Geolocation } from '@capacitor/geolocation';
import { distanceMeters } from '../lib/geo';

export interface TrackPoint {
  latitude: number;
  longitude: number;
  t: number;
}

export type TrackError = 'denied' | 'unavailable' | null;

/** One breadcrumb every five seconds. */
const SAMPLE_MS = 5000;
/** Points closer than this are dropped to keep the path readable. */
const MIN_DISTANCE_M = 2;
const MAX_POINTS = 2000;

/**
 * Offline breadcrumb recorder. Adds at most one point every five seconds while
 * recording, keeps the newest 2000 points and stores nothing on disk.
 */
export function useTrack(enabled: boolean) {
  const [points, setPoints] = useState<TrackPoint[]>([]);
  const [recording, setRecording] = useState(false);
  const [error, setError] = useState<TrackError>(null);

  const lastRef = useRef<TrackPoint | null>(null);
  const latestRef = useRef<{ latitude: number; longitude: number } | null>(null);

  const addPoint = useCallback((latitude: number, longitude: number) => {
    const now = Date.now();
    const last = lastRef.current;
    if (last) {
      if (now - last.t < SAMPLE_MS - 250) return;
      if (
        distanceMeters(last.latitude, last.longitude, latitude, longitude) <
        MIN_DISTANCE_M
      ) {
        return;
      }
    }
    const point: TrackPoint = { latitude, longitude, t: now };
    lastRef.current = point;
    setPoints((current) => {
      const next = current.length >= MAX_POINTS ? current.slice(1) : current.slice();
      next.push(point);
      return next;
    });
  }, []);

  useEffect(() => {
    if (!recording || !enabled) return;

    let cancelled = false;
    let watchId: string | null = null;

    const begin = async () => {
      try {
        const status = await Geolocation.checkPermissions();
        let allowed = status.location === 'granted';
        if (!allowed) {
          try {
            const requested = await Geolocation.requestPermissions();
            allowed = requested.location === 'granted';
          } catch {
            // The web has no permission request API; the browser asks on the watch.
            allowed = true;
          }
        }
        if (!allowed) {
          if (!cancelled) setError('denied');
          return;
        }
        const id = await Geolocation.watchPosition(
          { enableHighAccuracy: true, timeout: 20000 },
          (position, positionError) => {
            if (cancelled) return;
            if (positionError || !position) {
              setError('unavailable');
              return;
            }
            latestRef.current = {
              latitude: position.coords.latitude,
              longitude: position.coords.longitude,
            };
            addPoint(position.coords.latitude, position.coords.longitude);
          },
        );
        if (cancelled) {
          void Geolocation.clearWatch({ id });
          return;
        }
        watchId = id;
      } catch {
        if (!cancelled) setError('unavailable');
      }
    };

    void begin();

    // Slow fixes still leave a breadcrumb, using the last known position.
    const sampler = window.setInterval(() => {
      const latest = latestRef.current;
      if (latest) addPoint(latest.latitude, latest.longitude);
    }, SAMPLE_MS);

    return () => {
      cancelled = true;
      window.clearInterval(sampler);
      if (watchId) void Geolocation.clearWatch({ id: watchId });
    };
  }, [recording, enabled, addPoint]);

  const start = useCallback(() => {
    setRecording(true);
    setError(null);
  }, []);

  const stop = useCallback(() => {
    setRecording(false);
  }, []);

  const clear = useCallback(() => {
    lastRef.current = null;
    latestRef.current = null;
    setPoints([]);
    setError(null);
  }, []);

  return { points, recording, start, stop, clear, error };
}
