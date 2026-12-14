export type View = {
  tilt: number;
  yaw: number;
  roll?: number;
  scale: number;
  x: number;
  y: number;
};

export type Point = [number, number];
export type Vec3 = [number, number, number];

// Orthographic projection and hidden-line removal. A face can interrupt a
// more distant stroke, but never paints a surface or a background color.
export const pi = Math.PI,
  turn = pi * 2,
  deg = pi / 180;
export const mix = (a: number, b: number, t: number) => a + (b - a) * t;
export const clamp = (t: number) => Math.max(0, Math.min(1, t));
export function ease(t: number, a = 0, b = 1) {
  const s = clamp((t - a) / (b - a));
  return s * s * (3 - 2 * s);
}
export const along = (a: Vec3, b: Vec3, s: number): Vec3 => [
  mix(a[0], b[0], s),
  mix(a[1], b[1], s),
  mix(a[2], b[2], s),
];
export const polar = (r: number, a: number, z = 0): Vec3 => [
  r * Math.cos(a),
  r * Math.sin(a),
  z,
];
export function series<T>(count: number, point: (t: number) => T) {
  return Array.from({ length: count + 1 }, (_, i) => point(i / count));
}
export const arc = (r: number, z: number, a = 0, b = turn, count = 128) =>
  series(count, (s) => polar(r, mix(a, b, s), z));
export const rect = (
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  z = 0,
): Vec3[] => [
  [x0, y0, z],
  [x1, y0, z],
  [x1, y1, z],
  [x0, y1, z],
];
export const at = (points: (Point | Vec3)[], z: number): Vec3[] =>
  points.map(([x, y]) => [x, y, z]);
export const ink = 1,
  fine = 0.32,
  guide = 0.14,
  hatch = 0.18;
export const round = (n: number) => Math.round(n * 100) / 100;
export const xy = (p: Point | Vec3) => `${round(p[0])} ${round(p[1])}`;

// Lengths use the model’s own units. At zero yaw +y faces the viewer, +z is up.
// Depth is in the same projected units as x and y, positive toward the eye.
export function camera({ tilt, yaw, roll = 0, scale, x, y }: View) {
  const a = Math.cos(yaw),
    b = Math.sin(yaw);
  const c = Math.cos(tilt),
    d = Math.sin(tilt);
  const cos = Math.cos(roll),
    sin = Math.sin(roll);
  return ([u, v, h]: Vec3): Vec3 => {
    const f = b * u + a * v;
    const across = a * u - b * v;
    const down = c * f - d * h;
    return [
      x + scale * (cos * across - sin * down),
      y + scale * (sin * across + cos * down),
      scale * (d * f + c * h),
    ];
  };
}

const tile = 24,
  columns = Math.ceil(560 / tile),
  rows = Math.ceil(440 / tile);
const col = (x: number) =>
  Math.max(0, Math.min(columns - 1, Math.floor(x / tile)));
const row = (y: number) =>
  Math.max(0, Math.min(rows - 1, Math.floor(y / tile)));
