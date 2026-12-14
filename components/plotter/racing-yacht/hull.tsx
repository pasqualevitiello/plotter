import { standard } from "@/skills/plotter/assets/foundation/index.mjs";
import { mix, type Point, pi, series } from "../projection";
import {
  curve,
  deck,
  floor,
  line,
  type Model,
  quadratic,
  stations,
  x,
} from "./model";

function bend(a: Point, b: Point, c: Point) {
  return series(10, (t) => quadratic(a, b, c, t));
}
const bottom = (t: number): Point => [x(t), floor(t)];
const nose: Point = [266, 313],
  tail: Point = [292, 313];
const blade = bend(bottom(5 / 12), [261, 289], nose);
const trailingEdge = (t: number) => quadratic([305, 317], [301, 314], tail, t);
const ballast = [
  ...bend(nose, [253, 314], [253, 317]),
  ...bend([253, 317], [277, 322], [305, 317]).slice(1),
  ...series(10, trailingEdge).slice(1),
];
// Clip hatches to the keel in profile, before heel and camera projection.
function stripes() {
  const boundary = [
    ...blade,
    tail,
    ...series(28, (t) => bottom(mix(7 / 12, 5 / 12, t))),
  ];
  const pairs: Point[][] = [];
  for (let k = 522; k < 620; k += standard.geometry.hatch.edgePitch) {
    const hits: Point[] = [];
    for (let i = 0; i < boundary.length; i++) {
      const a = boundary[i],
        b = boundary[(i + 1) % boundary.length];
      const p = a[0] + a[1] - k,
        q = b[0] + b[1] - k;
      if (p < 0 !== q < 0) {
        const u = p / (p - q);
        hits.push([mix(a[0], b[0], u), mix(a[1], b[1], u)]);
      }
    }
    if (hits.length === 2) pairs.push(hits);
  }
  return pairs;
}
const hatch = stripes();
const keel = [...blade, ...ballast.slice(1), bottom(7 / 12)];
const rudder = [
  bottom(0.8),
  ...bend([414, 295], [421, 297], [424, 294]),
  bottom(0.86),
];
export const keelTip = trailingEdge(0.3);

const roof: Point[] = [
  [264, 250.41],
  [271, 240],
  ...bend([318, 240], [322, 240], [325, 244]),
  [330, 248.03],
];
const aft: Point[] = [
  [333, 247.97],
  [341, 245],
  [369, 245],
  [373, 246.95],
];
const windows: Point[][] = [
  [
    [278, 242],
    [288, 242],
    [288, 246],
    [278, 246],
  ],
  [
    [295, 242],
    [305, 242],
    [305, 246],
    [295, 246],
  ],
  [
    [311, 242],
    [319, 242],
    [322, 246],
    [311, 246],
  ],
];

function Cabin({ c }: { c: Model }) {
  const side =
    (s: number) =>
    ([x, y]: Point) =>
      c.point(x, 265 - y, s * c.launch * 11);
  const near = side(1),
    far = side(-1);
  const house = (project: (p: Point) => Point) =>
    line(...roof.map(project)) + line(...aft.map(project));
  const links = [roof[1], roof[2], aft[1], aft[2]]
    .map((p) => line(far(p), near(p)))
    .join("");
  return (
    <g opacity={1 - 0.62 * c.overhead}>
      <path data-plotter-role="primary" d={house(near)} />
      {c.launch > 0 && (
        <g opacity={c.launch}>
          <path
            data-plotter-role="secondary"
            d={
              house(far) + links + curve(30, (t) => c.rail(t, 0.35), 0.45, 0.76)
            }
          />
        </g>
      )}
      <path
        data-plotter-role="secondary"
        d={windows.map((points) => `${line(...points.map(near))}Z`).join("")}
      />
    </g>
  );
}

function Deck({ c }: { c: Model }) {
  const { fold, launch, plan, scale } = c;
  const [cx, cy] = plan(155 / 374, 0);
  const edge = (u: number) => curve(96, (t) => plan(t, u));
  const midline = curve(96, (t) => c.rail(t, 0));
  return (
    <>
      <path
        data-plotter-role="primary"
        d={edge(1) + edge(-1) + line(plan(1, -1), plan(1, 1))}
      />
      <g opacity={1 - 0.55 * launch}>
        <path
          data-plotter-role="secondary"
          d={stations.map((t) => line(plan(t, -1), plan(t, 1))).join("")}
        />
        <path data-plotter-role="secondary" d={edge(0.76)} />
        <path data-plotter-role="secondary" d={edge(-0.76)} />
      </g>
      {fold < 1 ? (
        <g opacity={1 - fold}>
          <ellipse
            data-plotter-role="primary"
            cx={cx}
            cy={cy}
            rx={3.7 * scale}
            ry={3.7 * scale * Math.sin(((1 - fold) * pi) / 2)}
          />
          <path data-plotter-role="primary" d={midline} />
        </g>
      ) : (
        <g opacity={c.centerline}>
          <path data-plotter-role="centerline" d={midline} />
        </g>
      )}
    </>
  );
}

export function Hull({ c }: { c: Model }) {
  const { rib, launch, point } = c;
  const profile = ([x, y]: Point) => point(x, 265 - y);
  const trace = (points: Point[]) => line(...points.map(profile));
  const frames = (side: number) =>
    stations.map((t) => curve(20, (u) => rib(t, u * side))).join("");
  return (
    <>
      <g opacity={1 - 0.7 * c.overhead}>
        <path data-plotter-role="primary" d={curve(96, (t) => rib(t, 0))} />
        <path data-plotter-role="secondary" d={frames(1)} />
        {launch < 1 && (
          <g opacity={1 - launch}>
            <path
              data-plotter-role="secondary"
              d={
                curve(
                  80,
                  (t) => point(x(t), 265 - deck(t) - 5.4),
                  0.035,
                  0.967,
                ) +
                curve(80, (t) => point(x(t), 265 - deck(t) - 8.7), 0.072, 0.938)
              }
            />
          </g>
        )}
        <path data-plotter-role="primary" d={trace(keel) + trace(rudder)} />
        <path data-plotter-role="secondary" d={trace([nose, tail])} />
        {launch > 0 && (
          <g opacity={launch}>
            <path data-plotter-role="secondary" d={frames(-1)} />
            <path
              data-plotter-role="secondary"
              d={
                curve(84, (t) => rib(t, 0.51)) + curve(84, (t) => rib(t, -0.51))
              }
            />
            <path data-plotter-role="hatch" d={hatch.map(trace).join("")} />
          </g>
        )}
      </g>
      <Deck c={c} />
      <Cabin c={c} />
    </>
  );
}
