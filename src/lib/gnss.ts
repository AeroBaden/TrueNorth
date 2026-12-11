import { registerPlugin } from '@capacitor/core';

export interface GnssSnapshot {
  supported: boolean;
  total: number;
  used: number;
  gpsTotal: number;
  gpsUsed: number;
  glonassTotal: number;
  glonassUsed: number;
  galileoTotal: number;
  galileoUsed: number;
  beidouTotal: number;
  beidouUsed: number;
  /** Average signal strength of the satellites in the fix, dB-Hz. -1 when unknown. */
  avgCn0: number;
}

interface GnssNativePlugin {
  start(): Promise<GnssSnapshot>;
  getStatus(): Promise<GnssSnapshot>;
  stop(): Promise<void>;
}

/** Native Android plugin. On web it rejects and the UI hides the satellite row. */
export const Gnss = registerPlugin<GnssNativePlugin>('Gnss');
