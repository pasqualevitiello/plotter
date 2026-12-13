import { test } from "bun:test";
import { strict as assert } from "node:assert";
import { camera, deg, fine, guide, ink, pi } from "../projection";
import { radius } from "./plan";
import { model } from "./render";
import { rims } from "./rotunda";
import { duration, pose } from "./score";

test("the plan closes the loop and the first tilt raises the whole site", () => {
  assert.deepEqual(model(pose(duration)), model(pose(0)));
  const first = Array.from({ length: 31 }, (_, i) => pose(i / 30)).find(
    (p) => p.tilt > 0,
  );
  assert.ok(first && first.drum > 0 && first.town > 0);
  assert.ok(first.columns.every((h) => h > 0));
});

test("in section the floor-to-crown height equals the internal diameter", () => {
  const p = pose(23.34);
  assert.equal(p.tilt, pi / 2);
  assert.equal(p.cut, pi);
  assert.equal(p.sphere, 1);
  const project = camera(p);
  const height =
    project([0, 0, p.ground])[1] - project([0, 0, p.ground + 2 * radius])[1];
  assert.ok(Math.abs(height - 2 * radius * p.scale) < 1e-5);
});

// Check both ends of each visible arc after clipping. Only the outer
// wall should carry a third stroke through a join during the turn.
test("each bright dome arc meets its faint continuation at the moving tangent", () => {
  for (let frame = 12 * 30; frame <= 18 * 30; frame++) {
    const p = pose(frame / 30);
    const layers = new Map(model(p));
    for (const [index, [r, h]] of rims.entries()) {
      const y = p.y - p.scale * Math.sin(p.tilt) * (p.ground + h);
      for (const side of [-1, 1]) {
        const x = p.x + side * r * p.scale;
        const where = `Rim ${index}, side ${side}, time ${p.t}s`;
        for (const alpha of [ink, index === 0 ? fine : guide]) {
          const coords = layers.get(alpha);
          assert.ok(coords, where);
          const directions = [];
          for (let i = 0; i < coords.length; i += 2) {
            if (Math.hypot(coords[i] - x, coords[i + 1] - y) > 1e-5) continue;
            const other = i % 4 === 0 ? i + 2 : i - 2;
            const dx = coords[other] - x,
              dy = coords[other + 1] - y;
            assert.ok(
              Math.abs(dx) <= Math.abs(dy) * Math.tan(0.05 * deg),
              where,
            );
            directions.push(Math.sign(dy));
          }
          const expected = alpha !== ink ? [1] : index === 0 ? [-1, 1] : [-1];
          assert.deepEqual(directions.sort(), expected, where);
        }
      }
    }
  }
});
