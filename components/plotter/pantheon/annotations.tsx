import { dimension } from "@/skills/plotter/assets/foundation/index.mjs";
import {
  camera,
  ease,
  type Point,
  pi,
  polar,
  round,
  series,
  turn,
  type Vec3,
  xy,
} from "../projection";
import { basin } from "./district";
import { eye, radius, shafts, wall } from "./plan";
import { aperture, cutStart } from "./rotunda";
import { type Pose, windowed } from "./score";

const span = `${(radius * 2).toFixed(2)} m`;
type Props = { p: Pose; zoom: number };

function callout(
  start: Vec3,
  bend: Point,
  end: Point,
  label: string,
  detail = "",
  zoom = 1,
) {
  const sign = end[0] > bend[0] ? 1 : -1;
  return (
    <>
      <path
        data-plotter-role="leader"
        d={`M${xy(start)}L${xy(bend)}L${xy(end)}`}
      />
      <g
        transform={`translate(${end[0] + sign * 6} ${end[1]}) scale(${zoom})`}
        fill="currentColor"
        stroke="none"
        textAnchor={sign === 1 ? "start" : "end"}
      >
        <text y={3.5} opacity={0.72}>
          {label}
        </text>
        {detail && (
          <text y={17.5} opacity={0.5}>
            {detail}
          </text>
        )}
      </g>
    </>
  );
}

function measure(
  axis: "x" | "y",
  witnesses: [Point, Point],
  position: number,
  zoom: number,
) {
  const x = axis === "x" ? (witnesses[0][0] + witnesses[1][0]) / 2 : position;
  const y = axis === "y" ? (witnesses[0][1] + witnesses[1][1]) / 2 : position;
  const d = dimension({
    axis,
    witnesses,
    position,
    extensions: { gap: 8, overshoot: 6 },
    label: {
      text: span,
      anchor: [x, y + 3.5 * zoom],
      clearance: {
        x: x - 25 * zoom,
        y: y - 9 * zoom,
        width: 50 * zoom,
        height: 18 * zoom,
      },
    },
  });
  return (
    <>
      {d.witnessD && <path d={d.witnessD} data-plotter-role="guide" />}
      <path d={d.lineD + d.slashD} data-plotter-role="dimension" />
      <g transform={`translate(${round(x)} ${round(y)}) scale(${zoom})`}>
        <text
          y={3.5}
          fill="currentColor"
          stroke="none"
          textAnchor="middle"
          opacity={0.5}
        >
          {d.label.text}
        </text>
      </g>
    </>
  );
}

// A little plan follows the section angle. Both radii are the same
// cutting planes that expose the dome and the floor.
function CutPlan({ p: { cut }, zoom }: Props) {
  const a = cutStart,
    b = a - cut;
  const arc = (r: number, removed = false) =>
    `M${xy(polar(r, removed ? b : a))}A${r} ${r} 0 ${removed ? 0 : 1} 1 ${xy(polar(r, removed ? a : b))}`;
  return (
    <g transform="translate(69 58)">
      <g transform="scale(0.92)">
        <path d={arc(wall)} data-plotter-role="primary" />
        <path d={arc(radius)} data-plotter-role="secondary" />
        <path d={arc(wall, true)} data-plotter-role="hidden" />
        <path
          d={`M${xy(polar(wall + 5, a))}L0 0L${xy(polar(wall + 5, b))}`}
          data-plotter-role="dimension"
        />
        <path d="M-17.2 22V49H17.2V22" data-plotter-role="secondary" />
        {shafts.map(([x, y]) => (
          <circle
            key={`${x}/${y}`}
            cx={x}
            cy={y}
            r={0.9}
            data-plotter-role="secondary"
          />
        ))}
      </g>
      <g transform={`translate(0 ${52 + 10 * zoom}) scale(${zoom})`}>
        <text
          y={3.5}
          fill="currentColor"
          stroke="none"
          opacity={0.5}
          textAnchor="middle"
        >
          {Math.round((cut * 180) / pi)}° cut
        </text>
      </g>
    </g>
  );
}

