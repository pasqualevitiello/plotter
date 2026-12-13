import { clamp, deg, ease, mix, pi } from "../projection";
import { shafts } from "./plan";

export const duration = 31;
const planHold = 0.12;
const planReturn = 30.39;
export type Pose = ReturnType<typeof pose>;

// Cubic Hermite tracks with vanishing slopes at reversals. The first
// tilt lifts the masonry, and the camera settles before the proof.
function curve(keys: [number, number][]) {
  const v = keys
    .slice(1)
    .map(([time, q], i) => (q - keys[i][1]) / (time - keys[i][0]));
  const slopes = keys.map((_, i) =>
    v[i - 1] * v[i] > 0 ? (2 * v[i - 1] * v[i]) / (v[i - 1] + v[i]) : 0,
  );
  return (time: number) => {
    for (let i = 1; i < keys.length; i++) {
      const [a, p] = keys[i - 1],
        [b, q] = keys[i];
      if (time > b) continue;
      const t = clamp((time - a) / (b - a)),
        u = 1 - t;
      return (
        mix(p, q, t * t * (3 - 2 * t)) +
        (b - a) * t * u * (u * slopes[i - 1] - t * slopes[i])
      );
    }
    return keys[keys.length - 1][1];
  };
}

// time, azimuth, tilt from plan, drawing units per metre, projected origin
const keys = [
  [0.2, 0, 0, 3.78, 280, 157],
  [3.43, -18, 47, 3.62, 253, 204],
  [5.82, -23, 54, 3.53, 253, 220],
  [7.6, -14, 59, 3.72, 264, 228],
  [9.5, 4, 60, 3.94, 280, 232],
  [11.94, 28, 55, 3.84, 301, 228],
  [13, 40, 54, 3.63, 311, 239],
  [14.62, 65, 58, 4.92, 328, 274],
  [16.4, 88, 65, 5.75, 342, 313],
  [17.71, 103, 69, 5.85, 338, 324],
  [18.34, 109, 70, 5.84, 340, 325],
  [19.25, 124.5, 77, 5.87, 343, 333],
  [20.85, 157.5, 90, 6.42, 280, 364],
  [24.12, 157.5, 90, 6.42, 280, 364],
  [25.5, 129, 76, 5.77, 342, 325],
  [26.54, 87, 55, 5.65, 332, 269],
  [27.95, 39, 42, 3.58, 295, 196],
  [29.9, 0, 0, 3.78, 280, 157],
];
const [azimuth, tilt, scale, x, y] = keys[0]
  .slice(1)
  .map((_, i) => curve(keys.map((k) => [k[0], k[i + 1]])));
export const windowed = (
  t: number,
  a: number,
  b: number,
  c: number,
  d: number,
) => ease(t, a, b) * (1 - ease(t, c, d));

export function pose(t: number) {
  // All footprints rise on the very first tilt. Tie the extrusion to
  // the projected camera angle, including on the way back to the plan.
  const angle = tilt(t);
  const lift = clamp(angle / 54);
  const town =
    (1 - (1 - lift) ** 2) * (1 - windowed(t, 12.25, 13.8, 27.56, 28.46));
  const street = 1 - (1 - lift) ** 3;
  const paper = 1 - ease(lift, 0.01, 0.46);
  const drum = t < 20 ? lift : 1 - ease(t, 27.28, 29.7);
  const crown = windowed(t, 5.82, 9.3, 26.24, 27.28);
  const columns = shafts.map((_, i) =>
    t < 20 ? 1 - (1 - lift) ** (2.6 - i * 0.056) : 1 - ease(t, 27.81, 29.6),
  );
  const cut =
    pi *
    0.5 *
    (ease(t, 14.25, 17.05) + ease(t, 18.19, 20.85)) *
    (1 - ease(t, 24.32, 26.66));
  return {
    t,
    x: x(t),
    y: y(t),
    scale: scale(t),
    tilt: angle * deg,
    yaw: azimuth(t) * deg,
    context: 1 - windowed(t, 12.26, 13.78, 27.74, 28.45),
    town,
    street,
    paper,
    ground: 0.9 * street,
    flatNotes: 1 - windowed(t, planHold, 0.55, 29.78, planReturn),
    drum,
    crown,
    columns,
    cut,
    frieze: windowed(t, 5.82, 6.29, 27.54, 27.81),
    gable: windowed(t, 6.29, 7.07, 27.22, 27.54),
    sphere: windowed(t, 20.87, 21.94, 23.66, 24.12),
    wire: windowed(t, 21.57, 22.65, 23.5, 23.96),
  };
}
