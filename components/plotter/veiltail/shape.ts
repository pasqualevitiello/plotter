export type Point = [number, number];
export type Cubic = [Point, Point, Point, Point];
export type Fin = [Cubic, Cubic];

// The elevation is also the pattern for the moving surfaces.
// Coordinates refer to the 560 × 440 drawing, with positive y down.
export const nose: Point = [56, 220],
  pivot: Point = [316, 220],
  eye: Point = [109, 206],
  gill: Point = [98, 220];
export const radius = 169,
  halfAngle = Math.atan2(120, 119),
  gillR = 60,
  hub = 7;
export const upper: Cubic = [nose, [140, 115], [190, 150], [316, 205]];
export const lower: Cubic = [nose, [125, 301], [191, 303], [316, 235]];
export const mix = (a: number, b: number, k: number) => a + (b - a) * k;
export const blend = (a: Point, b: Point, k: number): Point => [
  mix(a[0], b[0], k),
  mix(a[1], b[1], k),
];
export const polar = ([x, y]: Point, r: number, t: number): Point => [
  x + r * Math.cos(t),
  y + r * Math.sin(t),
];
export function curve([a, b, c, d]: Cubic, u: number): Point {
  const h = 1 - u;
  const x = h * h * h,
    y = 3 * h * h * u,
    z = 3 * h * u * u,
    w = u * u * u;
  return [
    a[0] * x + b[0] * y + c[0] * z + d[0] * w,
    a[1] * x + b[1] * y + c[1] * z + d[1] * w,
  ];
}
function quadratic(a: Point, b: Point, c: Point): Cubic {
  return [a, blend(a, b, 2 / 3), blend(c, b, 2 / 3), c];
}
export function root(fn: (t: number) => number) {
  let a = 0,
    b = 1;
  for (let i = 0; i < 42; i++) {
    const m = (a + b) / 2;
    if (fn(m) > 0) b = m;
    else a = m;
  }
  return (a + b) / 2;
}
function intersection(side: Cubic) {
  const t = root((u) => {
    const [x, y] = curve(side, u);
    return Math.hypot(x - gill[0], y - gill[1]) - gillR;
  });
  const [x, y] = curve(side, t);
  return Math.atan2(y - gill[1], x - gill[0]);
}
export const cheek: [number, number] = [
  intersection(upper),
  intersection(lower),
];
export const mouth = quadratic(nose, [73, 217], [84, 225]);
export const fins: Fin[] = [
  [
    [curve(upper, 0.43), [190, 142], [201, 95], [275, 95]],
    quadratic([275, 95], [239, 127], curve(upper, 0.79)),
  ],
  [
    quadratic(curve(lower, 0.504), [221, 322], [268, 317]),
    quadratic([268, 317], [246, 289], curve(lower, 0.82)),
  ],
];
export const paddle: Fin = [
  quadratic([169, 231], [189, 227], [225, 254]),
  quadratic([225, 254], [180, 257], [169, 231]),
];
export const lobes = [-1, 1].map((s) => {
  const tip = polar(pivot, radius, s * halfAngle),
    at = (x: number, d: number): Point => [x, pivot[1] + d * s];
  const rim: Cubic = [at(316, 15), at(352, 24), at(355, 118), tip];
  const hem: Cubic = [tip, at(419, 52), at(505, 44), [381, 220]];
  const inner = quadratic(
    polar(pivot, hub, (s * Math.PI) / 6),
    at(366, 18),
    curve(hem, 0.615),
  );
  const ray: [Point, Point] = [blend(pivot, tip, hub / radius), tip];
  return { tip, rim, hem, inner, ray };
});
