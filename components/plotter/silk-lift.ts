import type { Point } from "../../skills/plotter/assets/foundation/index.mjs";
import {
  center,
  chordCount,
  fixedAngle,
  line,
  radius,
  round,
  tau,
} from "./one-circle-geometry";

export const silkPeriod = 18;
const lift = 2;
const settle = 17.1;
const degree = tau / 360;
const step = tau / chordCount;
const span = 36 * step;
const length = 2 * radius * Math.sin(span / 2);

function ramp(t: number, start: number, end: number) {
  const u = Math.max(0, Math.min(1, (t - start) / (end - start)));
  return u ** 3 * (10 + u * (-15 + 6 * u));
}

// Cubic Hermite keyframes in seconds. A nonzero slope carries the camera
// through the end-on view while the lift changes direction.
type Key = [time: number, value: number, slope?: number];
function curve(t: number, keys: Key[]) {
  if (t <= keys[0][0]) return keys[0][1];
  for (let i = 1; i < keys.length; i++) {
    const [x, a, v = 0] = keys[i - 1];
    const [y, b, w = 0] = keys[i];
    if (t > y) continue;
    const u = (t - x) / (y - x);
    return (
      a +
      (b - a) * u ** 2 * (3 - 2 * u) +
      (y - x) * u * (1 - u) * ((1 - u) * v - u * w)
    );
  }
  return keys[keys.length - 1][1];
}

export function silkPose(t: number) {
  // The flat star settles into equal chords spanning 36 pin intervals.
  const phase =
    0.174 * tau +
    0.63 * ramp(t, 0.22, lift) * (1 - ramp(t, settle, silkPeriod));
  const alignment = ramp(t, 0.45, lift) * (1 - ramp(t, settle, silkPeriod));
  const elevation =
    degree *
    curve(t, [
      [lift, 0],
      [4.6, 29, 6],
      [7.7, 66],
      [10.8, 24, -14],
      [12.35, 15.8],
      [14.5, 39],
      [settle, 0],
    ]);
  // Height and the chord across the rim are the legs of a triangle.
  // Each wire keeps its length as the hoops turn in opposite directions.
  const height = length * Math.sin(elevation);
  const twist = 2 * Math.asin(Math.sin(span / 2) * Math.cos(elevation));
  const spin = tau * ramp(t, lift, settle);
  return {
    height,
    twist,
    start: fixedAngle - spin + (span - twist) / 2,
    phase,
    alignment,
    guides: 1 - ramp(t, 0.96, 1.94) + ramp(t, settle, 17.95),
    pitch:
      degree *
      curve(t, [
        [lift, 0],
        [4.3, 53, 11],
        [7.8, 73],
        [10.8, 0, -37],
        [13.7, -67],
        [15.4, -51, 20],
        [settle, 0],
      ]),
    roll: curve(t, [
      [lift, 0],
      [4.6, -21],
      [8.6, 33],
      [11.3, -4, -15],
      [13.8, -28],
      [settle, 0],
    ]),
    scale: curve(t, [
      [lift, 1],
      [4.6, 0.93],
      [7.6, 0.805],
      [10.7, 1.01],
      [12.6, 1],
      [14.6, 0.87],
      [settle, 1],
    ]),
    perspective: (ramp(t, lift, 3.8) * (1 - ramp(t, 15.4, settle))) / 1190,
  };
}

export function silkFrame(pose: ReturnType<typeof silkPose>) {
  const { height, twist, phase, alignment, pitch, scale, perspective } = pose;
  const [x, y] = center;
  const sin = Math.sin(pitch);
  const cos = Math.cos(pitch);
  const half = height / 2;
  function project(angle: number, z: number): Point {
    const v = radius * Math.sin(angle);
    const k = scale / (1 - perspective * (z * cos + v * sin));
    return [x + k * radius * Math.cos(angle), y + k * (v * cos - z * sin)];
  }

  // The projected rim is an ellipse. Its vertical extremes lie on the
  // central meridian. Perspective shifts its widest points off the equator.
  function rim(z: number) {
    const top = project(-tau / 4, z)[1];
    const bottom = project(tau / 4, z)[1];
    const rx =
      (radius * scale) /
      Math.sqrt(
        (1 - perspective * z * cos) ** 2 - (perspective * radius * sin) ** 2,
      );
    return {
      cx: x,
      cy: round((top + bottom) / 2),
      rx: round(rx),
      ry: round(Math.abs(bottom - top) / 2),
    };
  }

  const opening = 1.94 + 0.74 * Math.sin(phase);
  const amplitude = 0.33 * Math.cos(phase);
  function end(angle: number) {
    if (height > 0) return project(angle + twist, half);
    const sweep = opening + amplitude * Math.cos(5 * angle - 2 * phase);
    return project(angle + sweep + (span - sweep) * alignment, half);
  }
  const pin = project(pose.start, -half);
  const tip = end(pose.start);
  let threads = line(pin, tip);
  for (let i = 1; i < chordCount; i++) {
    const angle = pose.start + i * step;
    threads += line(project(angle, -half), end(angle));
  }
  return {
    lower: rim(-half),
    upper: height > 0 ? rim(half) : null,
    threads,
    pin,
    tip,
  };
}
