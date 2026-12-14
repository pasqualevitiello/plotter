import {
  camera,
  deg,
  mix,
  type Point,
  pi,
  series,
  type Vec3,
  xy,
} from "../projection";
import type { Pose } from "./score";

const { sin, cos } = Math;
export type Model = ReturnType<typeof model>;
export const line = (...points: Point[]) => `M${points.map(xy).join("L")}`;
export function curve(
  count: number,
  fn: (t: number) => Point,
  from = 0,
  to = 1,
) {
  return line(...series(count, (t) => fn(mix(from, to, t))));
}

export function quadratic(a: Point, b: Point, c: Point, t: number): Point {
  return [
    mix(mix(a[0], b[0], t), mix(b[0], c[0], t), t),
    mix(mix(a[1], b[1], t), mix(b[1], c[1], t), t),
  ];
}

export const stations = Array.from({ length: 11 }, (_, i) => (i + 1) / 12);
export const x = (t: number) => 93 + 374 * t,
  deck = (t: number) => 236 + 6 * t + 9 * sin(pi * t),
  floor = (t: number) => 236 + 6 * t + 44 * sin(pi * t) ** 0.82;
export const beam = (t: number) => 33 * sin(pi * t ** 1.15) ** 0.81 + 4 * t;

// x increases aft. y is breadth from the center plane, z height above the sea.
// Each station interpolates between the original keel line and the two rails.
export function section(t: number, u: number): Vec3 {
  const a = (pi * u) / 2;
  return [
    x(t),
    beam(t) * sin(a),
    265 - mix(floor(t), deck(t), 1 - cos(a) ** 0.92),
  ];
}

export function model(s: Pose) {
  const heading = s.yaw * deg,
    elevation = s.elevation * deg,
    heel = s.heel * deg;
  const project = camera({
    x: s.cx,
    y: s.cy,
    scale: s.scale,
    yaw: -heading,
    tilt: pi / 2 - elevation,
  });
  const world = ([x, y, z]: Vec3): Point => {
    const [u, v] = project([x - 280, y, z]);
    return [u, v];
  };
  const heave =
    s.speed *
    (1 - s.overhead) *
    (1.36 * sin(s.t * 4.3) + 0.58 * sin(s.t * 7.17));

  const roll = ([x, y, z]: Vec3, a = heel): Vec3 => [
    x,
    y * cos(a) + z * sin(a),
    heave + z * cos(a) - y * sin(a),
  ];
  const point = (x: number, z: number, y = 0) => world(roll([x, y, z]));
  const rib = (t: number, u: number) => world(roll(section(t, u)));
  const rail = (t: number, u: number) =>
    point(x(t), 265 - deck(t), u * beam(t));

  // Both halves of a station share the same end at the rail once the
  // lower plan has tilted into position. The beam is constant throughout.
  const open = 1 - s.fold;
  const flatten = (open * pi) / 2;
  const plan = (t: number, u: number): Point => {
    const end = rail(t, u);
    if (!open) return end;
    const base = rail(t, 0);
    return [
      mix(base[0], end[0], s.fold),
      base[1] +
        (371 - deck(t)) * open +
        u * beam(t) * sin(flatten) +
        (end[1] - base[1]) * cos(flatten),
    ];
  };
  return {
    ...s,
    heading,
    elevationRad: elevation,
    heelRad: heel,
    world,
    roll,
    point,
    rib,
    rail,
    plan,
  };
}
