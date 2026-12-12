import type { Point } from "../../skills/plotter/assets/foundation/index.mjs";

export const center: Point = [280, 220];
export const radius = 168;
export const tau = 2 * Math.PI;
export const chordCount = 90;
export const fixedAngle = (-3 * tau) / 8;
const trackCount = 15;
export const trackStep = Math.PI / trackCount;
export const trackAngles = Array.from(
  { length: trackCount },
  (_, i) => i * trackStep,
);
const turns = 11;
const petals = 28;
export const roller = (radius * turns) / petals;
export const orbit = radius - roller;
const offset = 52;

export const round = (n: number) => Number(n.toFixed(4));
export const pair = (p: Point) => p.map(round).join(" ");
export const line = (a: Point, b: Point) => `M${pair(a)}L${pair(b)}`;

export function polar(angle: number, r = radius, [x, y] = center): Point {
  return [x + r * Math.cos(angle), y + r * Math.sin(angle)];
}

// The opening changes for all chords together. A fivefold travelling wave
// vanishes at both extremes, leaving a circle bounded by straight lines.
const pins = Array.from({ length: chordCount }, (_, i) => {
  const angle = fixedAngle + (tau * i) / chordCount;
  return { angle, start: `M${pair(polar(angle))}L` };
});

export function iris(phase: number, count: number) {
  const opening = 1.94 + 0.74 * Math.sin(phase);
  const amplitude = 0.33 * Math.cos(phase);
  const end = (a: number) =>
    polar(a + opening + amplitude * Math.cos(5 * a - 2 * phase));
  let threads = "";
  for (let i = 0; i < count; i++) {
    threads += pins[i].start + pair(end(pins[i].angle));
  }
  return { threads, tip: end(fixedAngle) };
}

// Project one rim point onto each diameter. All projections lie on a circle
// whose diameter connects that point to the fixed center.
export function slider(angle: number, phase: number) {
  return polar(angle, radius * Math.cos(phase - angle));
}

// A radius-66 wheel rolls inside the rim. Its hub makes 11 revolutions
// while the pen arm makes 17 opposing turns, closing the 28-petal trace.
export function penPose(t: number) {
  const a = turns * tau * t - tau / 4;
  const b = (turns - petals) * tau * t - tau / 4;
  const hub = polar(a, orbit);
  const tip = polar(b, offset, hub);
  const tangent = polar(
    b + tau / 4,
    offset * (turns - petals) * tau,
    polar(a + tau / 4, orbit * turns * tau, [0, 0]),
  );
  return { hub, tip, tangent, contact: polar(a) };
}

// Cache full cubic spans. Only the span at the pen needs splitting each
// frame. Using the exact derivative keeps the tangent continuous there.
function segment(a: number, b: number) {
  const p = penPose(a);
  const q = penPose(b);
  const h = (b - a) / 3;
  const from: Point = [
    p.tip[0] + h * p.tangent[0],
    p.tip[1] + h * p.tangent[1],
  ];
  const to: Point = [q.tip[0] - h * q.tangent[0], q.tip[1] - h * q.tangent[1]];
  return `C${pair(from)} ${pair(to)} ${pair(q.tip)}`;
}

const spans = petals * 10;
const arcs = Array.from({ length: spans }, (_, i) =>
  segment(i / spans, (i + 1) / spans),
);
const start = `M${pair(penPose(0).tip)}`;

export function rose(progress: number) {
  const lifting = progress >= 0.5;
  const t = progress * 2 - Number(lifting);
  const pose = penPose(t);
  const i = Math.floor(t * spans);
  const j = Math.ceil(t * spans);
  const before =
    t === 0
      ? ""
      : start +
        arcs.slice(0, i).join("") +
        (i < j ? segment(i / spans, t) : "");
  const after =
    t === 1
      ? ""
      : `M${pair(pose.tip)}` +
        (i < j ? segment(t, j / spans) : "") +
        arcs.slice(j).join("");
  return {
    ...pose,
    ink: lifting ? after : before,
    guide: lifting ? before : after,
  };
}
