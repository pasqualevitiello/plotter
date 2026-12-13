import {
  along,
  fine,
  guide,
  ink,
  mix,
  rect,
  type Sheet,
  series,
  sheet,
  type Vec3,
  type View,
} from "../projection";

// Metres. The public dimensions set the datums. Bay spacing, bracing, the
// arch and the lantern are simplified for a drawing just 560 units across.
// https://www.toureiffel.paris/fr/le-monument/chiffres-cle
export const tower = {
  span: 125,
  pier: 25,
  first: 57,
  second: 115,
  summit: 276,
  tip: 330,
};

type Station = [height: number, outside: number, inside: number];
const { span, pier, first, second, summit, tip } = tower;
const deckRadius = { first: 38, second: 22, summit: 9 };
export const floors = [
  { name: "Summit", height: summit, r: deckRadius.summit },
  { name: "Second floor", height: second, r: deckRadius.second },
  { name: "First floor", height: first, r: deckRadius.first },
];
const lower: Station[] = [
  [5, 59, 40],
  [16, 53.1, 34.8],
  [28, 47.2, 29.8],
  [40, 41.8, 25.2],
  [51, 37.4, 21.3],
];
const upper: Station[] = [
  [first, 35, 19.5],
  [68, 31.1, 16.2],
  [79, 27.5, 13.2],
  [90, 24.3, 10.5],
  [100, 21.7, 8.3],
  [110, 19.3, 6.3],
];
const spire: Station[] = [
  [second + 6, 16.8, 4.3],
  [134, 14.5, 1.8],
  [146, 12.7, 0],
];
const stem = [
  [146, 12.7],
  [159, 11.1],
  [172, 9.7],
  [184, 8.7],
  [196, 7.9],
  [208, 7.2],
  [219, 6.65],
  [230, 6.2],
  [241, 5.85],
  [252, 5.55],
  [262, 5.35],
  [272, 5.2],
];

function square(r: number, z: number) {
  return rect(-r, -r, r, r, z);
}

// A ring of convex faces cuts away rear linework without painting paper.
// Each station owns its horizontal edges exactly once.
function sides(g: Sheet, a: Vec3[], b: Vec3[], strength = ink) {
  g.strip(a, b, true);
  for (let j = 0; j < 4; ++j) g.edge(a[j], b[j], strength);
}

function pedestal(g: Sheet, sx: number, sy: number) {
  const centre = (span - pier) / 2;
  const pad = (r: number, h: number) =>
    rect(
      sx * (centre - r),
      sy * (centre - r),
      sx * (centre + r),
      sy * (centre + r),
      h,
    );
  const a = pad(pier / 2, 0),
    b = pad(pier / 2, 2),
    c = pad(11, 5);
  g.loop(a);
  sides(g, a, b);
  g.loop(b, fine);
  sides(g, b, c);
  g.loop(c);
  g.face(c);
}

function truss(g: Sheet, rings: Vec3[][], shaft = false) {
  for (let i = 1; i < rings.length; ++i) {
    const a = rings[i - 1],
      b = rings[i];
    sides(g, a, b);
    if (i < rings.length - 1) g.loop(b, fine);
    for (let j = 0; j < 4; ++j) {
      const k = (j + 1) % 4;
      g.edge(a[j], b[k], fine);
      g.edge(a[k], b[j], fine);
      // The paired stringers remain attached as the bays narrow.
      if (!shaft || i < 5) {
        for (const t of [0.16, 0.84])
          g.edge(along(a[j], a[k], t), along(b[j], b[k], t), fine);
      }
    }
  }
}

function legs(g: Sheet) {
  for (const sx of [-1, 1])
    for (const sy of [-1, 1]) {
      pedestal(g, sx, sy);
      for (const stations of [lower, upper, spire]) {
        truss(
          g,
          stations.map(([z, o, i]) => rect(sx * i, sy * i, sx * o, sy * o, z)),
        );
      }
    }
  truss(
    g,
    stem.map(([z, r]) => square(r, z)),
    true,
  );
}

// Fold the arch back with its facade. The crown and springing point
// determine the circle in elevation. Its second rib follows the same centre.
function arches(g: Sheet) {
  const [start, , half] = lower[1],
    crown = 39;
  const rise = crown - start;
  const radius = (half * half + rise * rise) / (2 * rise);
  const end = Math.asin(half / radius);
  for (let side = 0; side < 4; side++) {
    function point(u: number, h: number): Vec3 {
      const d = mix(52, 36, (h - start) / (51 - start));
      return [
        [u, d, h],
        [-d, u, h],
        [-u, -d, h],
        [d, -u, h],
      ][side] as Vec3;
    }
    const rib = (r: number, a: number) =>
      point(r * Math.sin(a), crown - radius + r * Math.cos(a));
    const curve = (r: number) => series(48, (t) => rib(r, end * (2 * t - 1)));
    const inner = curve(radius),
      outer = curve(radius + 3.1);
    g.strip(inner, outer);
    g.line(inner);
    g.line(outer, fine);
    for (let j = 0; j <= 16; j++) {
      const a = end * (j / 8 - 1);
      const q = rib(radius + 3.1, a);
      g.edge(rib(radius, a), q, fine);
    }
    // A fan of open spandrels between the arch and the first platform.
    for (let j = -5; j <= 5; j++) {
      const x = j * 4.6;
      const a = Math.asin(x / (radius + 3.1));
      const q = rib(radius + 3.1, a);
      g.edge(q, point(x, 51), fine);
      if (j !== 0) g.edge(q, point(x - Math.sign(x) * 4.6, 51), guide);
    }
  }
}

