import { memo } from "react";
import { dimension } from "@/skills/plotter/assets/foundation/index.mjs";
import { BlueprintDrawing } from "../blueprint-drawing";
import { gauges, spanGauge } from "./labels";
import type { Fish } from "./model";
import { type Pose, settle } from "./score";
import {
  type Cubic,
  cheek,
  eye,
  fins,
  gill,
  gillR,
  hub,
  lobes,
  lower,
  mouth,
  nose,
  type Point,
  paddle,
  pivot,
  polar,
  radius,
  upper,
} from "./shape";

const xy = (p: Point) => p.map((n) => +n.toFixed(3)).join(" ");
const stroke = ([p, ...q]: Cubic) => `M${xy(p)}C${q.map(xy).join(" ")}`;
const arc = (center: Point, r: number, a: number, b: number) =>
  `M${xy(polar(center, r, a))}A${r} ${r} 0 0 1 ${xy(polar(center, r, b))}`;
const [a, b] = cheek;
const [{ tip: high }, { tip: low }] = lobes;
const body =
  [upper, lower, mouth, ...fins.flat(), ...paddle].map(stroke).join("") +
  arc(gill, gillR, a, b) +
  "M316 205V213M316 227V235";
const Plan = memo(function Plan() {
  return (
    <g data-plotter-role="primary">
      <path d={body} />
      {lobes.map(({ tip, rim, hem, inner, ray }) => (
        <g key={tip[1]}>
          <path d={stroke(rim) + stroke(hem)} />
          <path
            data-plotter-role="secondary"
            d={`${stroke(inner)}M${xy(ray[0])}L${xy(ray[1])}`}
          />
        </g>
      ))}
      <circle cx={pivot[0]} cy={pivot[1]} r={hub} />
      <circle cx={pivot[0]} cy={pivot[1]} r="2.6" />
      <circle cx={eye[0]} cy={eye[1]} r="9" />
      <circle cx={eye[0]} cy={eye[1]} r="3.8" />
    </g>
  );
});
const extensions = { gap: 8, overshoot: 8 };
const length = dimension({
  axis: "x",
  witnesses: [nose, [pivot[0], 281]],
  position: 372,
  extensions,
  label: {
    text: String(pivot[0] - nose[0]),
    anchor: [186, 375.5],
    clearance: { x: 169, y: 364, width: 34, height: 16 },
  },
});
const span = dimension({
  axis: "y",
  witnesses: [high, low],
  position: 514,
  extensions,
  label: {
    text: String(low[1] - high[1]),
    anchor: [514, 223.5],
    clearance: { x: 499, y: 210, width: 30, height: 20 },
  },
});
function Ruler({ measure }: { measure: typeof span }) {
  const { lineD, slashD, witnessD, label } = measure;
  return (
    <>
      <path data-plotter-role="guide" d={witnessD} />
      <path data-plotter-role="dimension" d={lineD + slashD} />
      <text
        x={label.anchor[0]}
        y={label.anchor[1]}
        fill="currentColor"
        stroke="none"
        textAnchor="middle"
        opacity=".5"
      >
        {label.text}
      </text>
    </>
  );
}
const axis =
  "M31 220H496M109 188V224M90 206H128M316 155V205M316 235V281" +
  arc(pivot, radius, -1.13, 1.13);
const cross = ([x, y]: Point) => `M${x - 5} ${y}h10M${x} ${y - 5}v10`;
const marks =
  "M98 214V226" +
  arc(gill, gillR, b, b + 0.44) +
  arc(gill, gillR, a - 0.44, a) +
  cross(high) +
  cross(low);
const angle = -1.13 + 19 / radius;
const elbow = polar(pivot, (pivot[1] - 53) / -Math.sin(angle), angle);
function Construction({ pose }: { pose: Pose }) {
  return (
    <>
      <g data-veiltail-guides="" fontSize="11">
        <g opacity={pose.guides}>
          <Ruler measure={length} />
          <path
            data-plotter-role="leader"
            d={`M${xy(polar(pivot, radius, angle))}L${xy(elbow)}h23M${xy(polar(gill, gillR, a + 0.36))}L111 118H88`}
          />
          <text
            x={elbow[0] + 30}
            y="56.5"
            stroke="none"
            fill="currentColor"
            opacity=".5"
          >
            R{radius}
          </text>
          <text
            x="81"
            y="121.5"
            stroke="none"
            fill="currentColor"
            opacity=".72"
            textAnchor="end"
          >
            Gill cover
          </text>
        </g>
        <g opacity={pose.t >= settle ? 1 : pose.guides}>
          <Ruler measure={span} />
        </g>
      </g>
      <g opacity={pose.axes}>
        <path data-plotter-role="centerline" d={axis} />
        <path data-plotter-role="guide" d={marks} />
      </g>
    </>
  );
}

const digits = {
  fontVariationSettings: '"GEOM" 0',
  fontVariantNumeric: "tabular-nums",
};
export function VeiltailDrawing({
  pose,
  fish,
  width,
}: {
  pose: Pose;
  fish: Fish | null;
  width: number;
}) {
  const zoom = Math.max(1, Math.min(1.7, 504 / width));
  const reading = fish && spanGauge(pose, fish, zoom);
  return (
    <BlueprintDrawing roles>
      <g strokeLinejoin="round" fontSize="11.5" fontWeight="400">
        {(pose.flat || pose.axes > 0 || pose.guides > 0) && (
          <Construction pose={pose} />
        )}
        {pose.flat && <Plan />}
        {fish &&
          gauges(pose, fish, zoom).map((row) => (
            <g key={row.id} opacity={row.opacity}>
              <path d={row.leader} data-plotter-role="leader" />
              <g transform={`translate(${row.x} ${row.y}) scale(${zoom})`}>
                <text fill="currentColor" stroke="none" opacity=".72">
                  {row.name}
                </text>
                <text
                  fill="currentColor"
                  stroke="none"
                  x={row.width}
                  textAnchor="end"
                  opacity=".5"
                  style={digits}
                >
                  {row.value}
                </text>
                <path data-plotter-role="guide" d={`M0 17H${row.width}`} />
                <path data-plotter-role="secondary" d={row.trace} />
                <circle
                  cx={row.width}
                  cy={row.end}
                  r="1.65"
                  fill="currentColor"
                  stroke="none"
                  opacity=".72"
                />
              </g>
            </g>
          ))}
        {reading && (
          <g opacity={reading.opacity}>
            <path data-plotter-role="dimension" d={reading.extension} />
            <g opacity={reading.close}>
              <path data-plotter-role="guide" d={reading.witness} />
              <path data-plotter-role="dimension" d={reading.ticks} />
            </g>
            <path
              data-plotter-role="leader"
              style={{ opacity: 0.32 - 0.18 * reading.close }}
              d={reading.path}
            />
            <g
              textAnchor="middle"
              fill="currentColor"
              stroke="none"
              transform={`translate(${reading.x} ${reading.y}) scale(${zoom})`}
            >
              <text opacity={0.72 * reading.label} y="-8">
                Tip span
              </text>
              <text
                style={digits}
                opacity=".5"
                fontSize="11"
                y={3.5 + reading.label * 6}
              >
                {reading.value}
              </text>
            </g>
          </g>
        )}
      </g>
    </BlueprintDrawing>
  );
}
