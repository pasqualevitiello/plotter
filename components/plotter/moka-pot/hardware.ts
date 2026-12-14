import { fine, ink, type Sheet, type Vec3 } from "../projection";
import { circle, lathe, octagon, shell, skin } from "./surfaces";

// Illustrative three-cup proportions. All lengths are in millimetres.
export const baseRadius = 43;
export const heelHeight = 2.6;
export const neck = 72;
export const basketDepth = 66;
export const plateRadius = 28.6;
export const sealRadius = 31.4;
export const basketRadius = 29.6;
export const valve: Vec3 = [-26.35, 26.35, 46];

function vent(g: Sheet) {
  const q = Math.SQRT1_2;
  const fit = ([x, y, z]: Vec3): Vec3 => [
    valve[0] + q * (x - z),
    valve[1] + q * (x + z),
    valve[2] + y,
  ];
  const hex = [-2.5, 2.4].map((z) => circle(5.9, z, 6).map(fit));
  skin(g, hex[0], hex[1], fine);
  g.loop(hex[1]);
  g.face(hex[1]);
  const pin = lathe(
    g,
    [
      [3.8, 2.4, fine],
      [3.8, 5.1, ink],
      [2.7, 6, ink],
      [1.2, 6, fine],
    ],
    fit,
    24,
  );
  g.face(pin[3]);
}

export function boiler(g: Sheet) {
  const floor = octagon(40, 0),
    heel = octagon(baseRadius, heelHeight);
  const shoulder = octagon(35.6, 53),
    seat = octagon(33, 55.4);
  g.face(floor);
  shell(
    g,
    [floor, heel, shoulder, seat],
    () => fine,
    (row) => (row === 0 || row === 3 ? ink : fine),
  );
  const bore = lathe(g, [
    [33, 55.4, 0],
    [31.8, 57, fine],
    [31.8, 61.8, 0],
    [32.9, 62.6, fine],
    [32.9, 69.5, fine],
    [31.8, 70.5, 0],
    [31.8, neck, ink],
    [28.5, neck, fine],
    [28.5, 53, 0],
    [32, 50, 0],
    [38.8, 5, fine],
  ]);
  g.face(bore[10]);
  // One continuous screw thread, clipped by the neck on the far side.
  const thread: Vec3[] = [];
  for (let i = 0; i <= 96; i++) {
    const a = (2 * Math.PI * i) / 48;
    thread.push([
      32.92 * Math.cos(a),
      32.92 * Math.sin(a),
      62.8 + (6.6 * i) / 96,
    ]);
  }
  g.line(thread, fine);
  vent(g);
}

function perforations(
  g: Sheet,
  z: number,
  count: number,
  shift: Vec3 = [0, 0, 0],
) {
  if (Math.abs(Math.cos(g.view.tilt)) < 0.015) return;
  const hole = (x: number, y: number) => {
    g.loop(
      circle(0.94, z, 10).map(([u, v, h]) => [
        x + u + shift[0],
        y + v + shift[1],
        h,
      ]),
      fine,
    );
  };
  hole(0, 0);
  for (let ring = 1; ring <= count; ring++) {
    for (let i = 0; i < 6 * ring; i++) {
      const a = (Math.PI * (i + 0.5 * (ring % 2))) / (3 * ring);
      const r = (ring * 19.8) / count;
      hole(r * Math.cos(a), r * Math.sin(a));
    }
  }
}

export function funnel(g: Sheet, top: number) {
  const rings = lathe(g, [
    [3.6, top - basketDepth, fine],
    [4.9, top - basketDepth, ink],
    [4.9, top - 33, ink],
    [25.7, top - 23, ink],
    [27, top - 1, fine],
    [basketRadius, top - 1, ink],
    [basketRadius, top + 0.8, ink],
    [25.7, top + 0.8, fine],
    [24.5, top - 21, fine],
  ]);
  g.face(rings[8]);
  perforations(g, top - 21, 3);
}

export function gasket(g: Sheet, z: number, [x, y]: Vec3) {
  lathe(
    g,
    [
      [sealRadius, z, ink],
      [sealRadius, z + 3.1, ink],
      [25, z + 3.1, ink],
      [25, z, fine],
      [sealRadius, z, 0],
    ],
    ([u, v, h]) => [x + u, y + v, h],
  );
}

export function screen(g: Sheet, z: number, shift: Vec3) {
  const [x, y] = shift;
  const rings = lathe(
    g,
    [
      [plateRadius, z, ink],
      [plateRadius, z + 1.6, ink],
      [24.7, z + 1.6, fine],
      [22.8, z + 2.6, fine],
    ],
    ([u, v, h]) => [x + u, y + v, h],
  );
  g.face(rings[0]);
  g.face(rings[3]);
  // Both faces are visible when the camera drops beneath the assembly.
  if (Math.cos(g.view.tilt) > 0) perforations(g, z + 2.6, 4, shift);
  else perforations(g, z, 4, shift);
}
