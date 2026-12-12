import { memo } from "react";
import { BlueprintDrawing } from "../blueprint-drawing";
import { callouts, dimension, framing } from "./callouts";
import { handoff, type Pose } from "./score";
import { tip, wings } from "./wings";

function Half() {
  return (
    <>
      {wings.map(({ primary, secondary, eyes }) => (
        <g key={eyes[0][0]}>
          <path data-plotter-role="primary" d={primary} />
          <g data-plotter-role="secondary">
            <path d={secondary} />
            {eyes.map(([x, y, r]) => (
              <circle key={x} cx={x} cy={y} r={r} />
            ))}
          </g>
          {eyes.map(([x, y, , r]) => (
            <circle
              key={x}
              cx={x}
              cy={y}
              r={r}
              fill="currentColor"
              stroke="none"
            />
          ))}
        </g>
      ))}
      {[208, 240].map((y) => (
        <g key={y}>
          <circle cx="19" cy={y} r="7" />
          <circle data-plotter-role="secondary" cx="19" cy={y} r="4.4" />
          <circle cx="19" cy={y} r="1.8" fill="currentColor" stroke="none" />
        </g>
      ))}
      <path d="M12 208H6M12 240H6M19 215V233M17 186Q12 176 5 173M5 163C19 141 24 113 69 92" />
      <circle cx="69" cy="92" r="3.2" fill="currentColor" stroke="none" />
    </>
  );
}

const Plan = memo(function Plan() {
  return (
    <g transform="translate(280 0)">
      <Half />
      <g transform="scale(-1 1)">
        <Half />
      </g>
      <path d="M-6 191Q0 184 6 191V253L3 310L0 323L-3 310L-6 253ZM0 176.2V188" />
      <circle cx="0" cy="169" r="7.2" />
      <circle cx="0" cy="223.5" r="4.3" />
      <path
        data-plotter-role="secondary"
        d="M-5.737 258H5.737M-5.332 265.7H5.332M-4.926 273.4H4.926M-4.521 281.1H4.521M-4.116 288.8H4.116M-3.711 296.5H3.711M-3.305 304.2H3.305M-6 199H6M-6 248H6"
      />
      <circle cx="0" cy="223.5" r="1.7" fill="currentColor" stroke="none" />
    </g>
  );
});

function Guides({ pose }: { pose: Pose }) {
  return (
    <g data-butterfly-guides="" fontSize="11">
      <g opacity={pose.t >= handoff ? 1 : pose.guides}>
        <path
          data-plotter-role="dimension"
          d="M54 32H263M297 32H506M50 36L58 28M502 36L510 28"
        />
        <text
          x="280"
          y="35.5"
          textAnchor="middle"
          opacity=".5"
          stroke="none"
          fill="currentColor"
        >
          {2 * tip[0]}
        </text>
      </g>
      <g opacity={pose.guides}>
        <path data-plotter-role="centerline" d="M280 53V151M280 332V392" />
        <path data-plotter-role="guide" d="M54 50V24M506 50V24" />
        <path data-plotter-role="leader" d="M299 247L306 381H341" />
        <text x="348" y="384.5" fill="currentColor" stroke="none" opacity=".72">
          Lower pivot
        </text>
      </g>
    </g>
  );
}

export function ButterflyDrawing({
  pose,
  width,
}: {
  pose: Pose;
  width: number;
}) {
  const layout = framing(width);
  const { zoom } = layout;
  const measure = dimension(pose, layout, width <= 500);
  return (
    <BlueprintDrawing roles>
      <g strokeLinejoin="round" fontSize="11.5" fontWeight="400">
        {(pose.guides > 0 || pose.t >= handoff) && <Guides pose={pose} />}
        {pose.flat && <Plan />}
        {callouts(pose, layout).map((row) => (
          <g key={row.id} opacity={row.opacity}>
            <path
              data-plotter-role="leader"
              d={`M${row.anchor}L${row.bend}L${row.target}`}
            />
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
                style={{
                  fontVariationSettings: '"GEOM" 0',
                  fontVariantNumeric: "tabular-nums",
                }}
              >
                {row.value}
              </text>
              {row.zero < 25 && (
                <path
                  data-plotter-role="guide"
                  d={`M0 ${row.zero}H${row.width}`}
                />
              )}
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
        {measure && (
          <g opacity={measure.opacity}>
            <path data-plotter-role="leader" d={measure.path} />
            <g
              transform={`translate(280 ${measure.y}) scale(${zoom})`}
              fill="currentColor"
              stroke="none"
            >
              <text x="-44" y="4" opacity={0.72 * measure.caption}>
                Tip span
              </text>
              <text
                x={measure.valueX}
                y="3.5"
                fontSize="11"
                opacity=".5"
                textAnchor="middle"
              >
                {measure.value}
              </text>
              <text x="38" y="3.5" opacity={0.5 * measure.caption}>
                u
              </text>
            </g>
          </g>
        )}
      </g>
    </BlueprintDrawing>
  );
}
