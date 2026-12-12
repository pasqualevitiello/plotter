"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { useMotionPlayback } from "../engineering-motion-preview";
import { VeiltailDrawing } from "./drawing";
import { model } from "./model";
import styles from "./preview.module.css";
import { paint } from "./render";
import { duration, score } from "./score";

export function Veiltail() {
  const { drawing, playing, reducedMotion } = useMotionPlayback();
  const canvas = useRef<HTMLCanvasElement>(null);
  const [width, setWidth] = useState(560);
  const [time, setTime] = useState(0);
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
    let frame: number;
    let last: number | undefined;
    function tick(now: number) {
      const dt = (now - (last ?? now)) / 1000;
      last = now;
      setTime((previous) => (previous + dt) % duration);
      frame = requestAnimationFrame(tick);
    }
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [playing, reducedMotion]);

  // Project once so the SVG leaders and canvas strokes share the same tips.
  const pose = score(reducedMotion ? 0 : time);
  const fish = pose.flat ? null : model(pose);
  const multiple = Math.max(28, Math.round((width * 2) / 28));
  useLayoutEffect(() => {
    if (!fish) return;
    const node = canvas.current;
    const ctx = node?.getContext("2d");
    if (!node || !ctx) return;
    paint(
      ctx,
      fish,
      getComputedStyle(node).color,
      width < 484 ? 560 / width : 1,
    );
  }, [fish, width]);

  return (
    <div className="sheet-art">
      <div
        ref={drawing}
        className={`sheet-art-inner select-none ${styles.drawing}`}
      >
        <div className={styles.frame}>
          <div className="relative" aria-hidden="true">
            <canvas
              ref={canvas}
              hidden={pose.flat}
              className="absolute inset-0 size-full text-foreground"
              width={28 * multiple}
              height={22 * multiple}
            />
            <VeiltailDrawing pose={pose} fish={fish} width={width} />
          </div>
        </div>
      </div>
    </div>
  );
}
