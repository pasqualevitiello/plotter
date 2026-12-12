import { lens, projectWing } from "./model";
import {
  duration,
  frequency,
  handoff,
  lerp,
  type Pose,
  rad,
  score,
  smooth,
} from "./score";
import { tip, wings } from "./wings";

const point = (x: number, y: number, z: number) => [x, y, z];

export function span(p: Pose) {
  const a = projectWing(p, point, 1, false)(tip);
  const b = projectWing(p, point, -1, false)(tip);
  return Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
}

const degrees = (n: number) => `${Math.round(n)}°`.replace("-", "−");
type Metric = "fore" | "hind" | "pitch" | "bank" | "beat" | "tail";
type Signal = {
  name: string;
  read: (p: Pose) => number;
  range: [number, number];
  format?: (n: number) => string;
};
const signals: Record<Metric, Signal> = {
  fore: {
    name: "Forewing",
    read: (p) => p.wing(1, false).angle / rad,
    range: [-32, 80],
  },
  hind: {
    name: "Hindwing",
    read: (p) => p.wing(-1, true).angle / rad,
    range: [-32, 80],
  },
  pitch: { name: "Body pitch", read: (p) => p.pitch / rad, range: [-14, 24] },
  bank: { name: "Bank", read: (p) => p.roll / rad, range: [-18, 34] },
  beat: {
    name: "Wingbeat",
    read: (p) => frequency(p.t),
    range: [1, 2.25],
    format: (n) => `${n.toFixed(2)} Hz`,
  },
  tail: { name: "Tail flex", read: (p) => p.tail / rad, range: [-3, 18] },
};

// Sample each two-second history against model time so a hidden tab or
// a slow frame never adds a jump to the trace.
const hz = 32;
const historyByMetric: Partial<Record<Metric, number[]>> = {};
function plot(id: Metric, p: Pose, width: number) {
  const {
    read,
    range: [min, max],
    format = degrees,
    name,
  } = signals[id];
  historyByMetric[id] ??= Array.from({ length: duration * hz + 1 }, (_, i) =>
    read(score(i / hz)),
  );
  const history = historyByMetric[id];
  const value = read(p);
  const y = (n: number) => 9 + (16 * (max - n)) / (max - min);
  const start = (p.t - 2) * hz;
  const first = Math.floor(start);
  let trace = `M0 ${y(lerp(history[first], history[first + 1], start - first))}`;
  for (let i = Math.floor(start) + 1; i < Math.ceil(p.t * hz); i++) {
    trace +=
      "L" +
      (((i - start) * width) / (hz * 2)).toFixed(2) +
      " " +
      y(history[i]).toFixed(2);
  }
  const end = y(value);
  trace += `L${width} ${end}`;
  return { value: format(value), name, trace, end, zero: y(0) };
}

export function framing(width: number) {
  const zoom = Math.max(1, Math.min(1.7, 504 / width));
  return { zoom, margin: Math.max(0, (zoom - 1) * 100) };
}

type Layout = ReturnType<typeof framing>;
type Reading = {
  id: Metric;
  opacity: number;
  x: number;
  y: number;
  width: number;
  anchor: number[];
  bend: number[];
  target: number[];
} & ReturnType<typeof plot>;

