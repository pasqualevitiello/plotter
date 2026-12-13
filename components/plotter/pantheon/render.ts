import { ease, type Layers, sheet } from "../projection";
import { district } from "./district";
import { mosaic, plan } from "./plan";
import { portico } from "./portico";
import { rotunda } from "./rotunda";
import type { Pose } from "./score";

export function model(p: Pose) {
  const g = sheet(p);
  district(g, p);
  if (p.t < 20.82 || p.t > 24.14) {
    g.layer(1 - ease(p.t, 19.65, 20.82) + ease(p.t, 24.14, 25.32));
    portico(g, p);
    g.layer(1);
  }
  if (p.paper > 0) {
    if (!p.drum) mosaic(g, p.ground, 1, p.flatNotes > 0);
    g.trace(() => plan(g, p));
  }
  rotunda(g, p);
  return g.finish();
}

// Match the SVG stroke ownership by painting each opacity in one pass.
export function paint(
  ctx: CanvasRenderingContext2D,
  layers: Layers,
  ink: string,
  stroke = 1,
) {
  const s = ctx.canvas.width / 560;
  ctx.setTransform(s, 0, 0, s, 0, 0);
  ctx.clearRect(0, 0, 560, 440);
  ctx.lineWidth = stroke;
  ctx.lineJoin = "round";
  ctx.strokeStyle = ink;
  for (const [alpha, data] of layers) {
    ctx.beginPath();
    ctx.globalAlpha = alpha;
    let x: number | undefined, y: number | undefined;
    for (let i = 0; i < data.length; i += 4) {
      const u = data[i],
        v = data[i + 1];
      if (x !== u || y !== v) ctx.moveTo(u, v);
      x = data[i + 2];
      y = data[i + 3];
      ctx.lineTo(x, y);
    }
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
}
