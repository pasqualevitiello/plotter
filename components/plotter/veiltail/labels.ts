import { type Fish, tailFlex } from "./model";
import { between, duration, ease, type Pose, score, settle } from "./score";
import { mix } from "./shape";

// A two-second history is indexed by model time, independent of clock
// speed or the frequency of rendered frames.
const hz = 32;
const samples = Array.from({ length: duration * hz + 1 }, (_, i) =>
  score(i / hz),
);
const history = {
  bank: samples.map((p) => p.bank),
  sweep: samples.map(tailFlex),
};
const round = (n: number) => +n.toFixed(2);
const xy = (p: number[]) => p.slice(0, 2).map(round).join(" ");
type Signal = keyof typeof history;
function trace(key: Signal, t: number, v: number, width: number) {
  const y = (a: number) => round(17 - a * (key === "bank" ? 0.34 : 0.145));
  let path = "";
  for (let i = 0; i < 64; i++) {
    const index = Math.max(0, (t - 2) * hz + i);
    const j = Math.floor(index),
      values = history[key];
    const value = mix(values[j], values[j + 1], index - j);
    path += `${(i ? "L" : "M") + round((i * width) / 64)} ${y(value)}`;
  }
  return { trace: `${path}L${width} ${y(v)}`, end: y(v) };
}
export function gauges(p: Pose, m: Fish, zoom = 1) {
  const { t } = p;
  const reverse = t > 5.4;
  const rows: (ReturnType<typeof trace> & {
    id: Signal;
    x: number;
    y: number;
    width: number;
    zoom: number;
    opacity: number;
    leader: string;
    name: string;
    value: string;
  })[] = [];
  function add(
    id: Signal,
    side: number,
    y: number,
    start: number,
    end: number,
  ) {
    const opacity = between(t, start, start + 0.38, end - 0.36, end);
    if (!opacity) return;
    const width = id === "bank" ? 74 : 89,
      isLeft = side < 0;
    const x = isLeft ? 29 : 531 - width * zoom;
    const anchor = m.landmarks[id];
    const tx = x + (isLeft ? width * zoom + 9 : -9),
      ty = y - 3.5 * zoom;
    const elbow =
      tx - side * Math.max(20, Math.min(51, Math.abs(anchor[0] - tx) * 0.38));
    const leader = `M${xy(anchor)}L${xy([elbow, ty])}H${round(tx)}`;
    const v = id === "bank" ? p.bank : m.sweep;
    rows.push({
      id,
      x,
      y,
      width,
      zoom,
      opacity,
      leader,
      name: id === "bank" ? "Bank" : "Tail flex",
      value: `${Math.round(v)}°`.replace("-", "−"),
      ...trace(id, t, v, width),
    });
  }
  const pad = (zoom - 1) * 65;
  if (!reverse) {
    add("bank", -1, 67 - pad, 2.38, 4.87);
    add("sweep", 1, 387 + pad, 1.76, 5.25);
  } else {
    add("sweep", -1, 397 + pad, 5.87, 8.52);
    add("bank", 1, 59 - pad, 6.11, 9.33);
    add("sweep", -1, 388 + pad, 9.43, 11.44);
    add("bank", -1, 56 - pad, 11.43, 13.85);
  }
  return rows;
}
// A straight tip-to-tip distance in the model. The two leaders turn
// into the original dimension witnesses as the elevation is restored.
export function spanGauge(p: Pose, m: Fish, zoom = 1) {
  if (p.t < 11.38 || p.flat) return null;
  const close = ease(p.t, 14.23, settle),
    label = 1 - ease(p.t, 14.03, 14.55);
  const opacity =
    ease(p.t, 11.38, 11.89) * (zoom > 1 ? 1 - ease(p.t, 14.28, 14.92) : 1);
  const x = mix(503, 514, close),
    y = mix(
      (m.landmarks.span[1] + m.landmarks.sweep[1]) / 2,
      220,
      0.72 + 0.28 * close,
    );
  let path = "",
    ticks = "",
    witness = "",
    extension = "";
  for (const s of [-1, 1]) {
    const [ax, ay] = s === -1 ? m.landmarks.span : m.landmarks.sweep;
    const mid = y + s * mix(27 * zoom, 10, close);
    const outer = mix(mid, ay, close);
    path += `M${xy([ax + 8, ay])}L${xy([x, outer])}`;
    extension += `M${xy([x, outer])}V${round(mid)}`;
    ticks += `M${xy([x - 4, outer + 4])}l8 -8`;
    witness += `M${xy([x, outer])}h8`;
  }
  return {
    x,
    y,
    path,
    extension,
    ticks,
    witness,
    label,
    close,
    opacity,
    value: Math.round(m.span),
    zoom,
  };
}
