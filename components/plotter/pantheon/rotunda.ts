import type { Point, Sheet, Vec3 } from "../projection";
import {
  arc,
  at,
  deg,
  ease,
  fine,
  guide,
  hatch,
  ink,
  mix,
  pi,
  polar,
  series,
  turn,
} from "../projection";
import { circle, eye, local, mosaic, radius as R, wall } from "./plan";
import { column } from "./portico";
import type { Pose } from "./score";

export const cutStart = pi / 8;
const A = cutStart,
  divisions = 112;
export const rims: Point[] = [[wall, 29.24]];
const outer: Point[] = [[wall, 0], [wall, R], rims[0]];
// Keep the stepped haunch in the section, with a quiet outside contour.
for (let i = 0; i < 4; i++) {
  const r = 26.98 - i * 1.91,
    z = 29.24 + i * 1.1725;
  const rim: Point = [r, z + 1.1725];
  rims.push(rim);
  outer.push([r, z], rim);
}
for (let i = 1; i <= 16; i++) {
  const r = mix(21.25, eye + 0.44, i / 16);
  outer.push([
    r,
    33.93 + (10.2 * (21.25 ** 2 - r * r)) / (21.25 ** 2 - (eye + 0.44) ** 2),
  ]);
}
outer.push([eye + 0.44, 44.4], [eye, 44.4]);
const end = Math.acos(eye / R);
const innerWall: Point[] = [
  [R, 0],
  [R, R],
  ...series<Point>(28, (t) => [
    R * Math.cos(t * end),
    R + R * Math.sin(t * end),
  ]).slice(1),
  [eye, 44.4],
];

function upto(profile: Point[], h: number) {
  const result: Point[] = [profile[0]];
  for (let i = 1; i < profile.length; i++) {
    const [r, z] = profile[i];
    const [a, b] = profile[i - 1];
    if (z > h) {
      if (h > b + 0.00001) result.push([mix(a, r, (h - b) / (z - b)), h]);
      break;
    }
    result.push([r, z]);
  }
  return result;
}
// Keep the regular samples aligned to the masonry. Split any segment
// containing a tangent so its visible end moves continuously with the eye.
function angles(profile: Point[], limit: number, { tilt, yaw }: Pose) {
  const values = [A, limit, A + turn];
  const epsilon = 1e-8;
  function insert(a: number) {
    if (
      a > A + epsilon &&
      a < A + turn - epsilon &&
      Math.abs(a - limit) > epsilon
    )
      values.push(a);
  }
  const wrap = (a: number) => a - turn * Math.floor((a - A) / turn);
  // Both halves of a rim end on the same vertical tangent. Keep the two
  // incident chords within 0.05° of it, even when the ellipse flattens.
  const tip = 2 * Math.atan(Math.cos(tilt) * Math.tan(0.045 * deg));
  for (let i = 1; i < divisions; i++) {
    const a = A + (i * turn) / divisions;
    if (!tilt || Math.abs(Math.sin(a + yaw)) > 2 * tip) insert(a);
  }
  if (tilt > 0) {
    const cot = Math.cos(tilt) / Math.sin(tilt);
    for (const a of [-yaw, pi - yaw]) {
      insert(wrap(a));
      for (const delta of [tip, turn / (4 * divisions)]) {
        insert(wrap(a - delta));
        insert(wrap(a + delta));
      }
    }
    // At a tangent the normal is perpendicular to the view direction.
    // sin(a + yaw) = (dr/dz) cot(tilt), with dr/dz = 0 for each riser.
    for (let i = 1; i < profile.length; i++) {
      const [r, z] = profile[i - 1],
        [u, v] = profile[i];
      if (v === z || r === u) continue;
      const sine = ((u - r) / (v - z)) * cot;
      if (Math.abs(sine) > 1) continue;
      const tangent = Math.asin(sine);
      for (const angle of [tangent, pi - tangent]) insert(wrap(angle - yaw));
    }
  }
  values.sort((a, b) => a - b);
  return values.filter((a, i) => !i || a - values[i - 1] > epsilon);
}

