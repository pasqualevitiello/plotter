import { lerp, type Pose, rad, tau } from "./score";
import { wings } from "./wings";

type Pair = [number, number];
type Point = [number, number, number];
type Projected = [x: number, y: number, depth: number, scale: number];
type Layer = {
  paths: number[][][];
  opacity?: number;
  dash?: number[];
  cut?: number;
  fill?: boolean;
};
// Sample the original Bézier ribs in their own plane before joint rotation.
// Emit a separate rail at every move, including the closed teardrop cutouts.
function sample(d: string) {
  const tokens = d.match(/[MLCQZ]|-?[0-9.]+/g) ?? [];
  let i = 0,
    mode = "";
  let current: Pair = [0, 0],
    rail: Pair[] = [];
  function pair(): Pair {
    return [Number(tokens[i++]), Number(tokens[i++])];
  }
  const rails: Pair[][] = [];
  while (i < tokens.length) {
    if (/[MLCQZ]/.test(tokens[i])) mode = tokens[i++];
    if (mode === "M") {
      current = pair();
      rail = [current];
      rails.push(rail);
      mode = "L";
      continue;
    }
    if (mode === "Z") {
      rail.push(rail[0]);
      current = rail[0];
      continue;
    }
    const b = pair();
    const c = mode === "L" ? b : pair();
    const end = mode === "C" ? pair() : c;
    const length = Math.hypot(current[0] - end[0], current[1] - end[1]);
    const steps = Math.max(
      mode === "L" ? 1 : 7,
      Math.ceil(length / (mode === "L" ? 12 : 6)),
    );
    for (let j = 1; j <= steps; j++) {
      const v = j / steps,
        u = 1 - v;
      const coordinate = (k: 0 | 1) => {
        const a = current[k];
        return mode === "C"
          ? u ** 3 * a +
              3 * u * u * v * b[k] +
              3 * u * v * v * c[k] +
              v ** 3 * end[k]
          : mode === "Q"
            ? u * u * a + 2 * u * v * b[k] + v * v * end[k]
            : lerp(a, end[k], v);
      };
      rail.push([coordinate(0), coordinate(1)]);
    }
    current = end;
  }
  return rails;
}

function ring([x, y, z]: Point, r: number, vertical = false): Point[] {
  return Array.from({ length: 25 }, (_, i) => {
    const a = (tau * i) / 24,
      d = r * Math.sin(a);
    return [
      x + r * Math.cos(a),
      y + (vertical ? 0 : d),
      z + (vertical ? d : 0),
    ];
  });
}

// Body coordinates: right, forward, dorsal. The pivot midway between
// the wing bearings is the camera target. Positive depth faces the viewer.
export function lens(p: Pose) {
  const cr = Math.cos(p.roll),
    sr = Math.sin(p.roll);
  const cp = Math.cos(p.pitch),
    sp = Math.sin(p.pitch);
  const heading = p.heading % tau;
  const ca = Math.cos(heading),
    sa = Math.sin(heading);
  const ce = Math.cos(p.camera),
    se = Math.sin(p.camera);
  return (x: number, y: number, z: number): Projected => {
    const lateral = x * cr + z * sr,
      up = z * cr - x * sr;
    const fore = y * cp - up * sp,
      high = y * sp + up * cp;
    const forward = fore * ca - lateral * sa;
    const depth = high * ce - forward * se;
    const k = p.scale / (1 - p.perspective * depth);
    return [
      p.x + k * (lateral * ca + fore * sa),
      p.y - k * (forward * ce + high * se),
      depth,
      k,
    ];
  };
}

export function projectWing<T>(
  p: Pose,
  project: (x: number, y: number, z: number) => T,
  side: number,
  hind: boolean,
) {
  const { angle, bend, twist, sweep } = p.wing(side, hind);
  const pivot = hind ? 240 : 208;
  const cs = Math.cos(sweep),
    sn = Math.sin(sweep);
  return ([x, y]: readonly number[]) => {
    const u = x - 19,
      v = pivot - y;
    const d = u * cs - v * sn,
      f = u * sn + v * cs;
    // Integrate a linearly changing tangent from the hinge outwards.
    // The tip curves behind the root without stretching the span.
    const half = (0.5 * bend * d) / (hind ? 149 : 207);
    const span = Math.abs(half) < 0.00001 ? d : (d * Math.sin(half)) / half;
    const a = angle + half + (twist * v) / 160;
    return project(
      side * (19 + span * Math.cos(a)),
      224 - pivot + f,
      span * Math.sin(a),
    );
  };
}