// Project a graticule on the same sphere as the inner profile. Split the
// paths at the limb, so the back of the construction stays quieter.
function globe(x: number, y: number, r: number, t: number) {
  const tilt = 0.23,
    c = Math.cos(tilt),
    s = Math.sin(tilt);
  const lines = ["", ""];
  const spin = 0.56 * ease(t, 21.48, 24.02);
  function ring(point: (a: number) => Vec3) {
    let prev = "",
      side = -1;
    for (let i = 0; i <= 100; i++) {
      const [u, v, w] = point((turn * i) / 100);
      const next = xy([x + r * u, y + r * (v * c - w * s)]);
      const face = Number(v * s + w * c >= 0);
      if (i)
        lines[face] += `${i > 1 && face === side ? "" : `M${prev}`}L${next}`;
      side = face;
      prev = next;
    }
  }
  for (let i = 0; i < 4; i++) {
    const a = (pi * i) / 4 + spin;
    ring((b) => [
      Math.cos(b) * Math.cos(a),
      Math.sin(b),
      Math.cos(b) * Math.sin(a),
    ]);
  }
  for (let i = -2; i <= 2; i++) {
    const a = (i * pi) / 6;
    ring((b) => [
      Math.cos(a) * Math.cos(b),
      Math.sin(a),
      Math.cos(a) * Math.sin(b),
    ]);
  }

  return (
    <>
      <path data-plotter-role="guide" d={lines[0]} />
      <path data-plotter-role="secondary" d={lines[1]} />
    </>
  );
}

// The two vertical sections meet at the oculus. Each horizontal
// section projects to an ellipse as the camera tilts.
function Chamber({ p }: { p: Pose }) {
  const { x, scale, ground, drum, crown } = p;
  const project = camera(p);
  const y = (z: number) => project([0, 0, z + ground])[1];
  const r = scale * radius,
    ry = round(r * Math.cos(p.tilt));
  const floor = y(0),
    rim = y(radius * drum);
  const { height } = aperture(p);
  const top = y(height - ground);
  const rise = Math.max(0, height - ground - radius);
  const arc = Math.min(
    Math.asin(Math.min(1, rise / radius)),
    Math.acos(eye / radius),
  );
  let meridians = "";
  for (let i = 0; i < 4; i++) {
    const a = cutStart + (i * pi) / 2;
    const point = (v: number) =>
      xy(
        project(
          polar(
            radius * Math.cos(v),
            a,
            ground + radius * drum + radius * Math.sin(v),
          ),
        ),
      );
    meridians += `M${xy(project(polar(radius, a, ground)))}L${point(0)}`;
    if (arc > 0)
      meridians += `L${series(24, (u) => point(u * arc))
        .slice(1)
        .join("L")}`;
  }

  return (
    <>
      <ellipse
        cx={round(x)}
        cy={round(floor)}
        rx={round(r)}
        ry={ry}
        data-plotter-role="hidden"
      />
      {crown > 0 && (
        <g opacity={round(ease(crown, 0, 0.1))}>
          <ellipse
            cx={round(x)}
            cy={round(rim)}
            rx={round(r)}
            ry={ry}
            data-plotter-role="secondary"
          />
        </g>
      )}
      <path d={meridians} data-plotter-role="guide" />
      <path
        d={`M${x} ${top - 22}V${floor + 15}M${x - r - 9} ${rim}H${x + r + 9}`}
        data-plotter-role="centerline"
      />
      <circle
        cx={round(x)}
        cy={round(rim)}
        r={2.1}
        data-plotter-role="secondary"
      />
    </>
  );
}