// Hatch is clipped against the same shell profile as the saw cut.
// In the section's own plane, r + z is constant along each hatch.
function cutFace(g: Sheet, angle: number, outline: Point[], alpha: number) {
  const onCut = ([r, h]: Point) => polar(r, angle, h);
  g.loop(outline.map(onCut), alpha);
  const delta = 12 / g.view.scale;
  for (let k = delta * 0.3; k < 80; k += delta) {
    const hits = [];
    let [x, y] = outline[outline.length - 1];
    for (const [r, h] of outline) {
      const f = x + y - k,
        d = r + h - k;
      if (f > 0 !== d > 0) hits.push(mix(x, r, f / (f - d)));
      x = r;
      y = h;
    }
    hits.sort((a, b) => a - b);
    for (let i = 1; i < hits.length; i += 2) {
      g.edge(
        onCut([hits[i - 1], k - hits[i - 1]]),
        onCut([hits[i], k - hits[i]]),
        hatch * alpha,
      );
    }
  }
}
function shell(g: Sheet, p: Pose, top: number, limit: number) {
  const { ground, cut } = p;
  const outside = upto(outer, top),
    inside = upto(innerWall, top);
  const profile = outside.concat(inside.slice().reverse());
  const full = angles(profile, limit, p);
  // The uncut floor and the foot of the wall share their projected edge.
  const floor = full.map((a) => polar(wall, a, ground));
  const base = at(floor, 0);
  g.strip(base, floor);
  g.face(floor);
  g.line(base, fine);
  g.line(floor);
  const az = cut ? full.filter((a) => a <= limit) : full;
  const cos = az.map(Math.cos),
    sin = az.map(Math.sin);
  const radial = ([r, z]: Point): Vec3[] =>
    az.map((_, i) => [r * cos[i], r * sin[i], z + ground]);
  const rings = profile.map(radial);
  const eyeAngle = pi / 2 - p.yaw;
  const facing = az
    .slice(1)
    .map((a, i) => Math.cos((a + az[i]) / 2 - eyeAngle) * Math.sin(p.tilt));
  const vertical = Math.cos(p.tilt);
  const show = ease(p.drum, 0, 0.065);
  const stepFoot = (i: number) =>
    i > 0 &&
    i + 1 < outside.length &&
    outside[i - 1][1] === outside[i][1] &&
    outside[i][0] === outside[i + 1][0];
  // Project the curved surface in bands. Only changes of facing and
  // architectural edges own strokes. The tessellation stays invisible.
  const sides: (boolean[] | null)[] = [];
  for (let i = 0; i < rings.length; i++) {
    const j = (i + 1) % rings.length;
    const [r, h] = profile[i],
      [u, v] = profile[j];
    if (Math.abs(r - u) + Math.abs(h - v) < 0.00001) {
      sides.push(null);
      continue;
    }
    g.strip(rings[i], rings[j]);
    const oriented = facing.map(
      (dot) => dot * (v - h) - vertical * (u - r) > 0,
    );
    sides.push(oriented);
    for (let s = cut > 0.0001 ? 1 : 0; s < oriented.length; s++) {
      if (oriented[s] === oriented[(s + oriented.length - 1) % oriented.length])
        continue;
      let start = rings[i][s];
      if (stepFoot(i)) {
        // A riser inside the lower terrace would extend the white arc
        // past the grey one. Only the part above its rear outline is ink.
        // The section plane can shorten the terrace behind the tangent.
        const a = az[s];
        const back = oriented[s] ? a - A : limit - a;
        const span = Math.acos(r / outside[i - 1][0]);
        const depth = r * Math.tan(cut ? Math.min(back, span) : span);
        const bottom = h + depth / Math.tan(p.tilt);
        if (bottom >= v) continue;
        start = polar(r, a, bottom + ground);
      }
      g.edge(start, rings[j][s], show);
    }
  }
  for (let i = 1; i < rings.length; i++) {
    const [_r, h] = profile[i];
    const rim =
      i === outside.length - 1 ||
      i === outside.length ||
      i === profile.length - 1;
    const cornice = h === 44.4;
    const terrace = h > 29.24 && h <= 33.94;
    const a = sides[(i + sides.length - 1) % sides.length],
      b = sides[i];
    let style =
      rim || cornice
        ? ink
        : terrace
          ? guide
          : i < outside.length && (h === R || h === 29.24)
            ? fine
            : 0;
    if (stepFoot(i)) style = 0;
    if (!a && !b) continue;
    for (let s = 1; s < az.length; s++) {
      const silhouette = a && b && a[s - 1] !== b[s - 1];
      if (style || silhouette)
        g.edge(rings[i][s - 1], rings[i][s], show * (silhouette ? 1 : style));
    }
  }
  // Radial joints in the shallow exterior cap.
  for (let i = 0; i < 8; i++) {
    const a = A + (i * turn) / 8;
    if (a >= limit) break;
    g.line(
      outside
        .filter(([, z]) => z >= 33.92 && z <= 44.13)
        .map(([r, z]) => polar(r, a, z + ground)),
      guide * show,
    );
  }
  if (cut > 0.0001) {
    const outline: Point[] = profile.map(([r, z]) => [r, z + ground]);
    for (const a of [A, limit]) {
      // A radial plane closes each open section with convex trapezoids.
      const levels = Array.from(new Set(profile.map(([, z]) => z))).sort(
        (a, b) => a - b,
      );
      const side = (points: Point[], z0: number, z1: number): Point => {
        for (let i = 1; i < points.length; i++) {
          const [a, b] = points[i - 1],
            [r, z] = points[i];
          if (b <= z0 + 0.00001 && z >= z1 - 0.00001 && z > b) {
            return [
              mix(a, r, (z0 - b) / (z - b)),
              mix(a, r, (z1 - b) / (z - b)),
            ];
          }
        }
        return [eye, eye];
      };
      for (let j = 1; j < levels.length; j++) {
        const u = levels[j - 1],
          v = levels[j];
        const [r0, r1] = side(outside, u, v),
          [w0, w1] = side(inside, u, v);
        g.face([
          polar(w0, a, u + ground),
          polar(r0, a, u + ground),
          polar(r1, a, v + ground),
          polar(w1, a, v + ground),
        ]);
      }
      cutFace(g, a, outline, ease(cut, 0, 0.09));
    }
  }
}

