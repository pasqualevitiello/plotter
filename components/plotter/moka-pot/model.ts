import { sheet } from "../projection";
import { collector, lid } from "./collector";
import { boiler, funnel, gasket, screen } from "./hardware";
import type { Pose } from "./score";

export function model(p: Pose) {
  const g = sheet(p.view);
  boiler(g);
  funnel(g, p.basket);
  const dx = p.spread * Math.cos(p.view.yaw),
    dy = -p.spread * Math.sin(p.view.yaw);
  gasket(g, p.seal, [dx, dy, 0]);
  screen(g, p.plate, [-dx, -dy, 0]);
  collector(g, p.lift);
  lid(g, p.lift, p.open);
  return g.finish();
}
