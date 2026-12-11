export const CARDINALS = [
  'N',
  'NNE',
  'NE',
  'ENE',
  'E',
  'ESE',
  'SE',
  'SSE',
  'S',
  'SSW',
  'SW',
  'WSW',
  'W',
  'WNW',
  'NW',
  'NNW',
] as const;

/** Wrap any angle into 0 <= angle < 360. */
export function normalizeDeg(deg: number): number {
  return ((deg % 360) + 360) % 360;
}

/** Shortest signed rotation from one bearing to another, in (-180, 180]. */
export function shortestDelta(from: number, to: number): number {
  let delta = normalizeDeg(to - from);
  if (delta > 180) delta -= 360;
  return delta;
}

/** 0-359 rounded, always three digits. */
export function padDegrees(deg: number): string {
  const whole = Math.round(normalizeDeg(deg)) % 360;
  return String(whole).padStart(3, '0');
}

export function padTwo(value: number): string {
  return String(Math.round(Math.abs(value))).padStart(2, '0');
}

export function cardinalFor(deg: number): string {
  const index = Math.round(normalizeDeg(deg) / 22.5) % 16;
  return CARDINALS[index];
}
