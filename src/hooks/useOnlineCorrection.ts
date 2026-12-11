import { useEffect, useRef, useState } from 'react';
import type { GpsFix } from '../lib/geo';
import { fetchDeclinationOnline, fetchSunTimesOnline } from '../lib/online';
import type { SunTimes } from '../lib/sun';

export type OnlineSource = 'idle' | 'offline' | 'pending' | 'online';

export interface OnlineCorrection {
  sunTimes: SunTimes | null;
  declination: number | null;
  source: OnlineSource;
}

/** Retry a failed or missing correction after this long. */
const RETRY_MS = 30 * 60 * 1000;

function dayKey(date: Date): string {
  return `${date.getFullYear()}-${date.getMonth()}-${date.getDate()}`;
}

/**
 * Corrects sun times and declination from the network while a fix exists.
 * Offline, or on any failure, the values stay null and the caller uses its
 * own offline computation.
 */
export function useOnlineCorrection(fix: GpsFix | null): OnlineCorrection {
  const [sunTimes, setSunTimes] = useState<SunTimes | null>(null);
  const [declination, setDeclination] = useState<number | null>(null);
  const [source, setSource] = useState<OnlineSource>('idle');
  const [tick, setTick] = useState(0);

  const sunTried = useRef({ key: '', at: 0 });
  const decTried = useRef({ key: '', at: 0 });

  // Retry failed lookups while the app stays open, and as soon as the link returns.
  useEffect(() => {
    const id = window.setInterval(() => setTick((value) => value + 1), RETRY_MS);
    const online = () => setTick((value) => value + 1);
    window.addEventListener('online', online);
    return () => {
      window.clearInterval(id);
      window.removeEventListener('online', online);
    };
  }, []);

  const latitude = fix?.latitude ?? null;
  const longitude = fix?.longitude ?? null;

  useEffect(() => {
    if (latitude == null || longitude == null) {
      setSource('idle');
      return;
    }

    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      setSource('offline');
      return;
    }

    const now = Date.now();
    const point = `${latitude.toFixed(1)},${longitude.toFixed(1)}`;
    const sunKey = `${dayKey(new Date(now))}|${point}`;
    const decKey = point;

    const needSun = sunTried.current.key !== sunKey || now - sunTried.current.at > RETRY_MS;
    const needDec = decTried.current.key !== decKey || now - decTried.current.at > RETRY_MS;
    if (!needSun && !needDec) return;

    if (needSun) {
      sunTried.current = { key: sunKey, at: now };
      setSunTimes(null);
    }
    if (needDec) {
      decTried.current = { key: decKey, at: now };
      setDeclination(null);
    }

    const controller = new AbortController();
    let cancelled = false;
    setSource('pending');

    void Promise.all([
      needSun
        ? fetchSunTimesOnline(new Date(now), latitude, longitude, controller.signal)
        : Promise.resolve(null),
      needDec ? fetchDeclinationOnline(latitude, longitude, controller.signal) : Promise.resolve(null),
    ]).then(([sun, dec]) => {
      if (cancelled) return;
      if (sun) setSunTimes(sun);
      if (dec != null) setDeclination(dec);
      setSource(sun || dec != null ? 'online' : 'offline');
    });

    return () => {
      cancelled = true;
      controller.abort();
    };
  }, [latitude, longitude, tick]);

  return { sunTimes, declination, source };
}
