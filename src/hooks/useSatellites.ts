import { useEffect, useState } from 'react';
import { Gnss, type GnssSnapshot } from '../lib/gnss';

const POLL_MS = 4000;

/** Satellite counts per constellation. Runs only while active and on Android. */
export function useSatellites(active: boolean): GnssSnapshot | null {
  const [snapshot, setSnapshot] = useState<GnssSnapshot | null>(null);

  useEffect(() => {
    if (!active) return;
    let stopped = false;
    let timer = 0;

    const poll = async () => {
      try {
        const next = await Gnss.getStatus();
        if (!stopped && next?.supported) setSnapshot(next);
      } catch {
        // Web fallback: no native GNSS status.
      }
    };

    Gnss.start()
      .then((initial) => {
        if (stopped || !initial?.supported) return;
        setSnapshot(initial);
        timer = window.setInterval(() => void poll(), POLL_MS);
      })
      .catch(() => {
        // Not running on Android.
      });

    return () => {
      stopped = true;
      window.clearInterval(timer);
      void Gnss.stop().catch(() => {});
    };
  }, [active]);

  return snapshot;
}
