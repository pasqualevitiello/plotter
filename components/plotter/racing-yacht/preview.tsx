"use client";

import { ProjectedPreview } from "../projected-preview";
import { Drawing, labelZoom } from "./drawing";
import { duration } from "./score";

export function RacingYacht() {
  return (
    <ProjectedPreview
      Drawing={Drawing}
      duration={duration}
      labelZoom={labelZoom}
    />
  );
}
