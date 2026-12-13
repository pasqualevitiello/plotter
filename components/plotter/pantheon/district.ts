import type { Point, Sheet, Vec3 } from "../projection";
import {
  along,
  arc,
  at,
  ease,
  fine,
  guide,
  pi,
  rect,
  turn,
} from "../projection";
import type { Pose } from "./score";

// A small, deliberately schematic piece of the rione. Each pair of
// opposite frontages sets out one block. The gaps are the streets.
const blocks: [Point, Point, Point, Point, number[], number[]][] = [
  [
    [-55, -16],
    [-26, -34],
    [-47, -4],
    [-28, -19],
    [0.52, 0.48],
    [13, 10],
  ],
  [[-18, -34], [-6, -35], [-19, -29], [-14, -30], [1], [7]],
  [
    [-62, 5],
    [-48, 1],
    [-59, 26],
    [-46, 21],
    [0.42, 0.58],
    [9, 12],
  ],
  [
    [-43, 1],
    [-33, -3],
    [-40, 22],
    [-30, 16],
    [0.56, 0.44],
    [12, 10],
  ],
  [
    [-55, 31],
    [-37, 25],
    [-50, 50],
    [-33, 45],
    [0.64, 0.36],
    [13, 10],
  ],
  [
    [-32, 24],
    [-23, 22],
    [-28, 46],
    [-22, 45],
    [0.42, 0.58],
    [9, 11],
  ],
  [[-46, 56], [-31, 50], [-32, 67], [-23, 59], [1], [11]],
  [[-19, 57], [-12, 56], [-18, 66], [-10, 64], [1], [7]],
  [
    [31, -33],
    [48, -26],
    [26, -23],
    [42, -17],
    [0.45, 0.55],
    [10, 12],
  ],
  [
    [34, -10],
    [49, -14],
    [33, 13],
    [47, 11],
    [0.32, 0.36, 0.32],
    [13, 11, 13],
  ],
  [
    [53, -9],
    [62, -8],
    [51, 15],
    [61, 18],
    [0.5, 0.5],
    [9, 11],
  ],
  [
    [29, 19],
    [44, 16],
    [23, 40],
    [38, 44],
    [0.48, 0.52],
    [11, 14],
  ],
  [
    [49, 21],
    [61, 24],
    [44, 45],
    [53, 48],
    [0.54, 0.46],
    [10, 12],
  ],
  [[25, 47], [38, 51], [26, 57], [34, 59], [1], [11]],
  [[10, 62], [17, 63], [10, 68], [17, 69], [1], [8]],
];
function offset(points: Point[], amount: number): Point[] {
  const n = points.length;
  const edges = points.map(([x, y], i) => {
    const [u, v] = points[(i + 1) % n],
      d = Math.hypot(u - x, v - y);
    return [(v - y) / d, (x - u) / d];
  });
  return points.map(([x, y], i) => {
    const [u, v] = edges[(i + n - 1) % n],
      [a, b] = edges[i],
      k = amount / (1 + u * a + v * b);
    return [x + k * (u + a), y + k * (v + b)];
  });
}
const parcels: { lot: Point[]; height: number }[] = [];
const curbs: Point[][] = [];
for (const [a, b, c, d, weights, heights] of blocks) {
  const lot = [a, b, d, c];
  curbs.push(offset(lot, 1.18));
  // One continuous eave per street front, using the weighted height
  // of its original parcels. Roof ridges mark the centre of each block.
  const height = weights.reduce((sum, w, i) => sum + w * heights[i], 0);
  parcels.push({ lot, height });
}

