import type { Point, Sheet, Vec3 } from "../projection";
import { arc, ease, fine, guide, pi, rect, series, turn } from "../projection";
import type { Pose } from "./score";

export const radius = 21.65,
  wall = 27.95,
  eye = 4.5;
const pitch = turn / 8;
const toe = 46.15;
export const shafts: Point[] = [0, 1, 2].flatMap((row) =>
  [0, 1, 2, 3, 4, 5, 6, 7]
    .filter((i) => row === 0 || [0, 2, 5, 7].includes(i))
    .map((i): Point => [(i - 3.5) * 4.42, toe - row * 5.64]),
);
export function local(angle: number) {
  const u = Math.cos(angle),
    v = Math.sin(angle);
  return (d: number, w: number, z = 0): Vec3 => [
    d * u - w * v,
    d * v + w * u,
    z,
  ];
}
export const circle = (
  x: number,
  y: number,
  r: number,
  z = 0,
  count = 20,
): Vec3[] => arc(r, z, 0, turn, count).map(([a, b]) => [a + x, b + y, z]);

export function mosaic(g: Sheet, z: number, amount: number, clear = false) {
  if (amount < 0.001) return;
  const step = 5.8;
  for (let i = -3; i <= 3; i++)
    for (let j = -3; j <= 3; j++) {
      const d = Math.hypot(i, j) * step;
      if (d > radius - 2.8) continue;
      const x = i * step,
        y = j * step;
      if (j === 0 && clear) continue;
      g.line(
        (i + j) % 2 === 0
          ? circle(x, y, 1.9, z, 22)
          : rect(x - 1.83, y - 1.83, x + 1.83, y + 1.83, z),
        guide * amount,
        true,
      );
    }
  for (let i = -3; i < 3; i++) {
    const x = (i + 0.5) * step,
      d = Math.sqrt(radius * radius - x * x);
    if (clear) {
      g.edge([x, -d, z], [x, -2.9, z], guide * amount);
      g.edge([x, 2.9, z], [x, d, z], guide * amount);
    } else g.edge([x, -d, z], [x, d, z], guide * amount);
    g.edge([-d, x, z], [d, x, z], guide * amount);
  }
  if (!clear) g.line(arc(radius, z), fine * amount);
}

// A section just above the entrance steps. The ring alternates straight
// and round exedrae, separated by the eight hollow piers of the drum.
export function plan(g: Sheet, { paper, columns, ground }: Pose) {
  if (paper <= 0) return;
  const s = paper;
  const t = Math.acos(17.2 / wall);
  const y = Math.sin(t) * wall;
  const z = ground;
  g.line(arc(wall, z, pi - t, turn + t, 192), s);
  g.line(arc(wall - 0.9, z, pi - t, turn + t, 192), fine * s);
  g.line(arc(radius - 1.55, z), guide * s);
  // The cuts of eight piers and their smaller relieving cavities.
  for (let i = 0; i < 8; i++) {
    const a = i * pitch,
      L = local(a),
      M = local(a + pitch * 0.5);
    const x = radius * Math.cos(0.237),
      b = radius * Math.sin(0.237);
    const opening = i === 2;
    g.line(arc(radius, z, a + 0.237, a + pitch - 0.237, 16), s);
    g.line(arc(radius + 0.8, z, a + 0.237, a + pitch - 0.237, 16), fine * s);
    if (opening) {
      for (const side of [-1, 1]) {
        g.line(
          [
            L(x, side * b, z),
            L(x + 0.8, side * b, z),
            L(23, side * 3.75, z),
            L(31.3, side * 3.75, z),
            L(31.3, side * 7.7, z),
          ],
          s,
        );
        g.line(
          [
            L(27, side * 3.75, z),
            L(27, side * 2.9, z),
            L(30.5, side * 2.9, z),
            L(30.5, side * 0.4, z),
          ],
          fine * s,
        );
      }
    } else if (i % 2 === 0) {
      g.line(
        series(28, (u) =>
          L(
            x + 4.55 * Math.cos((u - 0.5) * pi),
            b * Math.sin((u - 0.5) * pi),
            z,
          ),
        ),
        s,
      );
      g.line(
        series(28, (u) =>
          L(
            x + 3.89 * Math.cos((u - 0.5) * pi),
            (b - 0.68) * Math.sin((u - 0.5) * pi),
            z,
          ),
        ),
        fine * s,
      );
    } else {
      g.line(
        [
          L(x, -b, z),
          L(24.65, -b - 0.47, z),
          L(24.65, b + 0.47, z),
          L(x, b, z),
        ],
        s,
      );
      g.line(
        [
          L(x + 0.52, -b + 0.65, z),
          L(23.95, -b + 0.35, z),
          L(23.95, b - 0.35, z),
          L(x + 0.52, b - 0.65, z),
        ],
        fine * s,
      );
    }
    for (const w of [-b, b, ...(opening || i === 6 ? [] : [-b / 3, b / 3])]) {
      const [cx, cy] = L(x, w);
      g.line(circle(cx, cy, 0.61, z, 12), s);
    }
    const [mx, my] = M(25, 0);
    g.line(circle(mx, my, 1.52, z), s);
    g.line(circle(mx, my, 1.1, z), fine * s);
    g.line(
      [
        M(radius, -1.62, z),
        M(20.1, -1.62, z),
        M(20.1, 1.62, z),
        M(radius, 1.62, z),
      ],
      fine * s,
    );
    for (const w of [-1.4, 1.4]) {
      const [cx, cy] = M(20.47, w);
      g.line(circle(cx, cy, 0.36, z, 10), s);
    }
  }
  for (const side of [-1, 1]) {
    const mirror = (x: number) => side * x;
    g.line(
      [
        [mirror(17.2), y, z],
        [mirror(17.2), 31.3, z],
        [mirror(14.97), 31.3, z],
        [mirror(14.97), 30, z],
      ],
      s,
    );
    g.line(
      series(24, (u) => [
        mirror(11.45 + 3.58 * Math.cos(u * pi)),
        31.3 - 2.61 * Math.sin(u * pi),
        z,
      ]),
      s,
    );
    g.line(
      [
        [mirror(16.43), y + 0.95, z],
        [mirror(16.43), 30.65, z],
        [mirror(15.7), 30.65, z],
      ],
      fine * s,
    );
    g.line(
      [
        [mirror(17.2), 31.3, z],
        [mirror(17.2), 47.98, z],
        [0, 47.98, z],
      ],
      s,
    );
    g.edge([mirror(6.6), 31.3, z], [mirror(6.6), 47.98, z], guide * s);
  }
  shafts.forEach(([x, y], i) => {
    const alpha = s * (1 - ease(columns[i], 0, 0.1));
    g.loop(rect(x - 1.1, y - 1.1, x + 1.1, y + 1.1, z), fine * alpha);
    g.line(circle(x, y, 0.76, z), alpha);
  });
  for (const delta of [0.52, 1.04, 1.56, 2.08])
    g.line(
      [
        [-17.2 - delta, 47.98, z],
        [-17.2 - delta, 47.98 + delta, z],
        [17.2 + delta, 47.98 + delta, z],
        [17.2 + delta, 47.98, z],
      ],
      fine * s,
    );
}
