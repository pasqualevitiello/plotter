import {
  fine,
  ink,
  mix,
  type Point,
  type Sheet,
  type Vec3,
} from "../projection";
import { shell } from "./surfaces";

// Each pair of cubic curves describes opposite edges of the grip. The
// shoulder, finger recess and flared foot have different curvatures.
type Section = [outer: Point, inner: Point];
const stations: Section[] = [
  [
    [43.68, 132],
    [41.7, 113],
  ],
  [
    [49, 136],
    [46, 114.3],
  ],
  [
    [53, 140],
    [51, 116],
  ],
  [
    [59, 140.5],
    [55.2, 118.6],
  ],
  [
    [65.5, 141],
    [60.4, 121.5],
  ],
  [
    [69.5, 141.6],
    [64.1, 124.4],
  ],
  [
    [75.2, 136.4],
    [67.6, 122],
  ],
  [
    [81.7, 130.3],
    [70, 120.4],
  ],
  [
    [86.4, 125.3],
    [70.7, 116.8],
  ],
  [
    [85.5, 119],
    [69.1, 112.8],
  ],
  [
    [84.2, 109],
    [66.5, 106.4],
  ],
  [
    [78.2, 94.5],
    [64.1, 97],
  ],
  [
    [71.4, 83.5],
    [61.8, 88.6],
  ],
  [
    [67.7, 77.5],
    [60.1, 82.5],
  ],
  [
    [63, 71.6],
    [58.2, 79.7],
  ],
  [
    [60.5, 68.6],
    [53.3, 78.9],
  ],
  [
    [59.3, 67.1],
    [50.7, 78.6],
  ],
  [
    [58.1, 67.4],
    [49.6, 77.7],
  ],
  [
    [56.8, 68.5],
    [51.1, 75.6],
  ],
];

function profile(i: number, side: 0 | 1, t: number): Point {
  const a = stations[i][side],
    b = stations[i + 1][side],
    c = stations[i + 2][side],
    d = stations[i + 3][side];
  const s = 1 - t;
  const at = (k: 0 | 1) =>
    s ** 3 * a[k] + 3 * s * t * (s * b[k] + t * c[k]) + t ** 3 * d[k];
  return [at(0), at(1)];
}

// A narrow bevel follows the entire handle, including the end stop.
const section: Point[] = [
  [0, 0],
  [0.025, -0.67],
  [0.13, -1],
  [0.87, -1],
  [0.975, -0.67],
  [1, 0],
  [0.975, 0.67],
  [0.87, 1],
  [0.13, 1],
  [0.025, 0.67],
];
export function grip(g: Sheet, lift: number) {
  const rings: Vec3[][] = [];
  for (let i = 0; i < stations.length - 1; i += 3) {
    for (let j = i ? 1 : 0; j <= 9; j++) {
      const t = j / 9;
      const [x, z] = profile(i, 0, t);
      const [u, h] = profile(i, 1, t);
      const depth = mix(8.7, 6.7, (i + 3 * t) / (stations.length - 1));
      rings.push(
        section.map(
          ([k, y]): Vec3 => [mix(x, u, k), y * depth, mix(z, h, k) + lift],
        ),
      );
    }
  }
  const last = rings.length - 1;
  g.face(rings[0]);
  g.face(rings[last]);
  shell(
    g,
    rings,
    (_, i) => (i === 2 || i === 3 || i === 7 || i === 8 ? fine : 0),
    (row) => (row === 0 || row === last ? ink : 0),
  );
}