// The eight bays correspond to the alternating niches in the plan.
// Their single arch lines leave room for the floor and springing circle.
function bays(g: Sheet, p: Pose, top: number, last: number) {
  const front = pi / 2 - p.yaw;
  const show = ease(top, 10, 14);
  if (!show) return;
  for (let i = 0; i < 8; i++) {
    const a = (i * pi) / 4;
    if (i === 2) continue;
    const mid = a < cutStart ? a + turn : a;
    if (p.cut && (mid > last || mid < cutStart)) continue;
    const alpha =
      show *
      ease(Math.cos(a - front), 0.08, 0.54) *
      (p.cut ? ease(last - mid, 0.2, 0.29) : 1);
    const point = (u: number, h: number) =>
      polar(wall + 0.045, a + u / wall, p.ground + h);
    const r = 4.5;
    g.line(
      [
        point(-r, 0),
        ...series(20, (t) =>
          point(-r * Math.cos(t * pi), 6.94 + r * Math.sin(t * pi)),
        ),
        point(r, 0),
      ],
      fine * alpha,
    );
  }
}
// Five rings of twenty-eight coffer openings. Single contours follow
// spherical coordinates and keep their pitch while the shell is cut.
function coffers(g: Sheet, p: Pose, top: number, last: number) {
  if (top < R + 0.5) return;
  const depth = (a: number, v: number) =>
    Math.cos(a - (pi / 2 - p.yaw)) * Math.cos(v) * Math.sin(p.tilt) +
    Math.sin(v) * Math.cos(p.tilt);
  const direction = turn / 28;
  for (let row = 0; row < 5; row++) {
    const lo = 0.048 + 0.218 * row,
      hi = lo + 0.179;
    const growth = ease(
      top,
      R + R * Math.sin(hi) - 0.2,
      R + R * Math.sin(hi) + 0.45,
    );
    if (!growth) continue;
    for (let i = 0; i < 28; i++) {
      const a = A + i * direction,
        b = a + direction;
      const dark =
        ease(-depth((a + b) / 2, (lo + hi) / 2), 0.015, 0.26) *
        growth *
        ease(last - a, 0.45 * direction, direction) *
        (1 - 0.8 * p.sphere);
      if (!dark) continue;
      const u = a + 0.017,
        v = b - 0.017;
      const surface = (a: number, b: number) =>
        polar(
          (R - 0.075) * Math.cos(b),
          a,
          p.ground + R + (R - 0.075) * Math.sin(b),
        );
      const outline = [
        ...series(4, (f) => surface(mix(u, v, f), lo)),
        ...series(3, (f) => surface(v, mix(lo, hi, f))).slice(1),
        ...series(4, (f) => surface(mix(v, u, f), hi)).slice(1),
        ...series(3, (f) => surface(u, mix(hi, lo, f))).slice(1),
      ];
      g.line(outline, dark);
    }
  }
}

