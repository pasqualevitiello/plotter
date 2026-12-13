import { test } from "bun:test";
import { strict as assert } from "node:assert";
import { camera, rect } from "../projection";
import { model, tower } from "./model";
import { duration, front, orbitRadius, pose } from "./score";

const half = tower.span / 2;
const feet = rect(-half, -half, half, half, 0);

test("the elevation superposes the front and back piers at the dimension witnesses", () => {
  const project = camera(front);
  const corners = feet.map(project);
  assert.deepEqual(corners[0].slice(0, 2), corners[3].slice(0, 2));
  assert.deepEqual(corners[1].slice(0, 2), corners[2].slice(0, 2));
  const width = (corners[1][0] - corners[0][0]) / front.scale;
  const height = (front.y - project([0, 0, tower.tip])[1]) / front.scale;
  assert.ok(Math.abs(width - 125) < 1e-8);
  assert.ok(Math.abs(height - 330) < 1e-8);
});

test("in plan the four feet lie on the dial and the mast projects to its centre", () => {
  const { view } = pose(14);
  const project = camera(view);
  assert.equal(view.tilt, 0);
  assert.deepEqual(project([0, 0, tower.tip]).slice(0, 2), [view.x, view.y]);
  for (const [x, y] of feet.map(project)) {
    const radius = Math.hypot(x - view.x, y - view.y) / view.scale;
    assert.ok(Math.abs(radius - orbitRadius) < 1e-8);
  }
});

test("one continuous turn closes on the original drawing without cropping the tower", () => {
  let last = 0;
  for (let i = 0; i <= duration * 10; i++) {
    const p = pose(i / 10);
    assert.ok(p.turn >= last && p.turn - last < 2.1);
    last = p.turn;
    for (const [, segments] of model(p.view)) {
      for (let j = 0; j < segments.length; j += 2) {
        const x = segments[j],
          y = segments[j + 1];
        assert.ok(x >= 16 && x <= 544 && y >= 16 && y <= 424);
      }
    }
  }
  assert.equal(last, 360);
  assert.deepEqual(model(pose(duration).view), model(front));
});
