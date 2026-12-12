import { type Fish, type Stroke, triangles, type Vec3 } from "./model";
import { ease } from "./score";

// A depth-only pass over the body. It does not paint a background.
// The gauge and fins stay transparent, even on a patterned host.
const width = 560,
  height = 440;
const depth = new Float32Array(width * height);
function raster(grid: Vec3[]) {
  depth.fill(-1e6);
  for (const [a, b, c] of triangles) {
    const [x, y, z] = grid[a],
      [i, j, k] = grid[b],
      [m, n, o] = grid[c];
    const l = Math.max(0, Math.ceil(Math.min(x, i, m))),
      r = Math.min(width - 1, Math.floor(Math.max(x, i, m)));
    const t = Math.max(0, Math.ceil(Math.min(y, j, n))),
      d = Math.min(height - 1, Math.floor(Math.max(y, j, n)));
    if (l > r || t > d) continue;
    const ux = i - x,
      uy = j - y,
      vx = m - x,
      vy = n - y,
      det = ux * vy - uy * vx;
    if (Math.abs(det) < 0.00001) continue;
    for (let py = t; py <= d; py++) {
      for (let px = l; px <= r; px++) {
        const u = ((px - x) * vy - (py - y) * vx) / det,
          v = (ux * (py - y) - uy * (px - x)) / det;
        if (u < 0 || v < 0 || u + v > 1) continue;
        const cell = py * width + px;
        depth[cell] = Math.max(depth[cell], z + (k - z) * u + (o - z) * v);
      }
    }
  }
}
function obscured([x, y, z]: Vec3) {
  const index = Math.round(y) * width + Math.round(x);
  return ease(depth[index] - z, 3.8, 12);
}
export function paint(
  ctx: CanvasRenderingContext2D,
  geometry: Fish,
  ink: string,
  stroke = 1,
) {
  const scale = ctx.canvas.width / width;
  ctx.setTransform(scale, 0, 0, scale, 0, 0);
  ctx.clearRect(0, 0, width, height);
  ctx.lineWidth = stroke;
  ctx.strokeStyle = ink;
  ctx.lineCap = ctx.lineJoin = "round";
  raster(geometry.grid);
  // Batch related lines by opacity to keep shared endpoints single.
  const groups = new Map<number, Path2D>();
  const add = (a: Vec3, b: Vec3, alpha: number) => {
    if (alpha < 0.015) return;
    const v = Math.round(alpha * 100) / 100;
    let path = groups.get(v);
    if (!path) {
      path = new Path2D();
      groups.set(v, path);
    }
    path.moveTo(a[0], a[1]);
    path.lineTo(b[0], b[1]);
  };
  for (const [a, b] of geometry.silhouette) add(a, b, 1);
  const drawLine = ({ points, alpha, hidden }: Stroke) => {
    let a = points[0],
      oa = obscured(a);
    for (let i = 1; i < points.length; i++) {
      const b = points[i],
        ob = obscured(b);
      add(
        a,
        b,
        alpha +
          (Math.min(hidden, alpha) - alpha) *
            (oa + ob) *
            0.5 *
            (hidden === 0 ? 1 : geometry.live),
      );
      a = b;
      oa = ob;
    }
  };
  const flush = () => {
    for (const [alpha, path] of groups) {
      ctx.globalAlpha = alpha;
      ctx.stroke(path);
    }
    groups.clear();
  };
  for (const l of geometry.lines) drawLine(l);
  flush();
  // Trim through-lines at a near pectoral fin, leaving the sheet transparent.
  for (const { outline, rib, opacity } of geometry.paddlesInView) {
    const near = 1 - obscured(outline[0]);
    if (near > 0.01) {
      ctx.beginPath();
      ctx.moveTo(outline[0][0], outline[0][1]);
      for (const v of outline) ctx.lineTo(v[0], v[1]);
      ctx.globalCompositeOperation = "destination-out";
      ctx.globalAlpha = near * geometry.live * 0.92;
      ctx.fill();
      ctx.globalCompositeOperation = "source-over";
    }
    drawLine({ points: outline, alpha: opacity, hidden: 0 });
    drawLine({ points: rib, alpha: 0.32 * geometry.live, hidden: 0 });
    flush();
  }
  ctx.globalAlpha = 1;
}
