import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { SOS_PATTERN } from '../lib/morse';
import { setTorch, torchAvailable } from '../lib/native';

const HOLD_MS = 1500;

const T = {
  de: {
    title: 'Notfall',
    ready: 'Bereit',
    active: 'SOS aktiv',
    hold: 'Halten',
    holdHint: '1,5 s halten zum Auslösen',
    stop: 'Stop',
    sos: 'SOS',
    warning: 'Blinkt hell im Morse-Code. Nur im Notfall nutzen.',
    screen: 'Kein Blitz — der Bildschirm blinkt.',
    torch: 'Blitz aktiv.',
    status: 'SOS-Signal',
  },
  en: {
    title: 'Emergency',
    ready: 'Ready',
    active: 'SOS active',
    hold: 'Hold',
    holdHint: 'Hold 1.5 s to arm',
    stop: 'Stop',
    sos: 'SOS',
    warning: 'Flashes bright in Morse code. Emergency use only.',
    screen: 'No flash — the screen blinks.',
    torch: 'Torch active.',
    status: 'SOS signal',
  },
} as const;

interface SosProps {
  lang: 'de' | 'en';
}

export function Sos({ lang }: SosProps) {
  const t = T[lang];
  const [progress, setProgress] = useState(0);
  const [armed, setArmed] = useState(false);
  const [screenMode, setScreenMode] = useState(false);
  const [flashOn, setFlashOn] = useState(false);

  const frameRef = useRef<number | null>(null);
  const holdStartRef = useRef(0);

  const cancelHold = () => {
    if (frameRef.current != null) {
      cancelAnimationFrame(frameRef.current);
      frameRef.current = null;
    }
    if (!armed) setProgress(0);
  };

  const beginHold = () => {
    if (armed || frameRef.current != null) return;
    holdStartRef.current = performance.now();
    const tick = () => {
      const ratio = Math.min(1, (performance.now() - holdStartRef.current) / HOLD_MS);
      setProgress(ratio);
      if (ratio >= 1) {
        frameRef.current = null;
        setArmed(true);
        return;
      }
      frameRef.current = requestAnimationFrame(tick);
    };
    frameRef.current = requestAnimationFrame(tick);
  };

  const stop = () => {
    cancelHold();
    setArmed(false);
    setProgress(0);
    setFlashOn(false);
  };

  // Pick torch or screen on arming.
  useEffect(() => {
    if (!armed) return;
    let cancelled = false;
    void torchAvailable().then((available) => {
      if (!cancelled) setScreenMode(!available);
    });
    return () => {
      cancelled = true;
    };
  }, [armed]);

  // Play the SOS pattern until stopped or unmounted.
  useEffect(() => {
    if (!armed) {
      setFlashOn(false);
      void setTorch(false);
      return;
    }
    let cancelled = false;
    let timer = 0;
    let index = 0;

    const run = () => {
      if (cancelled) return;
      const step = SOS_PATTERN[index % SOS_PATTERN.length];
      index += 1;
      if (screenMode) {
        setFlashOn(step.on);
      } else {
        void setTorch(step.on).then((ok) => {
          if (!ok && !cancelled) setScreenMode(true);
        });
      }
      timer = window.setTimeout(run, step.duration);
    };

    run();

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
      void setTorch(false);
      setFlashOn(false);
    };
  }, [armed, screenMode]);

  useEffect(
    () => () => {
      if (frameRef.current != null) cancelAnimationFrame(frameRef.current);
      void setTorch(false);
    },
    [],
  );

  const style = {
    '--hold': `${Math.round(progress * 100)}%`,
  } as CSSProperties;

  const status = armed ? t.active : t.ready;

  return (
    <section className="panel sos" aria-label={t.title}>
      <div className="panel__head">
        <span className="panel__title">{t.title}</span>
        <span className={`panel__status${armed ? ' is-pending' : ''}`}>{status}</span>
      </div>

      <div className="sos__body">
        <button
          type="button"
          className={`sos__button${armed ? ' is-armed' : ''}`}
          style={style}
          aria-label={`${t.sos} · ${t.holdHint}`}
          aria-pressed={armed}
          onPointerDown={(event) => {
            event.preventDefault();
            beginHold();
          }}
          onPointerUp={cancelHold}
          onPointerLeave={cancelHold}
          onPointerCancel={cancelHold}
          onContextMenu={(event) => event.preventDefault()}
        >
          <span className="sos__label">{t.sos}</span>
          <span className="sos__hold">{armed ? t.stop : t.hold}</span>
        </button>

        <div className="sos__copy">
          <span className="sos__line">{armed ? t.active : t.holdHint}</span>
          <span className="sos__hint">{armed && screenMode ? t.screen : t.warning}</span>
          {armed && !screenMode && <span className="sos__hint">{t.torch}</span>}
        </div>
      </div>

      {armed && (
        <button type="button" className="sos__stop" onClick={stop}>
          {t.stop}
        </button>
      )}

      {armed && screenMode && flashOn && <div className="sos__flash" aria-hidden="true" />}

      {armed && screenMode && (
        <div className="sos__hud" role="status">
          <span className="sos__hud-label">
            <i className="sos__dot" aria-hidden="true" />
            {t.status}
          </span>
          <button type="button" className="sos__stop sos__stop--hud" onClick={stop}>
            {t.stop}
          </button>
        </div>
      )}
    </section>
  );
}