// The dashed section of the spring line marks the removed sector.
function Sector({ p }: { p: Pose }) {
  const { cut, x, ground } = p;
  const view = camera(p);
  const base = ground + radius;
  const project = (a: number) => xy(view(polar(radius, a, base)));
  const from = cutStart - cut;
  const center = view([0, 0, base]);
  const sweep = series(52, (u) => project(from + cut * u)).join("L");
  return (
    <g opacity={round(ease(cut, 0.3, 1.3) * (1 - ease(cut, 2.7, pi)))}>
      <path d={`M${sweep}`} data-plotter-role="absent" />
      <path
        d={`M${project(from)}L${xy(center)}L${project(cutStart)}`}
        data-plotter-role="dimension"
      />
      <path
        d={`M${x} ${view([0, 0, ground + 44.4])[1] - 22}V${view([0, 0, ground])[1] + 10}`}
        data-plotter-role="centerline"
      />
      <circle cx={x} cy={center[1]} r={2} data-plotter-role="secondary" />
    </g>
  );
}

function Sphere({ p, zoom }: Props) {
  const { x, scale, t, sphere, wire } = p;
  const [, cy] = camera(p)([0, 0, radius + p.ground]);
  const r = scale * radius,
    bottom = cy + r,
    top = cy - r;
  // The section owns the dome profile. Connect it across the opening
  // and sweep the lower semicircle down to the floor.
  const tip = pi * sphere;
  const point = xy([x + r * Math.cos(tip), cy + r * Math.sin(tip)]);
  const a = eye * scale,
    h = cy - Math.sqrt(r * r - a * a);
  return (
    <>
      <g opacity={round(sphere)}>
        <path
          data-plotter-role="primary"
          d={`M${x + r} ${cy}A${r} ${r} 0 0 1 ${point}M${x - a} ${h}A${r} ${r} 0 0 1 ${x + a} ${h}`}
        />
      </g>
      {wire > 0 && <g opacity={round(wire)}>{globe(x, cy, r, t)}</g>}
      <g opacity={round(sphere)}>
        <path
          data-plotter-role="guide"
          d={`M${x - r} ${cy}V${top}H${x + r}V${cy}`}
        />
        <circle cx={x} cy={cy} r={2.15} data-plotter-role="secondary" />
        <path
          data-plotter-role="centerline"
          d={`M${x} ${top - 24}V${bottom + 16}M${x - r - 12} ${cy}H${x + r + 12}`}
        />
      </g>
      <g opacity={round(ease(sphere, 0.35, 1))}>
        {measure(
          "x",
          [
            [x - r, bottom],
            [x + r, bottom],
          ],
          400,
          zoom,
        )}
        {measure(
          "y",
          [
            [x + scale * 11, top],
            [x + wall * scale, bottom],
          ],
          506,
          zoom,
        )}
      </g>
    </>
  );
}

function PlanNotes({ p, zoom }: Props) {
  const { x, y, scale } = p;
  const r = radius * scale;
  const project = camera(p);
  return (
    <g opacity={round(p.flatNotes)}>
      <path
        data-plotter-role="centerline"
        d={`M${x} ${y - r - 41}V${y - 13}M${x} ${y + 13}V${y + scale * 55}`}
      />
      <path
        data-plotter-role="dimension"
        d={`M${x - r} ${y}H${x - 29 * zoom}M${x + 29 * zoom} ${y}H${x + r}M${x - r - 4} ${y + 4}l8 -8M${x + r - 4} ${y + 4}l8 -8`}
      />
      <g transform={`translate(${x} ${y}) scale(${zoom})`}>
        <text
          y={3.5}
          fill="currentColor"
          stroke="none"
          textAnchor="middle"
          opacity={0.5}
        >
          Ø {span}
        </text>
      </g>
      {zoom < 1.2 && (
        <>
          {callout(
            project([14, -Math.sqrt(wall ** 2 - 14 ** 2), 0]),
            [378, 18],
            [412, 18],
            "Rotunda",
          )}
          {callout(
            project([15.47, 46.15, 0]),
            [384, 404],
            [427, 404],
            "Portico",
          )}
        </>
      )}
    </g>
  );
}