// The opening and return use the original dimension witnesses. In profile
// the wing angles read together. Switch to bank and tempo on the wide turn.
export function callouts(p: Pose, layout: Layout): Reading[] {
  const { t } = p;
  if (t < 2.1 || t > 16.48) return [];
  const project = lens(p);
  const anchors = {
    fore: projectWing(p, project, 1, false)(wings[0].eyes[0]),
    hind: projectWing(p, project, -1, true)(wings[1].eyes[2]),
    pitch: project(0, 55, 0),
    tail: project(0, -29 - 70 * Math.cos(p.tail), -70 * Math.sin(p.tail)),
    bank: project(0, 0.5, 6 * p.raised),
    beat: project(19, 16, 3 * p.raised),
  };
  const rows: Reading[] = [];
  const { zoom, margin } = layout;
  function add(
    id: Metric,
    side: number,
    lower: boolean,
    start: number,
    end: number,
    inset: number,
    y: number,
  ) {
    const opacity =
      smooth(t, start, start + 0.35) * (1 - smooth(t, end - 0.32, end));
    if (opacity === 0) return;
    const [ax, ay, , k] = anchors[id];
    const width = id === "beat" || id === "bank" ? 106 : 88;
    const w = width * zoom;
    const left = side === -1;
    const x = left ? inset : 560 - inset - w;
    const base = lower ? 440 - y + margin - 20 * (zoom - 1) : y - margin;
    const target = [left ? x + w + 7 : x - 7, base - 4 * zoom];
    // Keep the sloping segment clear of its own trace when a wing folds
    // back under the text. Leave the horizontal end of the leader still.
    const dx = side * (ax - target[0]);
    const dy = ay - target[1];
    const h = zoom * (dy > 0 ? 33 : 10);
    const reach = dx > 0 ? (dx * h) / Math.max(1, Math.abs(dy) - h) : 0;
    const leg = Math.max(
      20,
      Math.min(65, Math.max(reach, Math.abs(dx) * 0.29)),
    );
    const bend = [target[0] - side * leg, target[1]];
    const r = id === "pitch" ? 7.2 * k : 0;
    const distance = Math.hypot(ax - bend[0], ay - bend[1]);
    const anchor = [
      ax + ((bend[0] - ax) * r) / distance,
      ay + ((bend[1] - ay) * r) / distance,
    ];
    rows.push({
      id,
      opacity,
      x,
      y: base,
      width,
      anchor,
      bend,
      target,
      ...plot(id, p, width),
    });
  }
  if (t < 5.15) {
    add("fore", 1, false, 2.27, 5.15, 24, 32);
    add("hind", -1, false, 2.48, 5.05, 29, 86);
    add("pitch", 1, true, 3.04, 5.0, 56, 70);
  } else if (t < 8.38) {
    add("fore", -1, false, 5.34, 8.38, 22, 32);
    add("hind", 1, false, 5.19, 8.28, 24, 64);
    add("pitch", -1, true, 5.45, 8.21, 64, 59);
  } else if (t < 11.15) {
    add("bank", -1, true, 8.38, 11.15, 39, 95);
    add("beat", 1, true, 8.54, 10.91, 39, 95);
  } else {
    add("fore", -1, false, 11.15, 14.38, 22, 34);
    add("hind", 1, false, 11.34, 12.96, 24, 72);
    add("hind", -1, true, 13.08, 16.48, 29, 60);
    add("tail", 1, true, 11.52, 16.29, 58, 58);
  }
  return rows;
}

// Show the distance between both tips in model space as the butterfly
// opens. Each witness follows its own tip all the way back to the plan.

export function dimension(p: Pose, { zoom, margin }: Layout, compact: boolean) {
  const opacity =
    smooth(p.t, 14.38, 14.8) *
    (compact ? 1 - smooth(p.t, 16.98, 17.36) : Number(p.t < handoff));
  if (!opacity) return null;
  const settle = compact ? 0 : smooth(p.t, 16.52, handoff);
  const caption = compact ? 1 : 1 - smooth(p.t, 16.48, 16.72);
  const project = lens(p);
  const ends = [-1, 1]
    .map((side) => projectWing(p, project, side, false)(tip))
    .sort((a, b) => a[0] - b[0]);
  const y = 32 - margin * 0.6;
  const path = ends
    .map(([x, v], i) => {
      const sign = i ? 1 : -1;
      const start = 280 + sign * lerp(44 * zoom + 7, 17, settle);
      const knee = lerp(
        start + sign * Math.max(19, Math.abs(x - start) * 0.46),
        x,
        settle,
      );
      return `M${start} ${y}H${knee}L${x} ${lerp(v, y, settle)}`;
    })
    .join("");
  return {
    path,
    y,
    opacity,
    caption,
    valueX: 24 * (1 - settle),
    value: Math.round(span(p)),
  };
}
