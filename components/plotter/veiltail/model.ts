import { ease, type Pose, rad, tau } from "./score";
import {
  blend,
  type Cubic,
  cheek,
  curve,
  eye,
  type Fin,
  fins,
  gill,
  gillR,
  hub,
  lobes,
  lower,
  mix,
  mouth,
  nose,
  type Point,
  paddle,
  pivot,
  polar,
  root,
  upper,
} from "./shape";

export type Vec3 = [number, number, number];
type Project = (v: Point | Vec3) => Vec3;
export type Stroke = { points: Vec3[]; alpha: number; hidden: number };
type Pectoral = { outline: Vec3[]; rib: Vec3[]; opacity: number };

// Invert the two monotone Béziers once. Profile interpolation then
// costs two lookups even when the spine is being rebuilt each frame.
function lookup(side: Cubic) {
  const rows = Array.from({ length: 1041 }, (_, i) => {
    const x = 56 + i / 4;
    return curve(
      side,
      root((k) => curve(side, k)[0] - x),
    )[1];
  });
  return (x: number) => {
    const i = Math.max(0, Math.min(1040, (x - 56) * 4)),
      j = Math.min(1039, Math.floor(i));
    return mix(rows[j], rows[j + 1], i - j);
  };
}
const top = lookup(upper),
  bottom = lookup(lower);

const { cos, sin, sqrt } = Math;
const strip = <T>(n: number, point: (u: number) => T) =>
  Array.from({ length: n + 1 }, (_, i) => point(i / n));
const sample = (points: Cubic, n = 32) => strip(n, (u) => curve(points, u));
const loop = (center: Point, r: number, n = 32) =>
  strip(n, (s) => polar(center, r, s * tau));
const span = (a: Point, b: Point, n = 36) => strip(n, (s) => blend(a, b, s));
const rim = (edge: Fin) => [...sample(edge[0]), ...sample(edge[1]).slice(1)];
const interp = (a: Vec3, b: Vec3, s: number): Vec3 => [
  mix(a[0], b[0], s),
  mix(a[1], b[1], s),
  mix(a[2], b[2], s),
];

// Integrate a field of unit tangents. The swimming wave travels from
// head to tail and grows aft of the gill, without stretching the spine.
function bend(p: Pose, x: number) {
  const u = (x - nose[0]) / 400;
  const envelope = 0.069 + 0.81 * ease(u, 0.19, 1.15);
  const sway = p.power * envelope * sin(p.wave + 1.6 - 6.15 * u);
  const wake = p.turn * 0.53 * (u - 0.21) * ease(u, 0.15, 0.78);
  return sway + wake;
}
export const tailFlex = (p: Pose) => (bend(p, 435) - bend(p, 220)) / rad;
function spine(p: Pose): Project {
  const path: [number, number, number, number][] = [];
  let a = 0,
    b = 0;
  for (let x = 56; x <= 458; x += 2) {
    const theta = bend(p, x);
    path.push([a, b, cos(theta), sin(theta)]);
    const mid = bend(p, x + 1);
    a += 2 * cos(mid);
    b += 2 * sin(mid);
  }
  const [baseX, baseZ] = path[72];
  return ([x, y, z = 0]) => {
    const f = (x - 56) * 0.5,
      j = Math.floor(f);
    const u = f - j,
      l = path[j],
      r = path[j + 1];
    const a = mix(l[0], r[0], u),
      b = mix(l[1], r[1], u),
      c = mix(l[2], r[2], u),
      s = mix(l[3], r[3], u);
    return [a - baseX - s * z, y - 220, b - baseZ + c * z];
  };
}
function camera(p: Pose) {
  const ca = cos(p.yaw),
    sa = sin(p.yaw),
    cb = cos(p.bank * rad),
    sb = sin(p.bank * rad),
    cp = cos(p.pitch),
    sp = sin(p.pitch),
    cl = cos(p.look),
    sl = sin(p.look);
  return ([x, y, z]: Vec3): Vec3 => {
    const v = y * cb - z * sb,
      w = y * sb + z * cb;
    const h = x * cp - v * sp,
      r = x * sp + v * cp;
    const d = w * ca - h * sa;
    const depth = d * cl - r * sl,
      zoom = p.scale / (1 - (depth * p.live) / 880);
    return [
      p.x + (h * ca + w * sa) * zoom,
      p.y + (r * cl + d * sl) * zoom,
      depth,
    ];
  };
}
// The envelope of the rings gives the visible outline even when looking
// nearly along the spine. Sample signed facing at vertices, then interpolate
// the zero crossings of the normals on the *original* projected surface.
const rows = 64,
  cols = 48;
