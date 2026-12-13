import { deg, ease, mix, pi, type View } from "../projection";
import { tower } from "./model";

export const duration = 26;
export const front: View = {
  x: 280,
  y: 381,
  scale: 1.08,
  yaw: 0,
  tilt: pi / 2,
};
export const orbitRadius = tower.span / Math.SQRT2;
export type Pose = ReturnType<typeof pose>;

// Seconds, angle in degrees, angular velocity. Travel continues through
// the plan view while the crane comes to rest directly over the antenna.
function track(t: number, keys: [number, number, number][]) {
  for (let i = 1; i < keys.length; i++) {
    const [a, start, v] = keys[i - 1],
      [b, end, w] = keys[i];
    if (t > b) continue;
    const u = Math.max(0, (t - a) / (b - a));
    return mix(start, end, ease(u)) + (b - a) * u * (1 - u) * mix(v, -w, u);
  }
  return keys[keys.length - 1][1];
}

export function pose(t: number) {
  const turn = track(t, [
    [1.35, 0, 0],
    [5.75, 51, 17],
    [10, 115, 13],
    [13.2, 157, 15],
    [16, 208, 20],
    [21.5, 310, 18],
    [25, 360, 0],
  ]);
  const height = track(t, [
    [1.35, 0, 0],
    [5.4, 17, 5],
    [8.2, 41, 12],
    [10.9, 75, 9],
    [13.1, 90, 0],
    [14.5, 90, 0],
    [17.4, 63, -16],
    [20.4, 22, -9],
    [23, 7, -4],
    [25, 0, 0],
  ]);
  // Frame the antenna and the swept footprint together. Round the change
  // of limiting point as the tip passes inside the circle in projection.
  const pitch = height * deg;
  const tip = tower.tip * Math.cos(pitch),
    foot = orbitRadius * Math.sin(pitch);
  const reach = (tip + foot + Math.hypot(tip - foot, 24)) / 2;
  const opened = ease(height, 0, 14);
  const scale = mix(front.scale, 350 / (reach + foot), opened);
  const view: View = {
    x: front.x,
    y: mix(front.y, 220 + (scale * (reach - foot)) / 2, opened),
    scale,
    tilt: pi / 2 - pitch,
    yaw: turn === 360 ? 0 : turn * deg,
  };
  return {
    view,
    turn,
    notes: 1 - ease(t, 0.87, 1.35) + ease(t, 25, 25.52),
    compass: ease(height, 4, 19),
    first: ease(height, 4, 19) * (1 - ease(height, 25, 32)),
    floors: 1 - ease(height, 32, 41),
  };
}
