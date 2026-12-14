import { step } from "../motion-timing";
import { deg, mix } from "../projection";
import { curve, line, type Model, section } from "./model";
import { course } from "./score";

const { sin, PI } = Math;

// Intersect the rolling hull with the level sea, first along the spine
// to locate bow and stern and then outwards along each half section.
function contacts(c: Model) {
  const level = (t: number, u: number) => c.roll(section(t, u))[2];
  const crossing = (a: number, b: number, f: (t: number) => number) => {
    for (let i = 0; i < 13; i++) {
      const k = (a + b) / 2;
      if (f(k) < 0) a = k;
      else b = k;
    }
    return (a + b) / 2;
  };
  const fore = crossing(0.5, 0, (t) => level(t, 0)),
    aft = crossing(0.5, 1, (t) => level(t, 0));
  const links = [-1, 1].map((s) =>
    curve(84, (u) => {
      const t = mix(fore, aft, u);
      const v = crossing(0, s, (v) => level(t, v));
      const [x, y] = c.roll(section(t, v));
      return c.world([x, y, 0]);
    }),
  );
  return { fore: section(fore, 0)[0], links };
}
export function Water({ c }: { c: Model }) {
  const { t, speed, world, scale, overhead, launch } = c;
  const sea = (x: number, y: number) => world([x, y, 0]);
  if (!launch) return null;
  const extent = mix(
    Math.min(219, 248 / (scale * Math.max(0.3, Math.cos(c.heading)))),
    192,
    overhead,
  );
  const datum = (
    <path
      data-plotter-role="centerline"
      d={line(sea(280 - extent, 0), sea(280 + extent, 0))}
    />
  );
  if (!speed) return <g opacity={launch}>{datum}</g>;
  const { fore, links } = contacts(c);
  let wash = "";
  const crests = [];
  // The leaving wave remembers the earlier course as the boat turns.
  // Long traces describe the two edges. Short crests travel aft within them.
  const passage = t * 1.25 + 0.08 * sin(t * 2.7);
  for (const s of [-1, 1]) {
    const wake = (u: number, k: number) => {
      const d = 275 * u;
      const a = (course(t - 0.87 * u) - course(t)) * deg * 0.34;
      const swell =
        1.35 * sin(25 * u - 8 * t + k * 2) + 0.55 * sin(60 * u - 14 * t);
      const w =
        s *
        (5 + 25 * (1 - Math.exp(-13 * u)) + u * (43 + 3 * k) + k * 5 + swell);
      const height =
        (3.6 + 1.2 * sin(39 * u - 8 * t)) * Math.exp(-5 * u) * Math.sin(9 * u);
      return world([fore + d, w - d * sin(a), height]);
    };
    wash += curve(68, (u) => wake(u, 0), 0.014, 0.96);
    for (let i = 0; i < 13; i++) {
      const distance = (i * 0.382 + passage * 0.82 + s * 0.17 + 3) % 1;
      const k = (i % 3) + 0.35;
      const length = 0.047 + 0.12 * (0.5 + 0.5 * sin(i * 1.6));
      const alpha = step(distance, 0, 0.17) * (1 - step(distance, 0.8, 1));
      crests.push(
        <g key={`wake-${s}-${i}`} opacity={alpha * (i % 3 === 0 ? 1 : 0.81)}>
          <path
            data-plotter-role="secondary"
            d={curve(
              16,
              (u) => wake(u, k),
              distance * 0.86,
              distance * 0.86 + length,
            )}
          />
        </g>,
      );
    }
  }
  // The bow wave curls up and spills astern along the contact line.
  const spray = [];
  for (const side of [-1, 1]) {
    for (let i = 0; i < 6; i++) {
      const phase = (passage * 1.11 + i * 0.733 + side * 0.19) % 1;
      const a = step(phase, 0, 0.2) * (1 - step(phase, 0.56, 1));
      const crest = (u: number) => {
        const age = phase + u * 0.36;
        const rise = (7 + (i % 3)) * Math.sin(PI * age) * Math.exp(-0.6 * age);
        return world([
          fore + age * 62 - 6,
          side * (3 + 26 * Math.sqrt(age) + i * 2),
          rise + 1.2 * sin(5 * u + i + 3 * t),
        ]);
      };
      spray.push(
        <g key={`${side}-${i}`} opacity={a}>
          <path data-plotter-role="secondary" d={curve(16, crest)} />
        </g>,
      );
    }
  }
  // The bow divides a few low crests. They stay level as the keel rolls.
  for (let i = 0; i < 16; i++) {
    const u = (passage * 0.43 + i * 0.618) % 1;
    const y = (i % 2 === 0 ? 1 : -1) * (17 + 12 * (i % 6));
    const a = step(u, 0, 0.13) * (1 - step(u, 0.82, 1));
    const crest = (v: number) =>
      world([
        fore - 57 + 304 * u + v * (22 + 12 * sin(i * 24.1)),
        y + sin(PI * v),
        1.6 * sin(PI * v * 1.7 + t + i),
      ]);
    crests.push(
      <g key={`wave-${i}`} opacity={a * (1 - 0.94 * overhead)}>
        <path data-plotter-role="secondary" d={curve(14, crest)} />
      </g>,
    );
  }

  return (
    <>
      <g opacity={launch * (1 - 0.58 * overhead)}>
        {datum}
        <path data-plotter-role="hidden" d={links[0]} />
        <path data-plotter-role="secondary" d={links[1]} />
      </g>
      <g opacity={speed}>
        <path data-plotter-role="guide" d={wash} />
        {crests}
        <g opacity={1 - 0.7 * overhead}>{spray}</g>
      </g>
    </>
  );
}