const slices = strip(rows, (i) => 56 + (260 * (1 - cos(i * Math.PI))) / 2);
const profile = (x: number): Vec3 => {
  const upper = top(x),
    lower = bottom(x);
  const u = (x - 56) / 260;
  return [
    (upper + lower) * 0.5,
    (lower - upper) * 0.5,
    41.5 * Math.sqrt(Math.max(0, 1 - (2 * u - 1) ** 2)) * (1.22 - 0.65 * u) +
      6 * u * u * u,
  ];
};
const rings = slices.map((x) => {
  const [mid, h, r] = profile(x);
  return Array.from({ length: cols }, (_, i): Vec3 => {
    const t = (i * tau) / cols;
    return [x, mid + h * sin(t), r * cos(t)];
  });
});
const stations = [31, 38, 45, 52];
const triangles: [number, number, number][] = [];
const idx = (j: number, i: number) => j * cols + ((i + cols) % cols);
for (let j = 0; j < rows; j++) {
  for (let i = 0; i < cols; i++) {
    const a = idx(j, i),
      b = idx(j, i + 1),
      c = a + cols,
      d = b + cols;
    triangles.push([a, b, c], [b, d, c]);
  }
}

export { triangles };

function hull(project: Project) {
  const grid = rings.flatMap((section) => section.map(project));
  const facing = new Float32Array(grid.length);
  for (let j = 1; j <= rows; j++) {
    for (let i = 0; i < cols; i++) {
      const a = grid[idx(j, i - 1)],
        b = grid[idx(j, i + 1)],
        c = grid[idx(j - 1, i)],
        d = grid[idx(Math.min(rows, j + 1), i)];
      facing[idx(j, i)] =
        (d[0] - c[0]) * (b[1] - a[1]) - (d[1] - c[1]) * (b[0] - a[0]);
    }
  }
  for (let i = 0; i < cols; i++) facing[i] = facing[cols + i];
  const edge = (a: number, b: number) =>
    interp(grid[a], grid[b], facing[a] / (facing[a] - facing[b]));
  const silhouette: [Vec3, Vec3][] = [];
  for (const [a, b, c] of triangles) {
    const A = facing[a] > 0,
      B = facing[b] > 0,
      C = facing[c] > 0;
    if (A === B && B === C) continue;
    if (A === B) silhouette.push([edge(b, c), edge(a, c)]);
    else if (B === C) silhouette.push([edge(a, b), edge(a, c)]);
    else silhouette.push([edge(a, b), edge(b, c)]);
  }
  return { grid, silhouette };
}
function skin([x, y]: Point, side: number): Vec3 {
  const [mid, h, r] = profile(x);
  return [
    x,
    y,
    side * r * sqrt(Math.max(0, 1 - ((y - mid) / Math.max(1e-8, h)) ** 2)),
  ];
}
const cheeks = strip(42, (k) => polar(gill, gillR, mix(...cheek, k)));
const mouthLine = sample(mouth, 14);
const gillMark = [loop(eye, 9), loop(eye, 3.8), cheeks, mouthLine];
const finsData = fins.map((f, i) => {
  const edge = rim(f);
  const attach = (x: number): Point => [x, i ? bottom(x) : top(x)];
  return {
    edge,
    attach,
    rib: span(attach(i ? 233 : 208), curve(f[1], 0.28), 18),
  };
});
const paddles = rim(paddle);
const lobesData = lobes.map((l) => ({
  edge: rim([l.rim, l.hem]),
  ribs: [span(...l.ray), sample(l.inner)],
  fan: strip(30, (s) =>
    curve(
      [
        polar(pivot, hub, Math.atan2(l.tip[1] - 220, 119) * 0.82),
        blend(pivot, l.tip, 0.38),
        blend(l.tip, curve(l.hem, 0.3), 0.75),
        curve(l.hem, 0.29),
      ],
      s,
    ),
  ),
}));
export function model(p: Pose) {
  const deform = spine(p),
    lens = camera(p);
  const project: Project = (v) => lens(deform(v));
  const { grid, silhouette } = hull(project);
  const lines: Stroke[] = [],
    paddlesInView: Pectoral[] = [];
  const line = (points: Vec3[], alpha = 1, hidden = 0.14) => {
    if (alpha > 0.001) lines.push({ points, alpha, hidden });
  };
  const ink = p.live;
  // Registration hoops and two flank curves carry the change of volume.
  for (const j of stations)
    line(
      strip(cols, (k) => grid[idx(j, Math.round(k * cols))]),
      0.32 * ink,
      0.1 * ink,
    );
  for (const i of [1, cols / 2 - 1]) {
    const flank = strip(
      rows - 28,
      (k) => grid[idx(28 + Math.round(k * (rows - 28)), i)],
    );
    const t = (i * tau) / cols;
    const p0 = polar(
      gill,
      gillR,
      Math.asin((profile(158)[0] + profile(158)[1] * sin(t) - gill[1]) / gillR),
    );
    line([project(skin(p0, i === 1 ? 1 : -1)), ...flank], 0.32 * ink, 0);
  }
  const end = strip(cols, (k) => grid[idx(rows, Math.round(k * cols))]);
  line(end, ink * 0.55, ink * 0.16);
  for (const side of [1, -1]) {
    const fade = side === 1 ? 1 : ink;
    for (const path of gillMark) {
      line(
        path.map((v) => project(skin(v, side))),
        fade,
        0,
      );
    }
    // Paired pectoral fins rotate off their own roots, with one trailing
    // the other into a bank. Their distal tips lag the power stroke.
    const root = skin(paddle[0][0], side);
    const scull = ([x, y]: Point) => {
      const u = (x - root[0]) / 56;
      const f = p.wave - 1.25 * u + side * 0.19;
      const a = ink * (0.91 + 0.35 * sin(f) + side * 0.004 * p.bank);
      const h = (x - root[0]) * cos(a);
      return project([
        root[0] + h,
        y +
          ink * u * (5 + 10 * sin(f - 0.7)) +
          ink * 0.42 * (y - root[1] - u * 23),
        root[2] + side * (x - root[0]) * sin(a),
      ]);
    };
    paddlesInView.push({
      outline: paddles.map(scull),
      rib: span(
        blend(paddle[0][0], paddle[0][3], 0.09),
        curve(paddle[1], 0.27),
        16,
      ).map(scull),
      opacity: fade,
    });
  }
  const finTips = finsData.map(({ edge, attach, rib }, i) => {
    const sail = ([x, y]: Point) => {
      const d = y - attach(x)[1];
      const w = p.power * 0.27 * sin(p.wave - x * 0.016);
      return project([x, y + d * (cos(w) - 1), d * sin(w)]);
    };
    const edgeInView = edge.map(sail);
    line(edgeInView);
    line(rib.map(sail), 0.32 * ink);
    return sail(fins[i][0][3]);
  });
  const bank = finTips[0];
  // A pliable tail sheet follows the peduncle. The two lobes have the
  // same rest radius and fold inward a little during the strongest kicks.
  const veil = ([x, y]: Point): Vec3 => {
    const u = (x - 316) / 119,
      v = (y - 220) / 120;
    const phase = p.wave - 2.85 - u * 1.28 - Math.abs(v) * 0.49;
    const fold = p.power * ease(u, 0, 1);
    const twist = fold * (0.21 * sin(phase) + 0.058 * v * cos(phase));
    const height = 1 - fold * (0.05 + 0.095 * cos(phase) ** 2);
    return [
      x,
      220 + (y - 220) * height * cos(twist),
      (y - 220) * sin(twist) + fold * 7 * sin(phase - 0.33) * v * v,
    ];
  };
  const tail = (v: Point) => project(veil(v));
  const tips = lobes.map((l) => deform(veil(l.tip)));
  const [a, b] = tips;
  const landmarks = { bank, span: lens(a), sweep: lens(b) };
  for (const { edge, ribs, fan } of lobesData) {
    line(edge.map(tail));
    for (const ray of ribs) line(ray.map(tail), 0.32);
    line(fan.map(tail), 0.32 * ink);
  }
  for (const s of [-1, 1])
    line(
      span([316, 220 + 15 * s], [316, 220 + hub * s], 5).map(project),
      1 - ink * 0.85,
    );
  for (const r of [hub, 2.6]) line(loop(pivot, r).map(project), 1 - ink * 0.35);
  return {
    lines,
    grid,
    silhouette,
    paddlesInView,
    live: ink,
    landmarks,
    span: Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]),
    sweep: tailFlex(p),
  };
}

export type Fish = ReturnType<typeof model>;
