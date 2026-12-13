import type { Sheet, Vec3 } from "../projection";
import {
  ease,
  fine,
  guide,
  ink,
  mix,
  pi,
  rect,
  series,
  turn,
} from "../projection";
import { shafts, wall } from "./plan";
import type { Pose } from "./score";

function prism(
  g: Sheet,
  foot: Vec3[],
  top: Vec3[],
  strength = ink,
  sides = strength,
  base = 0,
) {
  g.face(top);
  g.strip(foot, top, true);
  g.loop(top, strength);
  if (base) g.loop(foot, base);
  for (let i = 0; i < foot.length; i++) g.edge(foot[i], top[i], sides);
}
function box(
  g: Sheet,
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  a: number,
  b: number,
  strength = ink,
  sides = strength,
  base = 0,
) {
  if (b - a > 0.002)
    prism(
      g,
      rect(x0, y0, x1, y1, a),
      rect(x0, y0, x1, y1, b),
      strength,
      sides,
      base,
    );
}

// The shaft is defined by a pair of tangents. Use one base and one
// capital so the intervals between columns remain open in a small view.
export function column(
  g: Sheet,
  x: number,
  y: number,
  z: number,
  height: number,
  r: number,
  alpha: number,
  detail = true,
) {
  if (height < 0.005 || alpha < 0.003) return;
  const point = (h: number, w: number, a: number): Vec3 => [
    x + w * r * Math.cos(a),
    y + w * r * Math.sin(a),
    z + h * height,
  ];
  const ring = (h: number, w: number) =>
    series(12, (t) => point(h, w, t * turn - g.view.yaw)).slice(1);
  const half = (h: number, w: number) =>
    rect(x - r * w, y - r * w, x + r * w, y + r * w, z + h * height);
  const foot = detail ? 0.065 : 0,
    cap = detail ? 0.92 : 1;
  const low = ring(foot, 1),
    high = ring(cap, 0.88);
  g.strip(low, high, true);
  g.face(high);
  for (const a of [-g.view.yaw, pi - g.view.yaw]) {
    g.edge(point(foot, 1, a), point(cap, 0.88, a), alpha);
  }
  if (!detail) return;
  prism(
    g,
    half(0, 1.35),
    half(foot, 1.35),
    fine * alpha,
    fine * alpha,
    fine * alpha,
  );
  const wide = ring(1, 1.35);
  g.strip(high, wide, true);
  for (const a of [-g.view.yaw, pi - g.view.yaw]) {
    g.edge(point(cap, 0.88, a), point(1, 1.35, a), alpha);
  }
  g.loop(high, fine * alpha);
  g.loop(half(1, 1.4), alpha);
}

function pediment(
  g: Sheet,
  half: number,
  back: number,
  front: number,
  bottom: number,
  height: number,
  f: number,
) {
  if (f <= 0.001) return;
  const apex = bottom + height * f;
  const profile = (y: number): Vec3[] => [
    [-half, y, bottom],
    [0, y, apex],
    [half, y, bottom],
  ];
  const a = profile(back),
    b = profile(front);
  g.face(a);
  g.face(b);
  g.strip(a, b, true);
  g.line(a, ink);
  g.loop(b, ink);
  for (let i = 0; i < 3; i++) g.edge(a[i], b[i], ink);
  const strength = ease(f, 0.15, 0.65);
  {
    const d = 0.92;
    const x = half * (1 - (d * 2) / height);
    const h = bottom + f * d;
    g.loop(
      [
        [-x, front, h],
        [0, front, apex - f * d],
        [x, front, h],
      ],
      fine * strength,
    );
  }
  // A single transverse frame locates the ridge halfway along the porch.
  g.line(profile(mix(back, front, 0.5)), guide * strength);
}

export function portico(g: Sheet, p: Pose) {
  const { ground: z, street, drum, columns, frieze, gable } = p;
  if (street <= 0) return;
  const clear = ease(street, 0, 0.7);
  for (let i = 0; i < 5; i++) {
    const out = (4 - i) * 0.52;
    box(
      g,
      -17.2 - out,
      i === 4 ? 22 : 47.55,
      17.2 + out,
      47.98 + out,
      (i * z) / 5,
      ((i + 1) * z) / 5,
      (i === 4 ? ink : fine) * clear,
      fine * clear,
    );
  }
  if (drum > 0) {
    const h = z + 21.15 * drum;
    const back = Math.sqrt(wall ** 2 - 17.2 ** 2);
    box(g, -17.2, back, 17.2, 31.3, z, h, fine, fine);
    for (const sign of [-1, 1]) {
      const x = sign * 17.2;
      g.edge([x, back, z + drum * 14.24], [x, 31.3, z + drum * 14.24], fine);
      const center = 11.26 * sign;
      g.line(
        [
          [center - 3.4, 31.32, z],
          ...series<Vec3>(18, (t) => [
            center - 3.4 * Math.cos(t * pi),
            31.32,
            z + drum * (9.6 + 3.4 * Math.sin(t * pi)),
          ]),
          [center + 3.4, 31.32, z],
        ],
        fine,
      );
    }
    const lintel = z + drum * 12.7;
    g.line(
      [
        [-3.9, 31.35, z],
        [-3.9, 31.35, lintel],
        [3.9, 31.35, lintel],
        [3.9, 31.35, z],
      ],
      fine,
    );
    g.edge([0, 31.35, z], [0, 31.35, lintel], guide);
  }
  for (const [i, [x, y]] of shafts.entries()) {
    const show = ease(columns[i], 0, 0.15);
    column(g, x, y, z, 14.24 * columns[i], 0.735, show * (i < 8 ? ink : fine));
  }
  if (frieze <= 0.001) return;
  const a = z + 14.24;
  box(g, -17.2, 31, 17.2, 47.73, a, a + 3.3 * frieze, ink, fine, ink);
  pediment(g, 17.2, 31.26, 47.73, a + 3.3 * frieze, 5.48, gable);
  // Only the two back column rows and their bearings pass through the
  // roof, preserving the portico's setting-out lines without ornament.
  g.trace(() => {
    for (const [x, y] of shafts.slice(8)) {
      g.edge([x, y, z], [x, y, a + 3.3 * frieze], guide * frieze);
    }
    for (const y of [34.87, 40.51]) {
      g.edge([-15.47, y, a], [15.47, y, a], guide * frieze);
    }
  });
}
