import { mix, type Point } from "../projection";
import { curve, line, type Model, quadratic } from "./model";

const { sin, cos, PI } = Math;

const sail = (t: number): Point => [
  254 + 129 * t + 135 * t * t - 109 * t * t * t,
  34 + 108 * t + 219 * t * t - 143 * t * t * t,
];
export const leech = (y: number) => {
  let lo = 0,
    hi = 1;
  for (let i = 0; i < 32; i++) {
    const t = (lo + hi) * 0.5;
    if (sail(t)[1] < y) lo = t;
    else hi = t;
  }
  return sail(lo);
};

// Sample the drawn cubic leech by height only once. The leading edge
// stays pinned to the mast, and the foot follows the turning boom.
const edges = Array.from(
  { length: 257 },
  (_, i) => leech(34 + (184 * i) / 256)[0] - 254,
);
const width = (v: number) => {
  const k = Math.min(255, Math.floor(v * 256));
  return mix(edges[k], edges[k + 1], 256 * v - k);
};
export function rig(c: Model) {
  const { t, launch, point: p, overhead, sheet, jib: fore, gust } = c;
  const drive = gust * (1 - 0.84 * Math.exp(-((t - 7.47) ** 2) / 0.088));
  const slack = gust - drive;
  const mast = (z: number) => p(248, z);
  function cloth(
    x: number,
    z: number,
    chord: number,
    rake: number,
    bulge: number,
  ) {
    return p(
      x + chord * cos(rake) - bulge * sin(rake),
      z,
      chord * sin(rake) + bulge * cos(rake),
    );
  }
  function belly(u: number, v: number, load: number) {
    const ripple = slack * 3.1 * sin(17 * t - 9 * u - 6 * v);
    const tension = load * (1 + 0.035 * sin(6.7 * t - 4 * v));
    return (tension + ripple * 0.13) * sin(PI * u ** 0.86);
  }
  const trim = 16 * gust;
  const footAngle = 0.135 + 0.292 * overhead;
  const main = (u: number, v: number) => {
    const w = width(v);
    const run = u * w + 61 * u * (1 - u) * v ** 8 * (1 - launch);
    const height =
      231 -
      (184 - trim) * v +
      gust * 16 * u * v -
      4 * u * (1 - u) * v -
      4 * u * (1 - u) * v ** 7;
    const air =
      w * belly(u, v, sheet) * (0.27 - 0.075 * v) * (1 - 0.96 * v ** 5);
    return cloth(254, height, run, sheet * (footAngle + 0.258 * (1 - v)), air);
  };
  const jib = (u: number, v: number) => {
    const foot = -33 * u * (1 - u) * v ** 7;
    const x = 239 - 129 * v;
    const z =
      208 -
      176 * v +
      11 * v * u +
      gust * 22 * v * u -
      23 * u * (1 - u) * v ** 7 -
      5 * u * (1 - u) * (v - v ** 7);
    return cloth(
      x,
      z,
      113 * u * v + foot * (1 - launch),
      fore * (0.108 + 0.18 * overhead + 0.112 * (1 - v)),
      (23 * v - 20 * v ** 7) * belly(u, v, fore),
    );
  };
  const boom = (u: number, v = 0) =>
    cloth(250, 42 + trim + 16 * u * gust - v, 163 * u, sheet * footAngle, 0);

  return { main, jib, boom, mast };
}

// The flat pattern has curved seams. As the projection guides disappear,
// each seam settles onto the same row of the sail surface.
type Seam = [row: number, start: Point, control: Point, end: Point];
const mainSeams = [105, 147, 186].map<Seam>((y) => {
  const end = leech(y);
  return [(y - 34) / 184, [254, y], [(254 + end[0]) / 2, y + 5], end];
});
const jibSeams: Seam[] = [
  [93 / 176, [170.835, 150], [198, 154], [230.079, 149]],
  [132 / 176, [142.25, 189], [180, 194], [226.2, 189]],
];

type Rigging = ReturnType<typeof rig>;
type Props = { c: Model; sails: Rigging };