type Face = {
  x0: number;
  x1: number;
  y0: number;
  y1: number;
  near: number;
  dx: number;
  dy: number;
  base: number;
  bounds: number[];
  index: number;
  id: number;
};
export type Sheet = ReturnType<typeof sheet>;
export type Layers = [opacity: number, segments: number[]][];
export function sheet(view: View) {
  const project = camera(view);
  const cells: Face[][] = Array.from({ length: columns * rows }, () => []);
  const segments: [Vec3, Vec3, number, number][] = [];
  // Context can hide other context. It can never cut through the subject.
  // The footprint and monument start a new layer after the city faces.
  let faceCount = 0,
    clip = 0;
  function foreground() {
    clip = faceCount;
  }
  function trace(draw: () => void) {
    const previous = clip;
    clip = Infinity;
    draw();
    clip = previous;
  }
  let opacity = 1;
  const layer = (value: number) => {
    opacity = value;
  };
  let serial = 0;
  // Each convex polygon defines one depth plane and a set of half-spaces.
  // Index only the screen tiles it touches. No pixel sampling at boundaries.
  function face(vertices: Vec3[]) {
    const pts = vertices.map(project);
    const [x, y, z] = pts[0];
    let x0 = x,
      x1 = x,
      y0 = y,
      y1 = y,
      near = z,
      nx = 0,
      ny = 0,
      nz = 0;
    let p = pts[pts.length - 1];
    for (const q of pts) {
      x0 = Math.min(x0, q[0]);
      y0 = Math.min(y0, q[1]);
      x1 = Math.max(x1, q[0]);
      y1 = Math.max(y1, q[1]);
      near = Math.max(near, q[2]);
      nx += (p[1] - q[1]) * (p[2] + q[2]);
      ny += (p[2] - q[2]) * (p[0] + q[0]);
      nz += (p[0] - q[0]) * (p[1] + q[1]);
      p = q;
    }
    if (Math.abs(nz) < 0.00001 || x1 < 0 || x0 > 560 || y1 < 0 || y0 > 440)
      return;
    const dx = -nx / nz,
      dy = -ny / nz,
      base = z - x * dx - y * dy;
    const bounds = [],
      sign = Math.sign(nz);
    for (const q of pts) {
      const u = sign * (p[1] - q[1]),
        v = sign * (q[0] - p[0]);
      // Scale the numerical margin with the edge normal. A constant
      // offset expands short facets enough to cut a gap at a tangent.
      const margin = 1e-10 * (Math.abs(u) + Math.abs(v));
      bounds.push(u, v, -u * p[0] - v * p[1] + margin);
      p = q;
    }
    const f = {
      x0,
      x1,
      y0,
      y1,
      near,
      dx,
      dy,
      base,
      bounds,
      index: faceCount++,
      id: 0,
    };
    const right = col(x1),
      bottom = row(y1);
    for (let j = row(y0); j <= bottom; j++)
      for (let i = col(x0); i <= right; i++) cells[i + j * columns].push(f);
  }
  function edge(a: Vec3, b: Vec3, strength = ink) {
    if (strength > 0.002)
      segments.push([project(a), project(b), strength * opacity, clip]);
  }
  function line(points: Vec3[], strength = ink, close = false) {
    if (points.length < 2 || strength <= 0.002) return;
    const first = project(points[0]);
    let a = first;
    for (let i = 1; i < points.length; i++) {
      const b = project(points[i]);
      segments.push([a, b, strength * opacity, clip]);
      a = b;
    }
    if (close) segments.push([a, first, strength * opacity, clip]);
  }
  const loop = (pts: Vec3[], strength = ink) => line(pts, strength, true);
  function strip(lower: Vec3[], upper: Vec3[], close = false) {
    for (let i = close ? 0 : 1; i < lower.length; i++) {
      const j = i ? i - 1 : lower.length - 1;
      face([lower[j], lower[i], upper[i], upper[j]]);
    }
  }
  // Return intervals of the segment where every half-space holds AND
  // the face is nearer. Coplanar lines belong to the surface itself.
  function visible(
    a: Vec3,
    b: Vec3,
    strength: number,
    clip: number,
    paths: Map<number, number[]>,
  ) {
    const x = a[0],
      y = a[1],
      z = a[2],
      u = b[0],
      v = b[1],
      w = b[2];
    const x0 = Math.min(x, u),
      x1 = Math.max(x, u),
      y0 = Math.min(y, v),
      y1 = Math.max(y, v);
    if (x1 < 0 || x0 > 560 || y1 < 0 || y0 > 440 || x1 - x0 + y1 - y0 < 0.006)
      return;
    const dx = u - x,
      dy = v - y,
      low = Math.min(z, w) + 0.015;
    const spans = [0, 1];
    serial++;
    const right = col(x1),
      bottom = clip < faceCount ? row(y1) : -1;
    for (let j = row(y0); j <= bottom; j++)
      for (let i = col(x0); i <= right; i++) {
        faces: for (const f of cells[i + j * columns]) {
          if (f.index < clip || f.id === serial) continue;
          f.id = serial;
          if (f.near < low || x1 < f.x0 || x0 > f.x1 || y1 < f.y0 || y0 > f.y1)
            continue;
          let lo = 0,
            hi = 1;
          const d0 = f.dx * x + f.dy * y + f.base - z - 0.015,
            d1 = f.dx * u + f.dy * v + f.base - w - 0.015;
          if (d0 <= 0 && d1 <= 0) continue;
          if (d0 <= 0) lo = d0 / (d0 - d1);
          else if (d1 <= 0) hi = d0 / (d0 - d1);
          const h = f.bounds;
          for (let k = 0; k < h.length; k += 3) {
            const m = h[k] * x + h[k + 1] * y + h[k + 2];
            const n = h[k] * u + h[k + 1] * v + h[k + 2];
            if (m < 0 && n < 0) continue faces;
            if (m < 0) lo = Math.max(lo, m / (m - n));
            if (n < 0) hi = Math.min(hi, m / (m - n));
            if (hi <= lo) continue faces;
          }
          for (let k = spans.length - 2; k >= 0; k -= 2) {
            const s = spans[k],
              t = spans[k + 1];
            if (t <= lo || s >= hi) continue;
            if (s < lo && hi < t) spans.splice(k, 2, s, lo, hi, t);
            else if (s < lo) spans[k + 1] = lo;
            else if (t > hi) spans[k] = hi;
            else spans.splice(k, 2);
          }
          if (!spans.length) return;
        }
      }
    const alpha = Math.round(strength * 1000) / 1000;
    let path = paths.get(alpha);
    if (!path) {
      path = [];
      paths.set(alpha, path);
    }
    for (let k = 0; k < spans.length; k += 2) {
      const s = spans[k],
        t = spans[k + 1];
      if ((t - s) * (x1 - x0 + y1 - y0) > 0.015)
        path.push(x + s * dx, y + s * dy, x + t * dx, y + t * dy);
    }
  }
  function finish(): Layers {
    const paths = new Map<number, number[]>();
    for (const [a, b, strength, start] of segments)
      visible(a, b, strength, start, paths);
    // Shared lot boundaries and section silhouettes can coincide. Keep
    // one owner at SVG precision, regardless of traversal direction.
    const layers = Array.from(paths).sort((a, b) => a[0] - b[0]);
    const owned = new Set<string>();
    const vertex = (x: number, y: number) =>
      Math.round(x * 100) * 65536 + Math.round(y * 100);
    for (let i = layers.length - 1; i >= 0; i--) {
      const data = layers[i][1];
      let n = 0;
      for (let j = 0; j < data.length; j += 4) {
        const a = vertex(data[j], data[j + 1]),
          b = vertex(data[j + 2], data[j + 3]);
        const key = a < b ? `${a}/${b}` : `${b}/${a}`;
        if (owned.has(key)) continue;
        owned.add(key);
        for (let k = 0; k < 4; k++) data[n++] = data[j + k];
      }
      data.length = n;
    }
    return layers.filter(([, data]) => data.length);
  }
  return {
    view,
    face,
    edge,
    line,
    loop,
    strip,
    finish,
    trace,
    foreground,
    layer,
  };
}
