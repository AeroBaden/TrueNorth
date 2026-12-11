import { Haptics, ImpactStyle } from '@capacitor/haptics';

/** A short, gentle tick. Silent no-op when the platform has no vibration. */
export async function hapticTick(): Promise<void> {
  try {
    await Haptics.impact({ style: ImpactStyle.Light });
    return;
  } catch {
    /* fall through to the web vibration API */
  }
  try {
    navigator.vibrate?.(8);
  } catch {
    /* no haptics available */
  }
}
