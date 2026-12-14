import { clamp, ease, mix } from "./projection";

// Quintic moves come to rest with zero velocity and acceleration.
export function step(t: number, a: number, b: number) {
  const x = clamp((t - a) / (b - a));
  return x * x * x * (10 + x * (6 * x - 15));
}

// Cubic Hermite interpolation with keys in seconds, values and optional
// velocities. A key with no velocity brings the movement to rest.
export function track(t: number, keys: [number, number, number?][]) {
  for (let i = 1; i < keys.length; i++) {
    const [a, start, v = 0] = keys[i - 1],
      [b, end, w = 0] = keys[i];
    if (t > b) continue;
    const u = Math.max(0, (t - a) / (b - a));
    return mix(start, end, ease(u)) + (b - a) * u * (1 - u) * mix(v, -w, u);
  }
  return keys[keys.length - 1][1];
}
