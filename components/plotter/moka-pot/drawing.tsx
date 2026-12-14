import { dimension } from "@/skills/plotter/assets/foundation/index.mjs";
import { camera, deg, type Point, xy } from "../projection";
import { Wireframe } from "../wireframe";
import { chimneyHeight, collarBase, height, hinge, spout } from "./collector";
import {
  baseRadius,
  basketDepth,
  basketRadius,
  heelHeight,
  plateRadius,
  sealRadius,
  valve,
} from "./hardware";
import { model } from "./model";
import { front, type Pose, pose } from "./score";

function measure(
  axis: "x" | "y",
  witnesses: [Point, Point],
  position: number,
  mm: number,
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
      text: `${mm} mm`,
      anchor: [x, y + 3.5 * zoom],
      clearance: {
        x: x - 27 * zoom,
        y: y - 10 * zoom,
        width: 54 * zoom,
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

function Profile({ zoom }: { zoom: number }) {
  const project = camera(front);
  const { x, y, scale } = front;
  const half = scale * baseRadius,
    heel = y - heelHeight * scale,
    top = y - height * scale;
  const [u, v] = project(valve);
  return (
    <>
      <path data-plotter-role="centerline" d={`M${x} ${top - 21}V${y + 15}`} />
      {measure(
        "x",
        [
          [x - half, heel],
          [x + half, heel],
        ],
        399,
        2 * baseRadius,
        zoom,
      )}
      {measure(
        "y",
        [
          [x + 9 * scale, top],
          [x + 40 * scale, y],
        ],
        458,
        height,
        zoom,
      )}
      <path
        d={`M${xy(project(spout))}l-20 -20H86M${u - 10.7} ${v}l-22 -22H108`}
        data-plotter-role="leader"
      />
      <g fill="currentColor" stroke="none" textAnchor="end" opacity={0.72}>
        <text
          transform={`translate(80 ${project(spout)[1] - 20}) scale(${zoom})`}
          y={3.5}
        >
          Spout
        </text>
        <text transform={`translate(102 ${v - 22}) scale(${zoom})`} y={3.5}>
          Valve
        </text>
      </g>
    </>
  );
}

type Notes = { p: Pose; zoom: number };

function Bean() {
  return (
    <g
      transform="translate(-10 0) rotate(-35)"
      fill="none"
      stroke="currentColor"
    >
      <path d="M-9 .6C-9-3.6-5.2-6.3.2-6.3S9-3.5 9 .2 4.6 6.5-.3 6.5-9 4.2-9 .6Z" />
      <path d="M-8.8 1.2C-2-4.1 1.4 4.2 8.7-1.6" />
    </g>
  );
}

function Exploded({ p, zoom }: Notes) {
  const { x, y, scale } = p.view;
  const plate = y - (p.plate + 0.8) * scale,
    seal = y - (p.seal + 1.55) * scale,
    basket = y - (p.basket - 12) * scale;
  const [a, b] = camera(p.view)([hinge[0], hinge[1], hinge[2] + p.lift]);
  const radius = 48 * scale;
  const left = 158 + 45 * (zoom - 1);
  const angle = p.open;
  const onArc = (q: number, r = radius): Point => [
    a - r * Math.cos(q),
    b - r * Math.sin(q),
  ];
  const [u, v] = onArc(angle / 2, radius + 20 * zoom);
  return (
    <g opacity={p.parts}>
      <path
        data-plotter-role="leader"
        d={`M${x - plateRadius * scale} ${plate}l-19 -19H${left + 6}M${x + sealRadius * scale} ${seal}l18 -18H381M${x - 26.35 * scale} ${basket}l-22 22H${left + 6}`}
      />
      <g fill="currentColor" stroke="none" opacity={0.72}>
        <text
          transform={`translate(${left} ${plate - 19}) scale(${zoom})`}
          y={3.5}
          textAnchor="end"
        >
          Filter plate
        </text>
        <text transform={`translate(387 ${seal - 18}) scale(${zoom})`} y={3.5}>
          Gasket
        </text>
        <g transform={`translate(${left} ${basket + 22}) scale(${zoom})`}>
          <text x="-25" y={3.5} textAnchor="end">
            Funnel basket
          </text>
          <Bean />
        </g>
      </g>
      {p.angleNote > 0 && (
        <g opacity={p.angleNote}>
          <path
            d={`M${xy(onArc(0.13))}A${radius} ${radius} 0 0 1 ${xy(onArc(angle - 0.14))}`}
            data-plotter-role="dimension"
          />
          <text
            transform={`translate(${u} ${v}) scale(${zoom})`}
            y={3.5}
            fill="currentColor"
            stroke="none"
            textAnchor="middle"
            opacity={0.5}
          >
            {Math.round(angle / deg)}°
          </text>
        </g>
      )}
    </g>
  );
}

function Underside({ p, zoom }: Notes) {
  const project = camera(p.view);
  const { scale, roll = 0 } = p.view;
  const [cx, cy] = project([0, 0, p.lift + collarBase]);
  const [u, v] = project([0, 0, p.basket - basketDepth]);
  const x = cx - 35 * scale * Math.cos(roll),
    y = cy - 35 * scale * Math.sin(roll);
  return (
    <g opacity={p.socket}>
      <path
        data-plotter-role="leader"
        d={`M${x} ${y}l-24 -24H190M${u + 4} ${v + 4}l24 24H339`}
      />
      <g fill="currentColor" stroke="none" opacity={0.72}>
        <text
          transform={`translate(184 ${y - 24}) scale(${zoom})`}
          y={3.5}
          textAnchor="end"
        >
          Threaded collar
        </text>
        <text transform={`translate(345 ${v + 28}) scale(${zoom})`} y={3.5}>
          Funnel stem
        </text>
      </g>
    </g>
  );
}

function FilterAxis({ p }: { p: Pose }) {
  const { x, scale } = p.view;
  const mid = camera(p.view)([0, 0, p.plate])[1];
  const dx = p.spread * scale;
  const r = basketRadius * scale;
  return (
    <path
      data-plotter-role="centerline"
      d={`M${x - dx + plateRadius * scale + 8} ${mid}H${x - r - 8}M${x + r + 8} ${mid}H${x + dx - sealRadius * scale - 8}`}
    />
  );
}

function Filters({ p, zoom }: Notes) {
  const { x, scale, tilt } = p.view;
  const project = camera(p.view);
  const mid = project([0, 0, p.plate])[1];
  const plate = x - p.spread * scale,
    ring = x + p.spread * scale;
  const bottom = project([0, 0, p.basket - basketDepth])[1];
  const rim = project([0, 0, p.basket + 0.8])[1];
  const r = basketRadius * scale;
  const label = bottom + 40;
  return (
    <g opacity={p.detail}>
      {measure(
        "x",
        [
          [x - r, rim],
          [x + r, rim],
        ],
        rim - r - 30,
        basketRadius * 2,
        zoom,
      )}
      <FilterAxis p={p} />
      <path
        data-plotter-role="leader"
        d={`M${plate} ${mid + plateRadius * scale * Math.cos(tilt)}V${label - 11 * zoom}M${ring} ${mid + sealRadius * scale * Math.cos(tilt)}V${label - 11 * zoom}M${x} ${bottom}V${label - 11 * zoom}`}
      />
      <g opacity={0.72} fill="currentColor" stroke="none" textAnchor="middle">
        <text transform={`translate(${plate} ${label}) scale(${zoom})`} y={3.5}>
          Filter plate
        </text>
        <text transform={`translate(${x} ${label}) scale(${zoom})`} y={3.5}>
          Funnel basket
        </text>
        <text transform={`translate(${ring} ${label}) scale(${zoom})`} y={3.5}>
          Gasket
        </text>
      </g>
    </g>
  );
}

function Plan({ p, zoom }: Notes) {
  const { scale } = p.view;
  const [cx, cy] = camera(p.view)([0, 0, p.lift + chimneyHeight]);
  return (
    <g opacity={p.chimney}>
      <FilterAxis p={p} />
      <path
        d={`M${cx + 4 * scale} ${cy}l37 -37H410`}
        data-plotter-role="leader"
      />
      <text
        transform={`translate(416 ${cy - 37}) scale(${zoom})`}
        y={3.5}
        fill="currentColor"
        stroke="none"
        opacity={0.72}
      >
        Chimney
      </text>
    </g>
  );
}

export const labelZoom = (width: number) =>
  Math.min(1.6, Math.max(1, 504 / width));

export function Drawing({
  time = 0,
  zoom = 1,
}: {
  time?: number;
  zoom?: number;
}) {
  const p = pose(time);
  const wireframe = <Wireframe layers={model(p)} />;
  return (
    <g fontSize="11.5" fontWeight="400" strokeLinejoin="round">
      {p.profile > 0 && (
        <g opacity={p.profile}>
          <Profile zoom={zoom} />
        </g>
      )}
      {p.axis > 0 && (
        <g opacity={p.axis}>
          <path
            data-plotter-role="centerline"
            d={`M${p.view.x} ${p.view.y - (p.lift + 142) * p.view.scale}V${p.view.y + 12}`}
          />
        </g>
      )}
      {/* The site allows SVG overflow. Clip only during the camera push. */}
      {p.close > 0 ? (
        <svg aria-hidden="true" width={560} height={440} overflow="hidden">
          {wireframe}
        </svg>
      ) : (
        wireframe
      )}
      {p.parts > 0 && <Exploded p={p} zoom={zoom} />}
      {p.socket > 0 && <Underside p={p} zoom={zoom} />}
      {p.detail > 0 && <Filters p={p} zoom={zoom} />}
      {p.chimney > 0 && <Plan p={p} zoom={zoom} />}
    </g>
  );
}
