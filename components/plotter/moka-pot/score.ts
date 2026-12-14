import { clamp, deg, mix, pi, type View } from "../projection";
import { height } from "./collector";
import { neck } from "./hardware";

export const front: View = {
  x: 248,
  y: 368,
  scale: 1.82,
  yaw: 0,
  tilt: pi / 2,
};
export const duration = 22;
export type Pose = ReturnType<typeof pose>;

// Quintic moves come to rest with zero velocity and acceleration.
function step(t: number, a: number, b: number) {
  const x = clamp((t - a) / (b - a));
  return x * x * x * (10 + x * (6 * x - 15));
}

function positive(n: number, margin = 18) {
  if (n <= -margin) return 0;
  if (n >= margin) return n;
  return (n + margin) ** 2 / (4 * margin);
}

export function pose(t: number) {
  const hold = (a: number, b: number, c: number, d: number) =>
    step(t, a, b) - step(t, c, d);
  // Release the two chambers, draw the basket out, then open the lid.
  const parted = 157 * hold(1.05, 3.18, 17.04, 18.9);
  const loose = hold(1.88, 3.48, 16.68, 18.23);
  const hinge = hold(3.55, 4.87, 19.28, 20.44);
  const open = hinge * 104 * deg;

  // Low three-quarter view, filter close-up, high view, return.
  const bank = step(t, 5.75, 7.36);
  const push = step(t, 7.98, 10.05);
  const rise = step(t, 11.38, 13.55);
  const dive = step(t, 14.55, 16.88);
  const home = step(t, 19.65, 21.38);
  const close = push - rise;
  const high = rise - dive;
  const low = bank - push;
  const landing = dive - home;
  const orbit =
    42 * low + 116 * close + 178 * high + 323 * landing + 360 * home;
  const yaw = orbit === 360 ? 0 : -orbit * deg;
  const pitch = (-12 * low + 52 * close + 77 * high + 11 * landing) * deg;
  const counterBank = 16 * dive ** 2 * (1 - dive) ** 2;
  const roll = (41 * low - 18 * counterBank) * deg;
  const c = Math.cos(pitch);

  // The lens tracks the basket. Increase the axial spacing at steep
  // angles and let both chambers clear the frame during the close-up.
  const below = 104 * close + 84 * high;
  const above = 104 * close + 67 * high + 27 * counterBank;
  const basket = neck + 82 * loose + below / c;
  const lift = parted + (below + above) / c;

  // The plate and gasket travel in the collar until the funnel clears.
  // They slide apart before descending to the basket's centre.
  const seat = neck + 0.8 + parted;
  const seal = seat - positive(seat - 176) + below / c;
  const plate = seat + 3.1 - positive(seat + 3.1 - 197) + below / c;
  const align = hold(8.56, 9.7, 15.23, 16.02);
  const side = basket - 9 / c;
  const spread = hold(7.98, 9.03, 15.98, 16.84);

  const framing = hold(1.05, 3.32, 19.28, 21.38);
  const lidRise = 61 * hinge + 12 * Math.sin(pi * hinge);
  const profileHeight = height + parted + lidRise;
  const fit = mix(front.scale * height, 378, framing) / profileHeight;
  const scale =
    fit +
    (1.22 - fit) * low +
    (2.32 - fit) * close +
    (1.17 - fit) * high -
    0.09 * landing;
  const plainY = mix(front.y, 409, framing);
  const centre =
    mix(plainY - (scale * profileHeight) / 2, 220, bank - home) -
    12 * close -
    21 * low +
    5 * high -
    10 * counterBank;
  const target =
    profileHeight / 2 +
    low * (173 - profileHeight / 2) +
    (close + high) * (side * c - profileHeight / 2);
  const x =
    mix(front.x, 266, framing) +
    14 * low +
    14 * close +
    25 * high -
    7 * landing;
  const view: View = {
    x: x - Math.sin(roll) * target * scale,
    y: centre + Math.cos(roll) * target * scale,
    yaw,
    tilt: pi / 2 - pitch,
    roll,
    scale,
  };

  return {
    view,
    lift,
    open,
    basket,
    orbit,
    close,
    seal: mix(seal, side, align),
    plate: mix(plate, side, align),
    spread: (spread * (154 + 16 * close)) / scale,
    profile: 1 - hold(0.7, 1.05, 21.38, 21.78),
    axis: hold(1.05, 1.54, 5.46, 5.75),
    parts: hold(3.04, 3.6, 5.42, 5.75),
    angleNote: hold(4.48, 4.86, 5.42, 5.75),
    socket: hold(7.05, 7.36, 7.95, 8.25),
    detail: hold(9.6, 10.05, 11.38, 11.93),
    chimney: hold(13.13, 13.55, 14.52, 14.9),
  };
}
