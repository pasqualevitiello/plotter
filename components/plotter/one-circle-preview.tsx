"use client";

import { useEffect, useState } from "react";
import { useMotionPlayback } from "./engineering-motion-preview";
import styles from "./engineering-motion-preview.module.css";
import {
  CircleMarks,
  type CircleStudy,
  OneCircleDrawing,
} from "./one-circle-drawing";

// Phases are fractions of a loop. The initial sweep introduces the fixed
// pins or sliding points once, without interrupting subsequent cycles.
const timing = {
  iris: { period: 10, start: 0.12, still: 0.174, sweep: 1.65 },
  rose: { period: 52.8, start: 0.364, still: 0.5, sweep: 0 },
  wheel: { period: 6, start: 0.88, still: 0.88, sweep: 0.9 },
};

function Timeline({
  study,
  playing,
  reducedMotion,
}: {
  study: CircleStudy;
  playing: boolean;
  reducedMotion: boolean;
}) {
  const [elapsed, setElapsed] = useState<number | null>(null);
  useEffect(() => {
    if (!playing) return;
    let last: number | undefined;
    let frame: number;
    function tick(now: number) {
      const seconds = (now - (last ?? now)) / 1000;
      last = now;
      setElapsed((previous) => (previous ?? 0) + seconds);
      frame = requestAnimationFrame(tick);
    }
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [playing]);

  const { period, start, still, sweep } = timing[study];
  if (reducedMotion || elapsed === null)
    return <CircleMarks study={study} phase={still} reveal={1} />;
  return (
    <CircleMarks
      study={study}
      phase={(start + elapsed / period) % 1}
      reveal={sweep ? Math.min(1, elapsed / sweep) : 1}
    />
  );
}

export function OneCirclePreview({ study }: { study: CircleStudy }) {
  const { drawing, playing, reducedMotion } = useMotionPlayback();
  return (
    <div className="sheet-art">
      <div
        ref={drawing}
        className={`sheet-art-inner select-none ${styles.drawing}`}
        data-one-circle=""
      >
        <OneCircleDrawing study={study}>
          <Timeline
            study={study}
            playing={playing}
            reducedMotion={reducedMotion}
          />
        </OneCircleDrawing>
      </div>
    </div>
  );
}
