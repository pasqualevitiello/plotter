import { fine, guide, ink, type Sheet, type Vec3 } from "../projection";
import { grip } from "./handle";
import { circle, lathe, octagon, prism, shell, skin } from "./surfaces";

export const hinge: Vec3 = [52, 0, 134.5];
export const height = 168;
export const spout: Vec3 = [-64, 0, 126.5];
export const chimneyHeight = 126;
export const collarBase = 62;

function mouth(r: number, z: number, tip = r): Vec3[] {
  const ring = octagon(r, z);
  for (const [v, k] of [
    [11, 0],
    [6, 0.68],
    [2, 1],
    [-2, 1],
    [-6, 0.68],
    [-11, 0],
  ])
    ring.push([-r - k * (tip - r), v, z]);
  return ring;
}

// The spout flares out from a flat face. Its rolled lip curves back
// toward the rim and the inner surface descends to the collector floor.
function vessel(g: Sheet, lift: number) {
  const base = mouth(37, 79 + lift);
  const lip = mouth(43.5, 132 + lift, 55.8);
  const floor = mouth(34, 84 + lift);
  const rings = [
    base,
    mouth(38.1, 81 + lift),
    mouth(39.2, 93 + lift),
    mouth(41.8, 116 + lift, 52.4),
    mouth(42.4, 121 + lift, 55.4),
    mouth(42.8, 124.4 + lift, 58.8),
    mouth(43, spout[2] + lift, -spout[0]),
    mouth(43.25, 129.2 + lift, 62.2),
    mouth(43.4, 131.2 + lift, 59.7),
    lip,
    mouth(41.4, 132 + lift, 53.8),
    mouth(37, 93 + lift),
    floor,
  ];
  g.face(base.slice(0, 8));
  g.face(floor.slice(0, 8));
  shell(
    g,
    rings,
    (row, i) => {
      if (row === 9) return 0;
      if (i < 8) return row < 9 ? fine : guide;
      if (row >= 2 && row < 9 && (i === 9 || i === 12)) return fine;
      return 0;
    },
    (row) =>
      row === 0 || row === 9
        ? ink
        : row === 1 || row === 10 || row === 12
          ? fine
          : 0,
  );
  g.line(rings[6].slice(9, 13), fine);
}

function chimney(g: Sheet, z: number) {
  const rings = lathe(g, [
    [10.5, 84 + z, fine],
    [10.5, 86 + z, ink],
    [7, 89 + z, fine],
    [4.4, 120 + z, ink],
    [4.4, 125 + z, ink],
    [3, chimneyHeight + z, fine],
  ]);
  g.face(rings[5]);
  for (const s of [-1, 1]) {
    const fit = ([x, y, h]: Vec3): Vec3 => [s * h, x, y + z + 122.5];
    const end = lathe(
      g,
      [
        [2.1, 3.8, 0],
        [2.1, 6.1, ink],
        [1.2, 6.1, fine],
      ],
      fit,
      16,
    );
    g.face(end[2]);
  }
}

function bracket(g: Sheet, lift: number) {
  const flange = (v: number): Vec3[] =>
    [
      [42.65, 122],
      [54, 126.3],
      [56.9, 129.2],
      [56.9, 134.5],
      [43.72, 134.5],
    ].map(([x, h]) => [x, v, h + lift]);
  prism(g, flange(-9), flange(9), fine);
  const fit = ([x, y, z]: Vec3): Vec3 => [hinge[0] + x, z, lift + hinge[2] + y];
  const pin = lathe(
    g,
    [
      [1.65, -9.6, ink],
      [1.65, 9.6, ink],
    ],
    fit,
    20,
  );
  for (const end of pin) g.face(end);
}

export function collector(g: Sheet, lift: number) {
  const collar = lathe(g, [
    [35, collarBase + lift, ink],
    [35.8, 63.2 + lift, fine],
    [35.8, 78 + lift, 0],
    [37, 79 + lift, fine],
  ]);
  // The recessed socket is visible when viewed from below.
  const inside = circle(33.3, collarBase + lift);
  const seat = circle(33.3, 78.6 + lift);
  g.strip(collar[0], inside, true);
  skin(g, inside, seat);
  g.loop(inside, fine);
  g.face(seat);
  vessel(g, lift);
  chimney(g, lift);
  grip(g, lift);
  bracket(g, lift);
}

export function lid(g: Sheet, lift: number, angle: number) {
  const cs = Math.cos(angle),
    sn = Math.sin(angle);
  const swing = ([x, y, z]: Vec3): Vec3 => {
    const u = x - hinge[0],
      v = z - hinge[2];
    return [hinge[0] + cs * u + sn * v, y, lift + hinge[2] - sn * u + cs * v];
  };
  const lower = octagon(43.5, 132).map(swing),
    lip = octagon(43.5, 134.5).map(swing),
    cap = octagon(7, 146).map(swing);
  g.face(lower);
  if (angle > 0) g.loop(lower);
  else g.edge(lower[7], lower[0]);
  shell(
    g,
    [lower, lip, cap],
    () => fine,
    (row) => (row === 0 ? 0 : row === 1 ? fine : ink),
  );
  g.face(cap);
  g.loop(octagon(39, 131.8).map(swing), fine);
  const boss = lathe(
    g,
    [
      [5.5, 131.3, fine],
      [5.5, 132, 0],
    ],
    swing,
  );
  g.face(boss[0]);
  const knob = [
    [6.4, 146],
    [6.8, 149],
    [8.2, 157],
    [10.2, 165.4],
    [10.1, 166.4],
    [6, 167.6],
    [0.04, height],
  ].map(([r, z]) => circle(r, z, 32).map(swing));
  shell(
    g,
    knob,
    () => 0,
    (row) => (row === 3 ? fine : 0),
  );

  g.face(knob[6]);
  const ear = (v: number): Vec3[] =>
    [
      [30, 140.5],
      [47, 130],
      [52, 128.8],
      [55.6, 130.3],
      [57, 134.5],
      [55.4, 140.5],
    ].map(([x, h]) => swing([x, v, h]));
  prism(g, ear(-9.4), ear(9.4), fine);
}
