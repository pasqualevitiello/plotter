import { dimension } from "../../../skills/plotter/assets/foundation/index.mjs";
import {
  along,
  camera,
  deg,
  fine,
  ink,
  type Point,
  rect,
  round,
  type View,
  xy,
} from "../projection";
import { floors, model, tower } from "./model";
import { front, orbitRadius, type Pose, pose } from "./score";

// Paths are batched by line role, so intersecting braces share one ink pass.
function Structure({ view }: { view: View }) {
  return model(view).map(([alpha, data]) => {
    let d = "",
      x = NaN,
      y = NaN;
    for (let i = 0; i < data.length; i += 4) {
      const a = round(data[i]),
        b = round(data[i + 1]);
      if (x !== a || y !== b) d += `M${a} ${b}`;
      x = round(data[i + 2]);
      y = round(data[i + 3]);
      d += `L${x} ${y}`;
    }
    const role =
      alpha === ink ? "primary" : alpha === fine ? "secondary" : "guide";
    return <path key={alpha} data-plotter-role={role} d={d} />;
  });
}

function measure(
  axis: "x" | "y",
  witnesses: [Point, Point],
  position: number,
  metres: number,
  zoom: number,
) {
  const x = axis === "x" ? front.x : position;
  const y = axis === "y" ? (witnesses[0][1] + witnesses[1][1]) / 2 : position;
  const d = dimension({
    axis,
    witnesses,
    position,
    extensions: { gap: 8, overshoot: 6 },
    label: {
      text: `${metres} m`,
      anchor: [x, y + 3.5 * zoom],
      clearance: {
        x: x - 22 * zoom,
        y: y - 10 * zoom,
        width: 44 * zoom,
        height: 20 * zoom,
      },
    },
  });
  return (
    <g>
      <path d={d.witnessD} data-plotter-role="guide" />
      <path d={d.lineD + d.slashD} data-plotter-role="dimension" />
      <text
        transform={`translate(${x} ${y}) scale(${zoom})`}
        y={3.5}
        fill="currentColor"
        stroke="none"
        textAnchor="middle"
        opacity={0.5}
      >
        {d.label.text}
      </text>
    </g>
  );
}
const { x, y, scale } = front;
const l = x - (scale * tower.span) / 2,
  r = 2 * x - l;
const top = y - scale * tower.tip;

function Elevation({ zoom }: { zoom: number }) {
  return (
    <>
      <path
        data-plotter-role="centerline"
        d={`M${x} ${top - 12}V${top - 4}M${x} ${top + 21}V${y + 12}`}
      />
      <path
        data-plotter-role="guide"
        d={`M${l - 26} ${y}H${l - 8}M${l + scale * tower.pier + 8} ${y}H${r - scale * tower.pier - 8}`}
      />
      {measure(
        "x",
        [
          [l, y],
          [r, y],
        ],
        412,
        tower.span,
        zoom,
      )}
      {measure(
        "y",
        [
          [x, top],
          [r, y],
        ],
        407,
        tower.tip,
        zoom,
      )}
    </>
  );
}

// Follow the outside corners of the decks. Pick the side facing the
// viewer on each pass, switching only while the leaders are folded away.
function Floors({ p, zoom }: { p: Pose; zoom: number }) {
  const { view } = p;
  const project = camera(view);
  return floors.map(({ name, height, r }, index) => {
    const right = index === 2,
      side = right ? 1 : -1;
    const [u, v] = project([
      side * r,
      -side * r * (p.turn < 180 ? 1 : -1),
      height,
    ]);
    const tx = right ? 394 : 171,
      ty = v - 27;
    return (
      <g key={height} opacity={right ? p.first : 1}>
        <path
          d={`M${round(u)} ${round(v)}l${27 * side} -27H${tx}`}
          data-plotter-role="leader"
        />
        <g
          transform={`translate(${tx + 6 * side} ${ty}) scale(${zoom})`}
          fill="currentColor"
          stroke="none"
          textAnchor={right ? "start" : "end"}
        >
          <text y={3.5} opacity={0.72}>
            {name}
          </text>
          <text y={18} opacity={0.5}>
            {height} m
          </text>
        </g>
      </g>
    );
  });
}

function Compass({ p, zoom }: { p: Pose; zoom: number }) {
  const { x, y, scale, tilt, yaw } = p.view;
  const a = orbitRadius * scale,
    b = a * Math.cos(tilt);
  const position = (theta: number, offset = 0): Point => [
    x + (a + offset) * Math.cos(theta),
    y + (b + offset * Math.cos(tilt)) * Math.sin(theta),
  ];
  let ticks = "";
  for (let i = 0; i < 72; i++) {
    const angle = i * 5 * deg;
    ticks += `M${xy(position(angle, 8))}L${xy(position(angle, i % 6 === 0 ? 15 : 11))}`;
  }
  const corners = rect(
    -tower.span / 2,
    -tower.span / 2,
    tower.span / 2,
    tower.span / 2,
    0,
  ).map(camera(p.view));
  // Only draw across the open space between adjacent footings.
  const inset = tower.pier / tower.span;
  const gaps = corners.map((corner, i) => {
    const next = corners[(i + 1) % 4];
    return `M${xy(along(corner, next, inset))}L${xy(along(next, corner, inset))}`;
  });
  // Follow the left front foot around the dial. It passes the far side
  // during the overhead view, clear of the projected mast.
  const origin = 135 * deg;
  const start = position(origin, 5),
    end = position(origin + yaw, 5);
  const arcRadius = a + 5;
  const lineEnd = x + a + 36;
  return (
    <g opacity={p.compass}>
      <path data-plotter-role="guide" d={gaps.join("")} />
      <ellipse cx={x} cy={y} rx={a} ry={b} data-plotter-role="centerline" />
      <path data-plotter-role="guide" d={ticks} />
      <path
        data-plotter-role="dimension"
        d={`M${xy(start)}A${arcRadius} ${arcRadius * Math.cos(tilt)} 0 ${p.turn > 180 ? 1 : 0} 1 ${xy(end)}`}
      />
      <circle cx={end[0]} cy={end[1]} r="2" fill="currentColor" stroke="none" />
      <path data-plotter-role="leader" d={`M${x + a + 15} ${y}H${lineEnd}`} />
      <g
        transform={`translate(${lineEnd + 6} ${y}) scale(${zoom})`}
        fill="currentColor"
        stroke="none"
      >
        <text y={3.5} opacity={0.72}>
          Orbit
        </text>
        <text y={18} opacity={0.5}>
          {Math.round(p.turn)}°
        </text>
      </g>
    </g>
  );
}

export const labelZoom = (width: number) =>
  Math.min(1.65, Math.max(1, 504 / width));

export function Drawing({
  time = 0,
  zoom = 1,
}: {
  time?: number;
  zoom?: number;
}) {
  const p = pose(time);
  return (
    <g fontSize="11.5" fontWeight="400" strokeLinejoin="round">
      {p.notes > 0 && (
        <g opacity={p.notes}>
          <Elevation zoom={zoom} />
        </g>
      )}
      {p.compass > 0 && <Compass p={p} zoom={zoom} />}
      <Structure view={p.view} />
      {p.floors > 0 && (
        <g opacity={p.floors}>
          <Floors p={p} zoom={zoom} />
        </g>
      )}
    </g>
  );
}