function Landmarks({ p, zoom }: Props) {
  const { t, x, scale, ground } = p;
  const project = camera(p);
  const r = radius * scale,
    rise = radius * p.drum;
  const cy = project([0, 0, ground + rise])[1];
  const end = zoom > 1.2 ? 369 : 397;
  const count = p.columns.filter((q) => q > 0.04).length;
  const opening = aperture(p);
  const v = 0.79;
  return (
    <>
      {t > 1.8 && t < 14.49 && (
        <g opacity={round(windowed(t, 1.8, 2.6, 13.16, 14.49))}>
          {measure(
            "x",
            [
              [x - r, cy],
              [x + r, cy],
            ],
            32,
            zoom,
          )}
        </g>
      )}
      {t > 2.66 && t < 6.56 && (
        <g opacity={round(windowed(t, 2.66, 3.27, 5.84, 6.56))}>
          {callout(
            project([...basin, p.town * 1.5]),
            [end - 38, 395],
            [end, 395],
            "Piazza della Rotonda",
            "",
            zoom,
          )}
        </g>
      )}
      {t > 1.12 && t < 6.78 && (
        <g opacity={round(windowed(t, 1.12, 1.84, 5.82, 6.78))}>
          {callout(
            project(polar(wall, 1.25 * pi - p.yaw, ground + rise)),
            [124, 40],
            [95, 40],
            "Rotunda",
            `${rise.toFixed(2)} m`,
            zoom,
          )}
        </g>
      )}
      {t > 2.78 && t < 13.45 && (
        <g opacity={round(windowed(t, 2.78, 3.38, 12.76, 13.45))}>
          {callout(
            project([...shafts[0], ground + 0.45 * p.columns[0]]),
            [149, 398],
            [106, 398],
            "Portico",
            `${count} columns`,
            zoom,
          )}
        </g>
      )}
      {t > 6.12 && t < 15.32 && (
        <g opacity={round(windowed(t, 6.12, 6.78, 14.61, 15.32))}>
          {callout(
            project(polar(opening.r, -p.yaw - 0.65, opening.height)),
            [422, 57],
            [455, 57],
            opening.r > eye + 0.001 ? "Opening" : "Oculus",
            `Ø ${(opening.r * 2).toFixed(2)} m`,
            zoom,
          )}
        </g>
      )}
      {t > 14.26 && t < 20.85 && (
        <g opacity={round(windowed(t, 14.26, 14.92, 20.34, 20.85))}>
          <CutPlan p={p} zoom={zoom} />
        </g>
      )}
      {t > 16.38 && t < 20.85 && (
        <g opacity={round(windowed(t, 16.38, 16.96, 20.26, 20.85))}>
          {callout(
            project(
              polar(
                radius * Math.cos(v),
                1.5 * pi - p.yaw + 0.37,
                ground + radius * (1 + Math.sin(v)),
              ),
            ),
            [432, 32],
            [464, 32],
            "Coffers",
            "5 × 28",
            zoom,
          )}
        </g>
      )}
    </>
  );
}

export function Annotations({ p, zoom }: Props) {
  const wire =
    windowed(p.t, 1.34, 2.38, 14.4, 16.75) +
    windowed(p.t, 25.9, 26.8, 28.36, 29.23);
  return (
    <g fontSize={11} fontWeight={400}>
      {p.flatNotes > 0.001 && <PlanNotes p={p} zoom={zoom} />}
      {wire > 0.001 && (
        <g opacity={round(wire)}>
          <Chamber p={p} />
        </g>
      )}
      {p.cut > 0.001 && p.tilt < pi / 2 - 0.001 && <Sector p={p} />}
      {p.t > 1.12 && p.t < 20.85 && <Landmarks p={p} zoom={zoom} />}
      {p.sphere > 0.001 && <Sphere p={p} zoom={zoom} />}
    </g>
  );
}
