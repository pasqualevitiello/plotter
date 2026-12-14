import { camera, fine, ink, type Sheet, turn, type Vec3 } from "../projection";

export type Transform = (v: Vec3) => Vec3;

export function circle(r: number, z: number, n = 48): Vec3[] {
  return Array.from({ length: n }, (_, i) => [
    r * Math.cos((turn * i) / n),
    r * Math.sin((turn * i) / n),
    z,
  ]);
}

// r measures from the axis to a flat. The spout grows out of the west face.
export function octagon(r: number, z: number): Vec3[] {
  const b = r * Math.tan(Math.PI / 8);
  return [
    [-r, -b, z],
    [-b, -r, z],
    [b, -r, z],
    [r, -b, z],
    [r, b, z],
    [b, r, z],
    [-b, r, z],
    [-r, b, z],
  ];
}

// Join matching rings. Keep the outside contour at full ink. Facet creases
// are quieter and smooth turned parts only show their tangent generators.
export function skin(g: Sheet, lo: Vec3[], hi: Vec3[], seam = 0) {
  const project = camera(g.view);
  const a = lo.map(project),
    b = hi.map(project);
  const facing = a.map(([x, y], i) => {
    const [u, v] = a[(i + 1) % a.length];
    return (u - x) * (b[i][1] - y) - (v - y) * (b[i][0] - x) > 1e-8;
  });
  g.strip(lo, hi, true);
  for (let i = 0; i < a.length; i++) {
    const prev = (i + a.length - 1) % a.length;
    g.edge(lo[i], hi[i], facing[i] !== facing[prev] ? ink : seam);
  }
}

// Revolved profiles can turn inward, leaving real openings at the top.
export function lathe(
  g: Sheet,
  profile: [radius: number, z: number, line: number][],
  transform: Transform = (p) => p,
  n = 48,
) {
  let last: Vec3[] | undefined;
  const rings = profile.map(([r, z, line]) => {
    const ring = circle(r, z, n).map(transform);
    if (last) skin(g, last, ring);
    g.loop(ring, line);
    last = ring;
    return ring;
  });
  return rings;
}

export function prism(g: Sheet, a: Vec3[], b: Vec3[], seam = fine) {
  skin(g, a, b, seam);
  g.loop(a);
  g.loop(b);
  g.face(a);
  g.face(b);
}

// A warped quad can turn edge-on along its diagonal. Test both triangles
// and draw the shared edge only where the projected winding reverses.
// The same rule works across stations, e.g. around the hook of the grip.
export function shell(
  g: Sheet,
  rings: Vec3[][],
  rail: (row: number, i: number) => number,
  hoop: (row: number) => number,
) {
  const n = rings[0].length;
  const project = camera(g.view);
  const facing = ([x, y]: Vec3, b: Vec3, c: Vec3) =>
    (b[0] - x) * (c[1] - y) - (b[1] - y) * (c[0] - x) > 1e-8;
  const projected = rings.map((ring) => ring.map(project));
  let previous: boolean[] = [];
  for (let row = 0; row < rings.length - 1; row++) {
    const a = rings[row],
      b = rings[row + 1],
      pa = projected[row],
      pb = projected[row + 1];
    const left = pa.map((p, i) => facing(p, pa[(i + 1) % n], pb[(i + 1) % n]));
    const right = pa.map((p, i) => facing(p, pb[(i + 1) % n], pb[i]));
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n;
      g.face([a[i], a[j], b[j]]);
      g.face([a[i], b[j], b[i]]);
      if (left[i] !== right[i]) g.edge(a[i], b[j]);
      g.edge(
        a[i],
        b[i],
        left[(i + n - 1) % n] !== right[i] ? ink : rail(row, i),
      );
      g.edge(a[i], a[j], row > 0 && left[i] !== previous[i] ? ink : hoop(row));
    }
    previous = right;
  }
  g.loop(rings[rings.length - 1], hoop(rings.length - 1));
}