function deck(
  g: Sheet,
  z: number,
  radius: number,
  depth: number,
  bays: number,
) {
  const lower = square(radius - 1.6, z - depth),
    lip = square(radius, z - 1.7);
  const top = square(radius, z),
    rail = square(radius - 1, z + 2);
  g.loop(lower);
  sides(g, lower, lip);
  g.loop(lip, fine);
  sides(g, lip, top);
  g.loop(top);
  const opening = square(radius * 0.44, z);
  g.strip(top, opening, true);
  g.loop(opening, fine);
  const well = square(radius * 0.44, z - depth);
  g.strip(opening, well, true);
  g.strip(well, lower, true);
  g.loop(well, fine);
  g.loop(rail, fine);
  for (let i = 0; i < 4; i++) {
    const j = (i + 1) % 4;
    for (let n = 0; n < bays; n++) {
      const u = n / bays,
        v = (n + 1) / bays;
      g.line(
        [
          along(lip[i], lip[j], u),
          along(lower[i], lower[j], (u + v) / 2),
          along(lip[i], lip[j], v),
        ],
        fine,
      );
      g.edge(along(rail[i], rail[j], u), along(top[i], top[j], u), fine);
    }
  }
}

// Four pavilions frame the opening. Their inset roofs are readable as
// the camera climbs above the first platform.
function pavilions(g: Sheet) {
  for (let i = 0; i < 4; i++) {
    const turn = (r: number, z: number) => {
      const points = square(r, z);
      return [points[i], points[(i + 1) % 4]];
    };
    const ends = (z: number, r: number, s: number) => {
      const [a, b] = turn(r, z);
      return [along(a, b, s), along(a, b, 1 - s)];
    };
    const section = (z: number, a: number, b: number) => {
      const [u, v] = ends(z, a, 0.28);
      const [w, x] = ends(z, b, 0.28);
      return [u, v, x, w];
    };
    const floor = section(first, 34, 21),
      eave = section(first + 4.5, 34, 21),
      roof = section(first + 6.5, 32, 23);
    sides(g, floor, eave, fine);
    sides(g, eave, roof, fine);
    g.loop(eave, fine);
    g.loop(roof, fine);
    g.face(roof);
    for (let j = 1; j < 6; j++) {
      g.edge(
        along(floor[0], floor[1], j / 6),
        along(eave[0], eave[1], j / 6),
        fine,
      );
      g.edge(
        along(roof[0], roof[1], j / 6),
        along(roof[3], roof[2], j / 6),
        guide,
      );
    }
  }
}

function crown(g: Sheet) {
  const levels = [
    [272, 5.2],
    [summit, deckRadius.summit],
    [282, 9],
    [285, 7],
    [289, 5],
    [292, 3.2],
    [298, 3.2],
  ];
  const rings = levels.map(([z, r]) => square(r, z));
  for (const [i, ring] of rings.entries()) {
    if (i > 0) sides(g, rings[i - 1], ring, i > 4 ? fine : ink);
    g.loop(ring, i === 3 || i === 5 ? fine : ink);
  }
  g.face(rings[6]);
  for (let i = 0; i < 4; i++) {
    const j = (i + 1) % 4;
    for (const t of [0.2, 0.4, 0.6, 0.8])
      g.edge(
        along(rings[1][i], rings[1][j], t),
        along(rings[2][i], rings[2][j], t),
        fine,
      );
  }
  const mast = square(1.4, 301),
    needle = square(0.9, 312);
  sides(g, rings[6], mast);
  sides(g, mast, needle);
  g.loop(mast, fine);
  g.loop(needle);
  g.face(needle);
  g.edge([0, 0, 312], [0, 0, tip]);
}

export function model(view: View) {
  const g = sheet(view);
  legs(g);
  arches(g);
  deck(g, first, deckRadius.first, 6, 14);
  pavilions(g);
  deck(g, second, deckRadius.second, 5, 9);
  sides(g, square(17, second), square(16.8, second + 3), fine);
  deck(g, second + 6, 19, 3, 7);
  crown(g);
  return g.finish();
}
