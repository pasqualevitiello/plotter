import type { ReactNode } from "react";
import {
  dimension,
  type Point,
} from "../../skills/plotter/assets/foundation/index.mjs";
import { BlueprintDrawing } from "./blueprint-drawing";
import {
  center,
  chordCount,
  fixedAngle,
  line,
  orbit,
  pair,
  polar,
  radius,
  roller,
  rose,
  round,
  slider,
  tau,
  trackAngles,
  trackStep,
} from "./one-circle-geometry";
import { silkFrame, silkPeriod, silkPose } from "./silk-lift";

export type CircleStudy = "silk" | "rose" | "wheel";
const [x, y] = center;
const pinStep = tau / chordCount;
const radial = (angle: number, from: number, to: number) =>
  line(polar(angle, from), polar(angle, to));
const ticks = Array.from({ length: chordCount - 1 }, (_, i) =>
  radial(fixedAngle + (i + 1) * pinStep, radius + 3, radius + 7),
).join("");
// Leave the horizontal rail to the ringed point and clear the shared center.
const rails = trackAngles
  .slice(1)
  .map((a) => radial(a, -radius - 6, -7) + radial(a, 7, radius + 6))
  .join("");
const diameter = dimension({
  axis: "x",
  witnesses: [
    [x - radius, y],
    [x + radius, y],
  ],
  position: 411,
  extensions: { gap: 8, overshoot: 8 },
  label: {
    text: String(2 * radius),
    anchor: [x, 414.5],
    clearance: { x: x - 18, y: 403, width: 36, height: 16 },
  },
});

function Callout({
  angle,
  distance = radius,
  children,
}: {
  angle: number;
  distance?: number;
  children: ReactNode;
}) {
  const elbow = polar(angle, radius + 35);
  const direction = Math.sign(elbow[0] - x);
  const end = elbow[0] + direction * 38;
  return (
    <>
      <path
        data-plotter-role="leader"
        d={`M${pair(polar(angle, distance))}L${pair(elbow)}H${round(end)}`}
      />
      <text
        fill="currentColor"
        stroke="none"
        opacity="0.72"
        textAnchor={direction < 0 ? "end" : "start"}
        x={round(end + direction * 8)}
        y={round(elbow[1] + 3.5)}
      >
        {children}
      </text>
    </>
  );
}

function Pitch({ start, step }: { start: number; step: number }) {
  const r = radius + 22;
  const [tx, ty] = polar(start + step / 2, r + 19);
  const arc = `M${pair(polar(start, r))}A${r} ${r} 0 0 1 ${pair(polar(start + step, r))}`;
  return (
    <>
      <path
        data-plotter-role="dimension"
        d={
          arc +
          radial(start, radius + 8, r + 7) +
          radial(start + step, radius + 8, r + 7)
        }
      />
      <text
        fill="currentColor"
        stroke="none"
        opacity="0.5"
        x={round(tx)}
        y={round(ty + 3.5)}
      >
        {round((step * 360) / tau)}°
      </text>
    </>
  );
}

function Guides({ study }: { study: CircleStudy }) {
  const reach = study === "silk" ? radius + 18 : 24;
  return (
    <g data-circle-guides="" fontSize="11" fontWeight="400">
      {study !== "wheel" && (
        <>
          <path
            data-plotter-role="centerline"
            d={[0, 1, 2, 3]
              .map((i) => radial((tau * i) / 4, 6, reach))
              .join("")}
          />
          <circle data-plotter-role="secondary" cx={x} cy={y} r={2.5} />
        </>
      )}
      {study === "silk" && (
        <>
          <path data-plotter-role="secondary" d={ticks} />
          <Callout angle={fixedAngle}>Fixed pin</Callout>
          <Pitch start={fixedAngle + 24 * pinStep} step={pinStep} />
        </>
      )}
      {study === "rose" && (
        <>
          <circle data-plotter-role="centerline" cx={x} cy={y} r={orbit} />
          <Callout angle={fixedAngle}>Fixed rim</Callout>
          <Callout angle={-0.74} distance={orbit}>
            Hub orbit
          </Callout>
        </>
      )}
      {study === "wheel" && (
        <>
          <Pitch start={-4 * trackStep} step={trackStep} />
          <Callout angle={fixedAngle}>Travel limit</Callout>
        </>
      )}
      <path data-plotter-role="guide" d={diameter.witnessD} />
      <path
        data-plotter-role="dimension"
        d={diameter.lineD + diameter.slashD}
      />
      <text
        fill="currentColor"
        stroke="none"
        textAnchor="middle"
        opacity="0.5"
        x={diameter.label.anchor[0]}
        y={diameter.label.anchor[1]}
      >
        {diameter.label.text}
      </text>
    </g>
  );
}

function dot([cx, cy]: Point, r: number, key?: number) {
  return (
    <circle
      key={key}
      cx={round(cx)}
      cy={round(cy)}
      fill="currentColor"
      stroke="none"
      r={r}
    />
  );
}

export function OneCircleDrawing({
  study,
  children,
}: {
  study: CircleStudy;
  children: ReactNode;
}) {
  return (
    <BlueprintDrawing roles>
      <g strokeLinejoin="round">
        {study !== "silk" && (
          <>
            <Guides study={study} />
            <circle data-plotter-role="secondary" cx={x} cy={y} r={radius} />
          </>
        )}
        {study === "wheel" && (
          <>
            <path data-plotter-role="centerline" d={rails} />
            <path
              data-plotter-role="secondary"
              d={radial(0, -radius - 10, radius + 10)}
            />
          </>
        )}
        {children}
      </g>
    </BlueprintDrawing>
  );
}

export function CircleMarks({
  study,
  phase,
  reveal,
}: {
  study: CircleStudy;
  phase: number;
  reveal: number;
}) {
  if (study === "silk") {
    const pose = silkPose(phase * silkPeriod);
    const { lower, upper, threads, pin, tip } = silkFrame(pose);
    return (
      <>
        {pose.guides > 0 && (
          <g opacity={pose.guides}>
            <Guides study={study} />
          </g>
        )}
        <g transform={`rotate(${pose.roll} ${x} ${y})`}>
          <g data-plotter-role="secondary">
            <ellipse {...lower} />
            {upper && <ellipse {...upper} />}
          </g>
          <path data-plotter-role="primary" d={threads} />
          {dot(pin, 3.2)}
          {dot(tip, 4.2)}
        </g>
      </>
    );
  }
  if (study === "rose") {
    const { hub, tip, contact, ink, guide } = rose(phase);
    return (
      <>
        <path data-plotter-role="guide" d={guide} />
        <path data-plotter-role="primary" d={ink} />
        <circle
          data-plotter-role="secondary"
          cx={round(hub[0])}
          cy={round(hub[1])}
          r={roller}
        />
        <path data-plotter-role="primary" d={line(hub, tip)} />
        {dot(contact, 2.4)}
        {dot(hub, 2.6)}
        {dot(tip, 4.5)}
      </>
    );
  }
  const tip = slider(0, phase * tau);
  const count = 1 + Math.floor(reveal * (trackAngles.length - 1));
  return (
    <>
      {trackAngles
        .slice(0, count)
        .map((angle) => dot(slider(angle, phase * tau), 4.4, angle))}
      <circle
        data-plotter-role="primary"
        cx={round(tip[0])}
        cy={round(tip[1])}
        r={8}
      />
    </>
  );
}