function paperProjection(p: Pose) {
  // The drawing stays on the horizontal plane as the thorax pitches up.
  const launch = p.t < 9;
  const ground = lens({
    ...p,
    roll: 0,
    pitch: 0,
    x: lerp(p.x, launch ? 211 : 301, p.fly),
    y: lerp(p.y, launch ? 244 : 228, p.fly),
    heading: lerp(p.heading, rad * (launch ? 50 : 738), p.fly),
    scale: lerp(p.scale, launch ? 0.66 : 0.76, p.fly),
  });
  return (x: number, y: number) => ground(x, y, -94 * p.fly);
}

const panels = wings.map(({ primary, secondary, eyes }) => ({
  primary: sample(primary),
  secondary: [
    ...sample(secondary),
    ...eyes.map(([x, y, r]) => ring([x, y, 0], r)),
  ],
  spots: eyes.map(([x, y, , r]) => ring([x, y, 0], r)),
}));

export function geometry(p: Pose) {
  const project = lens(p);
  const layers: Layer[] = [];
  const far = project(-120, 0, 0)[2] > project(120, 0, 0)[2] ? 1 : -1;
  const lean = Math.abs(project(150, 0, 0)[2]) / 150;
  if (p.imprint > 0) {
    const ground = paperProjection(p);
    const rails = [];
    for (const side of [-1, 1]) {
      for (const w of panels)
        rails.push(w.primary[0].map(([x, y]) => ground(x * side, 224 - y)));
      for (const y of [16, -16])
        rails.push(ring([19 * side, y, 0], 7).map(([x, y]) => ground(x, y)));
    }
    layers.push({
      paths: rails,
      opacity: 0.22 * p.imprint,
      dash: [3, 5],
    });
  }
  function pair(side: number) {
    const shade = side === far ? 1 - 0.56 * Math.min(1, lean * 1.35) : 1;
    const ordered = panels
      .map((w, i) => {
        const map = projectWing(p, project, side, i === 1);
        return { w, map, z: map(i ? [100, 302] : [131, 141])[2] };
      })
      .sort((a, b) => a.z - b.z);
    for (const { w, map } of ordered) {
      const paths = w.primary.map((r) => r.map(map));
      if (p.raised > 0)
        layers.push({ paths: [paths[0]], cut: 0.77 * p.raised });
      layers.push({ paths, opacity: shade });
      layers.push({
        paths: w.secondary.map((r) => r.map(map)),
        opacity: shade * 0.32,
      });
      layers.push({
        paths: w.spots.map((r) => r.map(map)),
        fill: true,
        opacity: shade,
      });
    }
  }
  pair(far);
  addBody(layers, p, project);
  pair(-far);
  return layers;
}

