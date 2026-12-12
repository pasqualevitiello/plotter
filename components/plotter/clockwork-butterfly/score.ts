export const duration = 18;
export const handoff = 17.03;
export const rad = Math.PI / 180;
export const tau = Math.PI * 2;
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export const clamp = (t: number) => Math.max(0, Math.min(1, t));
export function smooth(t: number, a: number, b: number) {
  const u = clamp((t - a) / (b - a));
  return u * u * u * (10 + u * (6 * u - 15));
}
function windowed(t: number, a: number, b: number, c: number, d: number) {
  return smooth(t, a, b) * (1 - smooth(t, c, d));
}

// Shape-preserving Hermite interpolation. Tangents vanish at reversals,
// while the camera carries through the intermediate positions.
function track(keys: number[][]) {
  const speeds = keys
    .slice(1)
    .map(([time, v], i) => (v - keys[i][1]) / (time - keys[i][0]));
  const tangent = keys.map((_, i) => {
    const a = speeds[i - 1],
      b = speeds[i];
    return a * b > 0 ? (2 * a * b) / (a + b) : 0;
  });
  return (t: number) => {
    if (t <= keys[0][0]) return keys[0][1];
    for (let i = 1; i < keys.length; i++) {
      const [a, x] = keys[i - 1],
        [b, y] = keys[i];
      if (t > b) continue;
      const f = (t - a) / (b - a);
      return (
        lerp(x, y, f * f * (3 - 2 * f)) +
        (b - a) * f * (1 - f) * ((1 - f) * tangent[i - 1] - f * tangent[i])
      );
    }
    return keys[keys.length - 1][1];
  };
}

// Camera follows the thorax. Each row gives time, screen position,
// scale at the thorax, azimuth, angle from above, bank and pitch.
// The wide passing arcs alternate with smaller, faster climbing turns.
const flight = [
  [1.5, 280, 224, 1, 0, 0, 0, 0],
  [2.26, 266, 244, 0.91, 12, 23, 0, 0],
  [2.95, 235, 300, 0.76, 46, 61, -9, 0],
  [3.36, 241, 262, 0.79, 53, 63, -10, 18],
  [3.98, 275, 250, 0.89, 69, 67, -7, 14],
  [4.85, 325, 230, 0.8, 105, 66, 2, 12],
  [5.53, 348, 198, 0.63, 149, 44, 17, 3],
  [6.32, 302, 217, 0.86, 192, 50, 12, -7],
  [7.03, 260, 249, 0.865, 228, 60, 8, 6],
  [7.8, 187, 237, 0.68, 264, 55, 19, 18],
  [8.52, 161, 184, 0.49, 303, 43, 22, 12],
  [9.18, 205, 142, 0.38, 358, 37, 29, 6],
  [9.94, 323, 137, 0.4, 441, 40, 28, -6],
  [10.64, 398, 181, 0.49, 497, 49, 12, -4],
  [11.4, 355, 248, 0.65, 557, 60, 10, 7],
  [12.4, 263, 245, 0.87, 600, 53, 19, 16],
  [13.26, 201, 200, 0.7, 640, 36, 26, 10],
  [14.06, 234, 191, 0.6, 685, 24, 9, 3],
  [14.9, 297, 222, 0.77, 740, 42, -14, 2],
  [15.62, 304, 237, 0.79, 737, 39, -6, 9],
  [16.4, 280, 241, 0.89, 720, 19, 0, 0],
  [17.02, 280, 224, 1, 720, 0, 0, 0],
];
const [x, y, size, azimuth, elevation, bank, pitch] = flight[0]
  .slice(1)
  .map((_, i) => track(flight.map((k) => [k[0], k[i + 1]])));