function interior(g: Sheet, p: Pose, top: number, last: number) {
  const base = p.ground;
  const reveal = ease(top, 10, 15) * (1 - 0.86 * p.sphere);
  if (!reveal) return;
  for (const z of [13.13, 21.6]) {
    if (z <= top) g.line(arc(R - 0.16, z + base, A, last, 112), fine * reveal);
  }
  for (let i = 0; i < 8; i++) {
    const a = ((i + 1) * turn) / 8;
    const alpha = reveal * ease(last - a, 0.12, 0.32);
    if (!alpha) continue;
    const point = local(a);
    const here = (u: number, z: number) =>
      point(Math.sqrt((R - 0.12) ** 2 - u * u), u, base + z);
    const frame = (r: number, y: number, h: number, q: number) =>
      g.loop([here(-r, y), here(r, y), here(r, h), here(-r, h)], q);
    if (top > 19.6) {
      const fade = ease(top, 19.6, 20.4) * alpha;
      frame(1.7, 14.8, 18.75, fine * fade);
      const other = local(a + pi / 8);
      if (last > a + pi / 8 + 0.12)
        g.loop(
          [
            other(R - 0.2, -1.7, base + 14.8),
            other(R - 0.2, 1.7, base + 14.8),
            other(R - 0.2, 1.7, base + 18.75),
            other(R - 0.2, -1.7, base + 18.75),
          ],
          fine * fade,
        );
    }
    if (i === 1) {
      frame(3.65, 0, 11.44, alpha);
      g.edge(here(0, 0), here(0, 11.44), fine * alpha);
      frame(3.12, 0.1, 10.8, fine * alpha);
    } else {
      const r = 4.52;
      g.line(
        [
          here(-r, 0),
          ...series(22, (t) =>
            here(-r * Math.cos(t * pi), 6.94 + r * Math.sin(t * pi)),
          ),
          here(r, 0),
        ],
        alpha,
      );
      for (const s of [-1, 1]) {
        const [x, y] = point(Math.sqrt((R - 0.55) ** 2 - 4.9 ** 2), 4.9 * s);
        column(g, x, y, base, 11.82, 0.38, fine * alpha, false);
      }
    }
  }
}

function shellHeight({ drum, crown }: Pose) {
  return R * drum + (44.4 - R) * crown;
}
export function aperture(p: Pose) {
  const top = shellHeight(p);
  const inside = upto(innerWall, top);
  return { height: p.ground + top, r: inside[inside.length - 1][0] };
}
export function rotunda(g: Sheet, p: Pose) {
  const { ground: z, drum, crown, cut } = p;
  if (!drum) return;
  const top = shellHeight(p);
  const limit = A + turn - cut;
  if (p.tilt < pi / 2 - 0.001 && (top < 41 || cut > 0))
    mosaic(
      g,
      z,
      (1 - 0.75 * p.sphere) *
        Math.max(p.paper, 1 - ease(top, 5, 21), ease(cut, 0.3, 1.7)),
      p.flatNotes > 0,
    );
  shell(g, p, top, limit);
  // Keep the eight pier cavities from the plan in register as the wall
  // rises. The cap takes over when the cylinder reaches the spring line.
  const piers = fine * ease(drum, 0.1, 0.38) * (1 - ease(crown, 0, 0.32));
  if (piers)
    for (let i = 0; i < 8; i++) {
      const [x, y] = polar(25, A + (i * pi) / 4);
      g.line(circle(x, y, 1.52, z + top), piers);
    }
  bays(g, p, top, limit);
  if (top < 39 || cut > 0 || p.tilt < 0.43) interior(g, p, top, limit);
  coffers(g, p, top, limit);
}
