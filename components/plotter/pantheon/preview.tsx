"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { BlueprintDrawing } from "../blueprint-drawing";
import { useMotionPlayback } from "../engineering-motion-preview";
import { round } from "../projection";
import { Annotations } from "./annotations";
import { model, paint } from "./render";
import { duration, pose } from "./score";

// The SVG plan is visible before hydration, at the loop seam, and
// whenever motion or a canvas context is unavailable.
const plan = model(pose(0)).map(([opacity, coords]) => {
  let d = "";
  let x: number | undefined, y: number | undefined;
  for (let i = 0; i < coords.length; i += 4) {
    const u = round(coords[i]),
      v = round(coords[i + 1]);
    if (x !== u || y !== v) d += `M${u} ${v}`;
    x = round(coords[i + 2]);
    y = round(coords[i + 3]);
    d += `L${x} ${y}`;
  }
  return <path key={opacity} opacity={opacity} d={d} />;
});

export function Pantheon() {
  const { drawing, playing, reducedMotion } = useMotionPlayback();
  const canvas = useRef<HTMLCanvasElement>(null);
  const [time, setTime] = useState(0);
  const [width, setWidth] = useState(560);

  useEffect(() => {
    const node = drawing.current;
    if (!node) return;
    const observer = new ResizeObserver(([entry]) => {
      if (entry.contentRect.width > 0) setWidth(entry.contentRect.width);
    });
    observer.observe(node);
    return () => observer.disconnect();
  }, [drawing]);

  useEffect(() => {
    if (reducedMotion) setTime(0);
    if (!playing || !canvas.current?.getContext("2d")) return;
    let last: number | undefined;
    let frame: number;
    function tick(now: number) {
      const seconds = (now - (last ?? now)) / 1000;
      last = now;
      setTime((t) => (t + seconds) % duration);
      frame = requestAnimationFrame(tick);
    }
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [playing, reducedMotion]);

  // A single camera pose drives both layers. Paint before the browser
  // presents the SVG leaders, including when a paused view is resized.
  const p = pose(reducedMotion ? 0 : time);
  const flat = p.tilt === 0;
  const multiple = Math.max(28, Math.round((width * 2) / 28));
  const zoom = Math.min(1.55, Math.max(1, 504 / width));
  useLayoutEffect(() => {
    if (flat) return;
    const node = canvas.current;
    const ctx = node?.getContext("2d");
    if (node && ctx) paint(ctx, model(p), getComputedStyle(node).color);
  }, [flat, p]);

  return (
    <div className="sheet-art" aria-hidden="true">
      <div
        className="sheet-art-inner relative select-none [&>svg]:relative"
        ref={drawing}
      >
        <canvas
          ref={canvas}
          hidden={flat}
          className="absolute inset-0 size-full text-foreground"
          width={28 * multiple}
          height={22 * multiple}
        />
        <BlueprintDrawing roles>
          <g strokeLinejoin="round">
            {flat && plan}
            <Annotations p={p} zoom={zoom} />
          </g>
        </BlueprintDrawing>
      </div>
    </div>
  );
}