// A single preparatory flex, the first loaded downstroke, then clusters
// of beats. Each high point is placed in time rather than repeating a sine.
const peaks = [
  2.92, 3.54, 4.14, 4.87, 5.58, 6.21, 6.95, 7.53, 8.05, 8.53, 9.04, 9.56, 10.15,
  10.77, 11.46, 12.12, 12.9, 13.63, 14.18, 14.75, 15.28, 15.86, 16.44,
];
const beat = track([
  [2.26, -1],
  ...peaks.map((t, i) => [t, i]),
  [17.11, peaks.length],
]);
const power = track([
  [2.4, 0],
  [2.92, 1],
  [3.6, 0.96],
  [4.58, 0.81],
  [4.95, 0.99],
  [5.3, 0.82],
  [5.96, 0.21],
  [6.26, 0.17],
  [6.9, 0.92],
  [7.54, 1],
  [8.65, 0.88],
  [9.2, 0.72],
  [10.23, 0.86],
  [10.87, 0.26],
  [11.27, 0.37],
  [11.57, 0.96],
  [12.25, 0.84],
  [12.78, 0.26],
  [13.2, 0.12],
  [13.82, 0.74],
  [14.5, 0.87],
  [15.36, 0.71],
  [15.95, 0.6],
  [16.4, 0.51],
  [16.99, 0],
]);
const flex = track([
  [1.48, 0],
  [1.94, 25],
  [2.34, 6],
  [2.7, 0],
]);
function stroke(t: number) {
  const phase = tau * beat(t);
  // A quicker power stroke, with a rounder recovery.
  return (
    flex(t) +
    power(t) * (24 + 49 * Math.cos(phase + 0.19 * (1 - Math.cos(phase)))) +
    windowed(t, 2.38, 2.99, 15.94, 16.88) * (1 - power(t)) * 14
  );
}
export type Pose = ReturnType<typeof score>;

export function frequency(t: number) {
  return (beat(t + 0.01) - beat(t - 0.01)) / 0.02;
}

export function score(t: number) {
  const live = windowed(t, 0.65, 1.9, 16.6, 17.42);
  const fly = windowed(t, 2.91, 3.42, 15.76, 16.34);
  const raised = windowed(t, 1.48, 2.99, 16.26, 17.05);
  const rate = power(t);
  const cycle = tau * beat(t);
  const roll = bank(t);
  const bob = -Math.sin(cycle - 0.35) * rate * fly;
  // Leave room for the leaders while the drawing is airborne.
  const framing = 1 - 0.09 * raised;
  const bodyX = x(t),
    bodyY = y(t) - 11 * bob;
  const perspective = raised / 1040;
  function wing(side: number, hind: boolean) {
    const f = t - (hind ? 0.033 : 0) - side * roll * 0.00041;
    const angle = stroke(f);
    const lag = stroke(f - 0.062) - angle;
    return {
      angle: (angle * (hind ? 0.93 : 1) + side * roll * 0.115) * rad,
      bend: lag * rad,
      twist: lag * 0.27 * rad,
      sweep:
        (hind ? -1 : 1) *
        rad *
        raised *
        (1.9 + 1.5 * Math.sin(cycle - 0.4) * rate),
    };
  }
  return {
    t,
    live,
    raised,
    fly,
    cycle,
    rate,
    wing,
    perspective,
    guides: 1 - windowed(t, 1.1, 1.49, handoff, 17.58),
    imprint:
      windowed(t, 1.58, 2.27, 3.18, 4.06) +
      windowed(t, 15.22, 15.94, 16.45, 16.95),
    x: lerp(280, bodyX, framing),
    y: lerp(220, bodyY, framing),
    scale: size(t) * framing,
    heading: azimuth(t) * rad,
    camera: elevation(t) * rad,
    roll: (roll + 2.6 * fly * Math.sin(2.9 * t)) * rad,
    pitch: (pitch(t) + 4 * fly * rate * Math.sin(cycle + 0.68)) * rad,
    tail: fly * rad * (7 + 9 * rate * Math.cos(cycle - 0.2)),
    flat: t <= 0.65 || t >= 17.42,
  };
}