// The site plan is a measuring surface. Keep it visible through the blocks.
// Only the eave, one ridge and their projections rise above each curb.
function house(
  g: Sheet,
  lot: Point[],
  height: number,
  k: number,
  mute: number,
  base: number,
) {
  const h = base + height * k;
  const top = at(lot, h),
    foot = at(lot, base);
  const projectedRise = height * k * g.view.scale * Math.sin(g.view.tilt);
  g.loop(top, fine * mute);
  // Trim intersections between neighbours. The curb is kept on the
  // drawing plane below, so the street widths remain legible.
  g.strip(foot, top, true);
  g.face(top);
  if (projectedRise > 0.01) {
    const show = ease(projectedRise, 0, 3) * mute;

    for (let i = 0; i < 4; i++) g.edge(foot[i], top[i], guide * show);
  }
  // One ridge indicates the roof pitch. Omit small returns and chimneys.
  const across = Math.hypot(lot[1][0] - lot[0][0], lot[1][1] - lot[0][1]);
  const alongLot = Math.hypot(lot[3][0] - lot[0][0], lot[3][1] - lot[0][1]);
  if (Math.max(across, alongLot) < 11) return;
  const q = across > alongLot ? top : [top[1], top[2], top[3], top[0]];
  const a = along(q[0], q[3], 0.5),
    b = along(q[1], q[2], 0.5);
  const left = along(a, b, 0.24),
    right = along(a, b, 0.76);
  left[2] = right[2] = h + 1.6 * k;
  g.line([q[0], left, right, q[1]], guide * mute);
  g.edge(q[2], right, guide * mute);
  g.edge(q[3], left, guide * mute);
}

// A small stepped basin and obelisk hold the open end of the piazza.
export const basin: Point = [-1.8, 60.3];
function fountain(g: Sheet, k: number, mute: number) {
  const [px, py] = basin;
  const ring = (r: number, z: number, n = 8): Vec3[] =>
    arc(r, z * k, pi / 8, turn + pi / 8, n).map(([x, y, h]) => [
      x + px,
      y * 0.87 + py,
      h,
    ]);
  let low = ring(4, 0);
  for (const [r, z] of [
    [4, 0.3],
    [3.55, 0.3],
    [3.55, 0.6],
    [2.94, 0.6],
    [2.94, 1.45],
    [2.55, 1.5],
    [1.35, 1.5],
    [0.82, 3.8],
  ]) {
    const up = ring(r, z);
    g.strip(low, up);
    g.line(up, (z === 0.6 || z === 1.5 ? fine : guide) * mute);
    low = up;
  }
  const foot = rect(px - 0.67, py - 0.67, px + 0.67, py + 0.67, 3.8 * k);
  const cap = rect(px - 0.35, py - 0.35, px + 0.35, py + 0.35, 11 * k);
  g.strip(foot, cap, true);
  g.loop(foot, fine * mute);
  g.loop(cap, guide * mute);
  if (k > 0.01)
    for (let j = 0; j < 4; j++)
      g.line([foot[j], cap[j], [px, py, 12.4 * k]], fine * mute);
}

export function district(g: Sheet, { town, street, context }: Pose) {
  if (context < 0.002) return;
  const base = 0.23 * street;
  for (const { lot, height } of parcels)
    house(g, lot, height, town, context, base);
  g.foreground();
  for (const curb of curbs) g.loop(at(curb, base), guide * context);
  // Trace the continuous pavement around the circular site.
  {
    const r = 29.25,
      x = 18.35,
      a = Math.acos(x / r);
    const y = Math.sin(a) * r;
    g.line(
      [
        [x, 48, 0.28 * street],
        [x, y, 0.28 * street],
        ...arc(r, 0.28 * street, a, -pi - a, 144),
        [-x, 48, 0.28 * street],
      ],
      guide * context,
    );
  }
  for (const side of [-1, 1]) {
    const u = side * 18.35;
    g.line(
      [
        [u, 47.95, 0.28 * street],
        [u, 49.5, 0.28 * street],
        [side * 9, 55, 0.28 * street],
        [side * 6.6, 64, 0.28 * street],
      ],
      guide * context,
    );
  }
  fountain(g, town, context);
}
