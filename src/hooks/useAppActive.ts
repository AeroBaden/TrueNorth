import { useEffect, useState } from 'react';
import { App } from '@capacitor/app';

/** True while the app is in the foreground. Sensors pause when this is false. */
export function useAppActive(): boolean {
  const [active, setActive] = useState(() => document.visibilityState !== 'hidden');

  useEffect(() => {
    const onVisibility = () => setActive(document.visibilityState !== 'hidden');
    document.addEventListener('visibilitychange', onVisibility);

    let handle: { remove: () => Promise<void> } | undefined;
    App.addListener('appStateChange', ({ isActive }) => setActive(isActive))
      .then((listener) => {
        handle = listener;
      })
      .catch(() => {
        /* the visibility API is enough when the native listener is unavailable */
      });

    return () => {
      document.removeEventListener('visibilitychange', onVisibility);
      void handle?.remove().catch(() => undefined);
    };
  }, []);

  return active;
}
