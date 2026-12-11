import { useCallback, useEffect, useRef, useState } from 'react';
import {
  gpsErrorKind,
  locationGranted,
  requestFix,
  type GpsErrorKind,
  type GpsFix,
} from '../lib/geo';
import { usePersistentState } from './usePersistentState';

export type GpsStatus = 'idle' | 'loading' | 'ready' | 'error';

/** Automatic refresh interval while the app is in the foreground. */
const AUTO_INTERVAL_MS = 15000;

export interface GpsApi {
  fix: GpsFix | null;
  status: GpsStatus;
  error: GpsErrorKind | null;
  updatedAt: number | null;
  auto: boolean;
  toggleAuto: () => void;
  refresh: (silent?: boolean) => Promise<void>;
}

/**
 * One GNSS fix, plus a 15 s refresh while the app is visible and auto is on.
 * A silent refresh keeps the last fix and does not flash the loading state.
 */
export function useGps(active: boolean): GpsApi {
  const [fix, setFix] = useState<GpsFix | null>(null);
  const [status, setStatus] = useState<GpsStatus>('idle');
  const [error, setError] = useState<GpsErrorKind | null>(null);
  const [updatedAt, setUpdatedAt] = useState<number | null>(null);
  const [auto, setAuto] = usePersistentState('truenorth.gpsauto', true);

  const aliveRef = useRef(true);
  const busyRef = useRef(false);
  const fixRef = useRef<GpsFix | null>(null);

  useEffect(() => {
    aliveRef.current = true;
    return () => {
      aliveRef.current = false;
    };
  }, []);

  const refresh = useCallback(async (silent = false) => {
    if (busyRef.current) return;
    busyRef.current = true;
    if (!silent || !fixRef.current) setStatus('loading');
    setError(null);
    try {
      const result = await requestFix();
      if (!aliveRef.current) return;
      fixRef.current = result;
      setFix(result);
      setUpdatedAt(Date.now());
      setStatus('ready');
    } catch (cause) {
      if (!aliveRef.current) return;
      setError(gpsErrorKind(cause));
      // Keep a previous fix on screen when a background update fails.
      setStatus(fixRef.current ? 'ready' : 'error');
    } finally {
      busyRef.current = false;
    }
  }, []);

  const hasFix = fix != null;

  useEffect(() => {
    if (!auto || !active || !hasFix) return;
    const id = window.setInterval(() => void refresh(true), AUTO_INTERVAL_MS);
    return () => window.clearInterval(id);
  }, [auto, active, hasFix, refresh]);

  // On launch, fetch once without a permission prompt if access was granted before.
  useEffect(() => {
    if (!auto || !active || fixRef.current) return;
    let cancelled = false;
    void locationGranted().then((granted) => {
      if (!cancelled && granted && aliveRef.current) void refresh(true);
    });
    return () => {
      cancelled = true;
    };
  }, [active, auto, refresh]);

  const toggleAuto = useCallback(() => {
    setAuto((value) => !value);
  }, [setAuto]);

  return { fix, status, error, updatedAt, auto, toggleAuto, refresh };
}
