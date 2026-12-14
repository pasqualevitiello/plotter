import { step, track } from "../motion-timing";
import { mix } from "../projection";

export const duration = 13;
export const tack = 78;
export type Pose = ReturnType<typeof pose>;

// Angles in degrees. The wind stays across the page in the plan view.
// Hold the observer still while the yacht changes heading through 78°.
export const course = (t: number) => tack * (0.5 - step(t, 6.54, 8.27));
export function pose(t: number) {
  const hold = (a: number, b: number, c: number, d: number) =>
    step(t, a, b) - step(t, c, d);
  const fold = hold(0.68, 2.14, 10.94, 12.42);
  const launch = hold(1.14, 2.58, 10.18, 11.86);
  const first = step(t, 1.31, 3.98);
  const home = step(t, 9.52, 11.87);
  const overhead = hold(5.09, 6.3, 8.51, 9.74);
  const heel = track(t, [
    [2.28, 0],
    [2.7, 3, 14],
    [3.32, 26.8],
    [3.68, 24.5],
    [3.97, 25],
    [5.16, 25],
    [6.45, 17, -4],
    [7.2, 12, -14],
    [7.86, -9, -18],
    [8.46, -18],
    [9.56, -13],
    [10.13, -15],
    [11.3, 0],
  ]);
  const elevation = mix(
    13 * launch + 7 * step(t, 7.6, 8.58) * (1 - home),
    90,
    overhead,
  );
  const scale = track(t, [
    [1.5, 1],
    [2.56, 1.17, 0.12],
    [3.95, 1.35],
    [5.04, 1.35],
    [5.86, 1.095, -0.22],
    [6.3, 1.01],
    [8.51, 1.01],
    [9.21, 1.085, 0.23],
    [9.83, 1.205],
    [10.41, 1.18, -0.12],
    [11.48, 1],
  ]);
  const cy = track(t, [
    [1.16, 265],
    [2.48, 308, 8],
    [3.34, 313],
    [4.12, 306],
    [5.11, 306],
    [5.86, 249, -91],
    [6.3, 220],
    [8.51, 220],
    [9.76, 329],
    [10.06, 327, -5],
    [10.55, 315, -43],
    [11.32, 276, -29],
    [11.75, 265],
  ]);
  const gust = hold(2, 3.12, 10.22, 11.44);
  const speed = hold(2.19, 3.64, 10.1, 11.47);
  return {
    t,
    fold,
    launch,
    overhead,
    scale,
    cy,
    cx: 280 - 4 * launch + 15 * overhead,
    yaw: course(t) * first * (1 - home),
    elevation,
    heel,
    gust,
    speed,
    // The jib crosses first. The spar follows, then the ballast settles.
    sheet: gust * (1 - 2 * step(t, 7.15, 7.93)),
    jib: gust * (1 - 2 * step(t, 6.94, 7.64)),
    flutter: hold(1.61, 2.42, 10.85, 11.42),
    opening: 1 - hold(0.45, 0.82, 12.39, 12.68),
    projection: 1 - hold(0.68, 1.37, 11.7, 12.42),
    notes: hold(3.21, 3.77, 4.99, 5.39),
    centerline: hold(2.1, 2.4, 10.62, 10.94),
    gauge: hold(3.05, 3.35, 5.15, 5.49),
    compass: hold(6.3, 6.535, 8.275, 8.51),
  };
}
