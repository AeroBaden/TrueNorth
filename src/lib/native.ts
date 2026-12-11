import { Capacitor, registerPlugin } from '@capacitor/core';

interface TorchPlugin {
  set(options: { on: boolean }): Promise<{ available: boolean }>;
  isAvailable(): Promise<{ available: boolean }>;
}

interface KeepAwakePlugin {
  set(options: { on: boolean }): Promise<void>;
}

interface WidgetPlugin {
  update(options: { heading: number }): Promise<void>;
  start(): Promise<void>;
}

const Torch = registerPlugin<TorchPlugin>('Torch');
const KeepAwake = registerPlugin<KeepAwakePlugin>('KeepAwake');
const CompassWidget = registerPlugin<WidgetPlugin>('CompassWidget');

/** True inside the Capacitor shell, false in a normal browser. */
export const isNative = Capacitor.isNativePlatform();

/** Switches the camera torch. Returns true when a torch was switched. */
export async function setTorch(on: boolean): Promise<boolean> {
  if (!isNative) return false;
  try {
    const result = await Torch.set({ on });
    return result.available === true;
  } catch {
    return false;
  }
}

/** True when the device has a camera flash. */
export async function torchAvailable(): Promise<boolean> {
  if (!isNative) return false;
  try {
    const result = await Torch.isAvailable();
    return result.available === true;
  } catch {
    return false;
  }
}

/** Keeps the screen on while the app is in the foreground. Errors are ignored. */
export async function setKeepAwake(on: boolean): Promise<void> {
  if (!isNative) return;
  try {
    await KeepAwake.set({ on });
  } catch {
    /* plugin missing: the web keeps its default behaviour */
  }
}

/** Starts the live compass service behind the home screen widget. */
export async function startWidgetService(): Promise<void> {
  if (!isNative) return;
  try {
    await CompassWidget.start();
  } catch {
    /* no widget service on this platform */
  }
}

/** Pushes the current heading to the home screen widget. Errors are ignored. */
export async function updateWidgetHeading(deg: number | null): Promise<void> {
  if (!isNative) return;
  try {
    await CompassWidget.update({ heading: deg ?? 0 });
  } catch {
    /* plugin missing: the widget keeps its last value */
  }
}