function Sail({
  surface,
  rows,
  intermediate,
  grain,
  c,
}: {
  surface: Rigging["main"];
  rows: Seam[];
  intermediate: number[];
  grain: number[];
  c: Model;
}) {
  const along = (v: number) => curve(40, (u) => surface(u, v));
  const seam = ([v, a, b, d]: Seam) => {
    if (!c.projection) return along(v);
    return curve(40, (u) => {
      const [x, y] = surface(u, v);
      const [px, py] = quadratic(a, b, d, u);
      return [mix(x, px, c.projection), mix(y, py, c.projection)];
    });
  };
  const across = (u: number, from: number) =>
    curve(42, (v) => surface(u, v), from, 1);
  return (
    <>
      <path
        data-plotter-role="primary"
        d={
          curve(52, (v) => surface(0, v)) +
          curve(52, (v) => surface(1, v)) +
          curve(44, (u) => surface(u, 1))
        }
      />
      <g opacity={1 - 0.5 * c.overhead}>
        <path data-plotter-role="secondary" d={rows.map(seam).join("")} />
      </g>
      {c.launch > 0 && (
        <g opacity={c.launch * (1 - 0.83 * c.overhead)}>
          <path
            data-plotter-role="secondary"
            d={across(0.963, 0.29) + intermediate.map(along).join("")}
          />
          <path
            data-plotter-role="guide"
            d={grain.map((u) => across(u, 0.12)).join("")}
          />
        </g>
      )}
    </>
  );
}

function Pennant({ c, sails }: Props) {
  const { t, point: p } = c;
  const { mast, main } = sails;
  const flag = (u: number, lower: number) => {
    const wave =
      u * (3.25 * sin(8 * u - 10.4 * t) + 0.85 * sin(16 * u - 14 * t));
    return p(
      248 + 31 * u,
      247 - 4 * (1 - u) * lower + wave * 0.52,
      12 * sin(c.heading) * u + wave,
    );
  };

  const ribbons = [0.385, 0.815]
    .map((v) => {
      const [x, y] = main(1, v);
      return curve(20, (u) => [
        x + 20 * u * cos(c.heading),
        y +
          u *
            (-20 * sin(c.heading) * sin(c.elevationRad) +
              2.35 * sin(9 * u - 12 * t + v * 5)),
      ]);
    })
    .join("");
  return (
    <g opacity={c.flutter * (1 - 0.83 * c.overhead)}>
      <path
        data-plotter-role="secondary"
        d={line(mast(239), mast(249)) + ribbons}
      />
      <path
        data-plotter-role="primary"
        d={curve(24, (u) => flag(u, 0)) + curve(24, (u) => flag(u, 1))}
      />
    </g>
  );
}

export function Rig({ c, sails }: Props) {
  const { point: p, overhead, launch, rail } = c;
  const { main, jib, boom } = sails;
  let spreaders = "",
    shrouds = "";
  for (const s of [-1, 1]) {
    const near = s === 1;
    const a = p(mix(near ? 260 : 228, 248, launch), 185, s * 17 * launch);
    const b = p(mix(near ? 267 : 216, 248, launch), 139, s * 31 * launch);
    const origin = near ? 250 : 246;
    spreaders += line(p(origin, 185), a) + line(p(origin, 139), b);
    shrouds += line(
      p(origin, 221),
      a,
      b,
      p(mix(near ? 279 : 216, 265, launch), 15, s * 33 * launch),
    );
  }

  const stays =
    line(p(247, 232), rail(6 / 374, 0)) +
    line(p(249, 238), rail(366 / 374, 0)) +
    line(jib(0, 0), p(246, 218)) +
    line(jib(1, 1), p(246, 24)) +
    line(main(0, 1), boom(0)) +
    line(main(1, 1), boom(1)) +
    line(boom(0.883, 4), rail(267 / 374, 0));
  return (
    <>
      <g opacity={1 - 0.58 * overhead}>
        <path
          data-plotter-role="primary"
          d={line(p(246, 15.46), p(246, 239), p(250, 239), p(250, 15.37))}
        />
      </g>
      <g opacity={1 - 0.86 * overhead}>
        <path
          data-plotter-role="primary"
          d={line(boom(0), boom(1), boom(1, 4), boom(0, 4))}
        />
      </g>
      <g opacity={1 - 0.66 * overhead}>
        <path data-plotter-role="secondary" d={stays} />
      </g>
      <g opacity={1 - 0.68 * launch}>
        <path data-plotter-role="primary" d={spreaders} />
      </g>
      <g opacity={1 - 0.8 * overhead}>
        <path data-plotter-role="secondary" d={shrouds} />
      </g>
      <Sail
        c={c}
        surface={main}
        rows={mainSeams}
        intermediate={[0.214, 0.924]}
        grain={[0.36, 0.71]}
      />
      <Sail
        c={c}
        surface={jib}
        rows={jibSeams}
        intermediate={[0.29, 0.89]}
        grain={[0.46]}
      />
      {c.flutter > 0 && <Pennant c={c} sails={sails} />}
    </>
  );
}