// The thorax rounds out as the plan tilts. The abdomen follows the
// thorax on a separate joint, with section rings along its tapered axis.
function addBody(layers: Layer[], p: Pose, project: ReturnType<typeof lens>) {
  const sh = p.raised;
  const line = (points: number[][], opacity = 1, cut = 0) =>
    layers.push({ paths: [points], opacity, cut });
  const emit = (points: Point[], opacity = 1) =>
    line(
      points.map((v) => project(...v)),
      opacity,
    );
  const axis = (side: number, y: number): Point => {
    const arm = Math.max(0, y - 253);
    const r =
      y <= 253 ? 6 : y <= 310 ? 6 - (3 * arm) / 57 : (3 * (323 - y)) / 13;
    return [
      side * r,
      224 - y + arm * (1 - Math.cos(p.tail)),
      -arm * Math.sin(p.tail),
    ];
  };
  const sphere = (
    x: number,
    y: number,
    z: number,
    r: number,
    fill = false,
    opacity = 1,
  ) => {
    const [u, v, , k] = project(x, y, z);
    layers.push({ paths: [ring([u, v, 0], r * k)], opacity, fill });
  };
  // Paired tactile antennae, with a delayed response at the distal end.
  for (const side of [-1, 1]) {
    const antenna: Point[] = [];
    const drift =
      p.live *
      (9 * Math.sin(p.t * 4.4 + side * 0.82) +
        5 * p.rate * Math.sin(p.cycle - 0.65));
    for (let i = 0; i <= 26; i++) {
      const t = i / 26,
        u = 1 - t;
      const x =
        5 * u ** 3 + 3 * 19 * u * u * t + 3 * 24 * u * t * t + 69 * t ** 3;
      const y =
        163 * u ** 3 + 3 * 141 * u * u * t + 3 * 113 * u * t * t + 92 * t ** 3;
      antenna.push([
        side * (x + t * t * drift),
        224 - y - t * t * drift * 0.51,
        t * p.live * (12 + t * (13 + 5 * Math.sin(3.75 * p.t + side * 0.4))),
      ]);
    }
    emit(antenna);
    sphere(...antenna[antenna.length - 1], 3.2, true);
    const arm: Point[] = Array.from({ length: 11 }, (_, i) => {
      const t = i / 10,
        u = 1 - t;
      return [
        side * (5 * u * u + 24 * u * t + 17 * t * t),
        51 * u * u + 96 * u * t + 38 * t * t,
        -19 * t * p.live,
      ];
    });
    emit(arm);
    // Three pairs of legs unfold from the thorax, then tuck for flight.
    if (sh > 0.001) {
      for (const joint of [-1, 0, 1]) {
        const h = joint * 18,
          k = 12 - 5 * p.fly + 2 * joint;
        const reach = 12 * joint + 6 - p.fly * 12;
        emit(
          [
            [4 * side, h, -3 * sh],
            [side * (k + 4), h + 7 * joint, -9 * sh],
            [side * k, h + reach, -(26 - 6 * p.fly) * sh],
            [side * (k + 3), h + reach - 11, -(27 - 4 * p.fly) * sh],
          ],
          0.74 * sh,
        );
      }
    }
  }
  for (const side of [-1, 1]) {
    for (const f of [-16, 16])
      emit([
        [side * 6, f, 0],
        [side * 12, f, 0],
      ]);
    emit([
      [side * 19, 9, 0],
      [side * 19, -9, 0],
    ]);
  }
  const outline: Point[] = [
    [6, 33, 0],
    [4, 35, 0],
    [0, 36.5, 0],
    [-4, 35, 0],
    [-6, 33, 0],
    axis(-1, 253),
    axis(-1, 310),
    axis(0, 323),
    axis(1, 310),
    axis(1, 253),
    [6, 33, 0],
  ];
  const hull = outline.map((v) => project(...v));
  line(hull, 1, 0.95);
  line(hull);
  for (let i = 0; i < 7; i++) {
    const y = 258 + i * 7.7;
    const [r, f, z] = axis(1, y);
    const hoop = ring([0, f, z], r, true).map(
      ([x, v, w]): Point => [
        x,
        v - (w - z) * sh * Math.sin(p.tail),
        z + (w - z) * sh * Math.cos(p.tail),
      ],
    );
    emit(hoop, 0.32);
  }
  for (const y of [199, 248])
    emit(
      ring([0, 224 - y, 0], 6, true).map(([x, v, z]) => [x, v, z * sh]),
      0.32,
    );
  if (sh > 0.001) {
    for (const sign of [-1, 1]) {
      emit(
        [
          [0, 36.5, 0],
          [0, 28, sign * 6 * sh],
          [0, -29, sign * 6 * sh],
          [0, axis(0, 310)[1], axis(0, 310)[2] + sign * 3 * sh],
          axis(0, 323),
        ],
        0.6 * sh,
      );
    }
  }
  emit([
    [0, 47.8, 0],
    [0, 36.5, 0],
  ]);
  sphere(0, 55, 0, 7.2);
  sphere(0, 0.5, 6 * sh, 4.3);
  sphere(0, 0.5, 6 * sh, 1.7, true);
  for (const side of [-1, 1]) {
    for (const y of [-16, 16]) {
      const x = 19 * side,
        z = 3 * sh;
      if (sh > 0.001) emit(ring([x, y, -z], 7), 0.45 * sh);
      const bearing = ring([x, y, z], 7).map((v) => project(...v));
      line(bearing, 1, 1);
      line(bearing);
      emit(ring([x, y, z], 4.4), 0.32);
      sphere(x, y, z, 1.8, true);
    }
  }
}

// The canvas is a transparent sheet. Faint cutbacks attenuate a far rail
// only where a nearer wing crosses it, with no background-colored fills.
export function paint(
  ctx: CanvasRenderingContext2D,
  layers: Layer[],
  ink: string,
  stroke: number,
) {
  const scale = ctx.canvas.width / 560;
  ctx.setTransform(scale, 0, 0, scale, 0, 0);
  ctx.clearRect(0, 0, 560, 440);
  ctx.fillStyle = ctx.strokeStyle = ink;
  ctx.lineWidth = stroke;
  ctx.lineJoin = "round";
  for (const { opacity = 1, paths, dash, cut, fill } of layers) {
    ctx.globalAlpha = cut || opacity;
    ctx.globalCompositeOperation = cut ? "destination-out" : "source-over";
    ctx.setLineDash(dash || []);
    ctx.beginPath();
    for (const path of paths) {
      ctx.moveTo(path[0][0], path[0][1]);
      for (let i = 1; i < path.length; i++) ctx.lineTo(path[i][0], path[i][1]);
    }
    if (cut || fill) ctx.fill();
    else ctx.stroke();
  }
  ctx.globalCompositeOperation = "source-over";
  ctx.globalAlpha = 1;
}
