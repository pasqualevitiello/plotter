import { type ComponentType, useEffect, useState } from "react";
import { BlueprintDrawing } from "./blueprint-drawing";
import { useMotionPlayback } from "./engineering-motion-preview";

type Props = {
  Drawing: ComponentType<{ time: number; zoom: number }>;
  duration: number;
  labelZoom: (width: number) => number;
};

export function ProjectedPreview({ Drawing, duration, labelZoom }: Props) {
  const { drawing, playing, reducedMotion } = useMotionPlayback();
  const [time, setTime] = useState(0);
  const [zoom, setZoom] = useState(1);

  useEffect(() => {
    if (!drawing.current) return;
    const observer = new ResizeObserver(([entry]) =>
      setZoom(labelZoom(entry.contentRect.width)),
    );
    observer.observe(drawing.current);
    return () => observer.disconnect();
  }, [drawing, labelZoom]);

  useEffect(() => {
    if (reducedMotion) setTime(0);
    if (!playing) return;
    let last: number | undefined;
    let frame: number;
    function tick(now: number) {
      const dt = (now - (last ?? now)) / 1000;
      last = now;
      setTime((t) => (t + dt) % duration);
      frame = requestAnimationFrame(tick);
    }
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [playing, reducedMotion, duration]);

  return (
    <div className="sheet-art" aria-hidden="true">
      <div className="sheet-art-inner select-none" ref={drawing}>
        <BlueprintDrawing roles>
          <Drawing time={reducedMotion ? 0 : time} zoom={zoom} />
        </BlueprintDrawing>
      </div>
    </div>
  );
}
