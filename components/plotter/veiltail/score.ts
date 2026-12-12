import { mix } from "./shape";
export const duration = 16,
  rad = Math.PI / 180,
  tau = 2 * Math.PI;
export const settle = 14.98;
export function ease(t: number, a: number, b: number) {
  const s = Math.max(0, Math.min(1, (t - a) / (b - a)));
  return s * s * s * (10 + s * (-15 + 6 * s));
}
export const between = (
  t: number,
  a: number,
  b: number,
  c: number,
  d: number,
) => ease(t, a, b) * (1 - ease(t, c, d));
// Monotone cubic tracks carry momentum through passes. The turns slow
// in screen space as the fish moves toward and away from the viewer.
function track(keys: number[][], column: number) {
  const v = keys.map((k) => k[column]),
    time = keys.map((k) => k[0]);
  const delta = time.slice(1).map((b, i) => (v[i + 1] - v[i]) / (b - time[i]));
  const slope = v.map((_, i) => {
    const a = delta[i - 1],
      b = delta[i];
    return a * b > 0 ? (2 * a * b) / (a + b) : 0;
  });
  return (t: number) => {
    let i = 0;
    while (i < keys.length - 2 && time[i + 1] < t) i++;
    const dt = time[i + 1] - time[i],
      s = Math.max(0, Math.min(1, (t - time[i]) / dt));
    return (
      mix(v[i], v[i + 1], s * s * (3 - 2 * s)) +
      s * (1 - s) * dt * ((1 - s) * slope[i] - s * slope[i + 1])
    );
  };
}
// t, tracking point x/y, scale, heading, elevation, bank, nose pitch,
// tail drive and unwrapped beat count. The point lies 144 u aft of the nose.
const swim = [
  [1.12, 200, 220, 1, 0, 0, 0, 0, 0, 0],
  [1.85, 209, 221, 0.97, 5, 7, 0, -2, 0.35, 0.27],
  [2.65, 205, 232, 0.94, 16, 19, -7, 4, 0.83, 0.88],
  [3.65, 201, 218, 1.07, 36, 16, -6, 9, 0.81, 1.68],
  [4.51, 184, 204, 1.14, 55, 14, -12, 5, 0.55, 2.18],
  [5.26, 219, 212, 1.24, 93, 8, -17, -5, 0.93, 2.83],
  [6.02, 274, 224, 1.13, 144, 16, -11, -9, 0.85, 3.58],
  [6.95, 340, 247, 1.01, 165, 11, 0, -7, 0.69, 4.27],
  [7.82, 374, 265, 0.92, 183, 4, 8, 1, 0.48, 4.82],
  [8.52, 376, 229, 0.87, 200, 16, 18, 9, 0.88, 5.48],
  [9.44, 352, 192, 0.81, 242, 36, 18, 14, 0.91, 6.39],
  [10.26, 318, 165, 0.75, 279, 53, 14, 7, 0.54, 6.97],
  [11.03, 271, 155, 0.78, 319, 41, 9, -7, 0.82, 7.55],
  [11.94, 224, 190, 0.86, 351, 26, -10, -11, 0.73, 8.35],
  [12.85, 196, 233, 0.99, 379, 17, -16, -4, 0.64, 9.04],
  [13.52, 181, 244, 1.04, 385, 12, -9, 4, 0.8, 9.65],
  [14.32, 192, 222, 1, 366, 4, -3, 1, 0.35, 10.29],
  [settle, 200, 220, 1, 360, 0, 0, 0, 0, 10.61],
];
const [x, y, scale, yaw, look, roll, pitch, drive, beat] = swim[0]
  .slice(1)
  .map((_, i) => track(swim, i + 1));
export function score(t: number) {
  const live = between(t, 1.12, 2.45, 13.85, settle),
    wave = beat(t) * tau,
    power = drive(t);
  const steering = (yaw(t + 0.15) - yaw(t - 0.15)) / 0.3;
  const bank = roll(t) + power * 4 * Math.sin(wave - 0.5);
  return {
    t,
    live,
    wave,
    power,
    bank,
    turn: steering * rad * live,
    x: x(t),
    y: y(t),
    scale: scale(t),
    pitch: (pitch(t) + power * 1.6 * Math.cos(wave)) * rad,
    yaw: (yaw(t) % 360) * rad,
    look: look(t) * rad,
    guides: 1 - between(t, 0.82, 1.12, settle, 15.38),
    axes: 1 - between(t, 0.96, 1.15, 14.96, 15.26),
    flat: t <= 1.12 || t >= settle,
  };
}

export type Pose = ReturnType<typeof score>;
