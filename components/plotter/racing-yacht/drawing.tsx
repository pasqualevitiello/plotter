import { arrow, dimension } from "@/skills/plotter/assets/foundation/index.mjs";
import { step } from "../motion-timing";
import { deg, type Point, round } from "../projection";
import { Hull, keelTip } from "./hull";
import { curve, deck, floor, line, type Model, model, x } from "./model";
import { leech, Rig, rig } from "./rig";
import { pose, tack } from "./score";
import { Water } from "./sea";

type Notes = { c: Model; zoom: number };
export const labelZoom = (width: number) =>
  Math.min(1.5, Math.max(1, 504 / width));

function label(
  at: Point,
  text: string,
  zoom: number,
  anchor: "start" | "middle" | "end" = "middle",
  value = false,
) {
  return (
    <text
      transform={`translate(${round(at[0])} ${round(at[1])}) scale(${zoom})`}
      y={3.5}
      textAnchor={anchor}
      stroke="none"
      fill="currentColor"
      opacity={value ? 0.5 : 0.72}
      style={value ? { fontVariationSettings: '"GEOM" 0' } : undefined}
    >
      {text}
    </text>
  );
}

function leader(
  from: Point,
  elbow: Point,
  end: number,
  text: string,
  zoom: number,
) {
  const right = end > elbow[0];
  return (
    <>
      <path
        data-plotter-role="leader"
        d={line(from, elbow, [end + (right ? -7 : 7), elbow[1]])}
      />
      {label([end, elbow[1]], text, zoom, right ? "start" : "end")}
    </>
  );
}

function Opening({ zoom }: { zoom: number }) {
  const center = x(0.5);
  const width = 34 * zoom;
  const span = dimension({
    axis: "x",
    witnesses: [
      [x(0), deck(0)],
      [x(1), deck(1)],
    ],
    position: 420,
    extensions: { gap: 8, overshoot: 7 },
    label: {
      text: String(x(1) - x(0)),
      anchor: [center, 420 + 3.5 * zoom],
      clearance: {
        x: center - width / 2,
        y: 420 - 10 * zoom,
        width,
        height: 20 * zoom,
      },
    },
  });
  const edge = leech(151);
  return (
    <>
      {leader([170.835, 150], [124.835, 104], 94, "Jib", zoom)}
      {leader(edge, [edge[0] + 57, 94], 431, "Mainsail", zoom)}
      {leader([264.865, 308], [248.865, 292], 230, "Keel", zoom)}
      <path data-plotter-role="guide" d={span.witnessD} />
      <path data-plotter-role="dimension" d={span.lineD + span.slashD} />
      {label([center, 420], span.label.text, zoom, "middle", true)}
    </>
  );
}

function Projection({ c }: { c: Model }) {
  const y = c.plan(0, 0)[1];
  const datum =
    line(c.point(60, 0), c.point(158, 0)) +
    line(c.point(402, 0), c.point(502, 0)) +
    line([71, y], [237, y]) +
    line([259, y], [484, y]);
  return (
    <g opacity={c.projection}>
      <path data-plotter-role="centerline" d={datum} />
      {[1, 2, 3, 4, 5].map((i) => {
        const t = i / 6;
        const from = i === 2 ? 302 : i === 3 ? 327 : floor(t) + 7;
        const to = c.plan(t, -1)[1] - 7;
        if (to <= from) return null;
        return (
          <g key={i} opacity={step(to - from, 0, 6)}>
            <path
              data-plotter-role="guide"
              d={line([x(t), from], [x(t), to])}
            />
          </g>
        );
      })}
    </g>
  );
}

function tick([x, y]: Point, angle = -47) {
  const dx = 4 * Math.cos(angle * deg),
    dy = 4 * Math.sin(angle * deg);
  return line([x - dx, y - dy], [x + dx, y + dy]);
}

function Heel({ c, zoom }: Notes) {
  const pole = (angle: number, z: number) =>
    c.world(c.roll([248, 0, z], angle));
  const end = (angle: number) => pole(angle, 204);
  const arc =
    curve(48, end, 0, c.heelRad) + tick(end(0)) + tick(end(c.heelRad));
  return (
    <g opacity={c.gauge}>
      <path data-plotter-role="centerline" d={line(pole(0, 0), pole(0, 220))} />
      <path data-plotter-role="dimension" d={arc} />
      {label(
        pole(c.heelRad * 0.47, 220),
        `${Math.round(c.heel)}°`,
        zoom,
        "middle",
        true,
      )}
    </g>
  );
}

const wind = arrow({ kind: "line", from: [262, 44], to: [321, 44] });
function Compass({ c, zoom }: Notes) {
  const bow = (a: number, r = 216): Point => [
    c.cx - r * Math.cos(a * deg),
    c.cy + r * Math.sin(a * deg),
  ];
  const limit = tack / 2;
  let d = curve(72, (a) => bow(a), -limit, limit),
    guides = "";
  for (let i = -35; i <= 35; i += 5)
    d += line(bow(i), bow(i, i % 10 === 0 ? 208 : 212));
  for (const a of [-limit, limit]) {
    guides += line(bow(a, 9), bow(a, 224));
    d += tick(bow(a), 45 - a);
  }
  return (
    <g opacity={c.compass}>
      <path data-plotter-role="guide" d={guides} />
      <path data-plotter-role="dimension" d={d} />
      <path
        data-plotter-role="primary"
        d={line(bow(c.yaw, 201), bow(c.yaw, 223))}
      />
      <circle data-plotter-role="secondary" cx={c.cx} cy={c.cy} r={3.2} />
      <path data-plotter-role="transfer" d={wind.shaftD} />
      <path data-plotter-role="secondary" d={wind.headD} />
      {label([43, c.cy], `${tack}°`, zoom, "middle", true)}
      {label([253, 44], "Wind", zoom, "end")}
    </g>
  );
}

export function Drawing({
  time = 0,
  zoom = 1,
}: {
  time?: number;
  zoom?: number;
}) {
  const c = model(pose(time));
  const sails = rig(c);
  return (
    <g fontSize="11.5" fontWeight="400" strokeLinejoin="round">
      <Water c={c} />
      <Hull c={c} />
      <Rig c={c} sails={sails} />
      {c.projection > 0 && <Projection c={c} />}
      {c.opening > 0 && (
        <g opacity={c.opening}>
          <Opening zoom={zoom} />
        </g>
      )}
      {c.gauge > 0 && <Heel c={c} zoom={zoom} />}
      {c.notes > 0 && (
        <g opacity={c.notes}>
          {leader(sails.jib(0, 0.52), [118, 130], 92, "Jib", zoom)}
          {leader(sails.main(1, 0.625), [440, 102], 466, "Mainsail", zoom)}
          {leader(
            c.point(keelTip[0], 265 - keelTip[1]),
            [344, 394],
            371,
            "Keel",
            zoom,
          )}
        </g>
      )}
      {c.compass > 0 && <Compass c={c} zoom={zoom} />}
    </g>
  );
}
