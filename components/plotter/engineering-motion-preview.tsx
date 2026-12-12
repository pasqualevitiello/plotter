"use client";

import { type ReactNode, useEffect, useRef, useState } from "react";
import { useMediaQuery } from "@/hooks/use-media-query";
import styles from "./engineering-motion-preview.module.css";

// Native SVG timelines and computed frames share the same visibility rules.
export function useMotionPlayback() {
  const drawing = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(false);
  const reducedMotion = useMediaQuery("(prefers-reduced-motion: reduce)");

  useEffect(() => {
    if (!drawing.current) return;
    let inView = false;
    const sync = () => setVisible(inView && !document.hidden);
    const observer = new IntersectionObserver(([entry]) => {
      inView = entry.isIntersecting;
      sync();
    });
    observer.observe(drawing.current);
    document.addEventListener("visibilitychange", sync);
    return () => {
      observer.disconnect();
      document.removeEventListener("visibilitychange", sync);
    };
  }, []);

  return { drawing, reducedMotion, playing: visible && !reducedMotion };
}

export function EngineeringMotionPreview({
  animated,
  children,
}: {
  animated: ReactNode;
  children: ReactNode;
}) {
  const { drawing, reducedMotion, playing } = useMotionPlayback();
  const animation = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const svg = animation.current?.querySelector("svg");
    if (!svg) return;
    if (playing) svg.unpauseAnimations();
    else svg.pauseAnimations();
  }, [playing]);

  return (
    <div className="sheet-art">
      <div
        className={`sheet-art-inner relative select-none ${styles.drawing}`}
        data-live={!reducedMotion || undefined}
        ref={drawing}
      >
        <div className={`pointer-events-none ${styles.original}`}>
          {children}
        </div>
        <div
          className={`pointer-events-none absolute inset-0 ${styles.animation}`}
          ref={animation}
        >
          {animated}
        </div>
      </div>
    </div>
  );
}
