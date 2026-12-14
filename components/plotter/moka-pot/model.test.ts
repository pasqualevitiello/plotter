import { test } from "bun:test";
import { strict as assert } from "node:assert";
import { camera, pi, sheet } from "../projection";
import { collarBase, collector, lid } from "./collector";
import {
  basketDepth,
  basketRadius,
  boiler,
  neck,
  sealRadius,
} from "./hardware";
import { model } from "./model";
import { duration, front, pose } from "./score";

test("the basket clears the neck and the lid opens in profile before the orbit", () => {
  const lifted = pose(3.5);
  assert.ok(lifted.basket - basketDepth > neck);
  assert.ok(lifted.seal > lifted.basket + 0.8);
  assert.ok(lifted.plate > lifted.seal + 3.1);
  assert.ok(lifted.plate + 2.6 < lifted.lift + collarBase);
  assert.equal(lifted.open, 0);
  const opened = pose(5.2);
  assert.ok(opened.open > pi / 2);
  assert.equal(opened.parts, 1);
  for (let i = 0; i <= 5.75 * 60; i++) {
    const p = pose(i / 60);
    assert.ok(p.view.yaw === front.yaw);
    assert.equal(p.view.tilt, front.tilt);
    assert.equal(p.view.roll, 0);
    assert.equal(p.spread, 0);
  }
});

test("the camera rests below, at the filters, above and at the assembled pot", () => {
  for (const [a, b] of [
    [7.4, 7.9],
    [10.1, 11.35],
    [13.6, 14.5],
    [18.94, 19.22],
  ]) {
    assert.deepEqual(pose(a), pose(b));
  }
  assert.ok(pose(7.5).view.tilt > pi / 2);
  assert.ok(pose(14).view.tilt < pi / 8);
  const joined = pose(19);
  assert.equal(joined.lift, 0);
  assert.ok(joined.open > pi / 2);
});

test("the close-up fills the frame with three separate parts", () => {
  const p = pose(10.5);
  assert.equal(p.detail, 1);
  assert.ok(p.view.scale > front.scale);
  assert.equal(p.plate, p.seal);
  assert.ok(p.spread > basketRadius + sealRadius);
  const project = camera(p.view);
  for (const s of [-1, 1]) {
    const distance = s * p.spread;
    const [x] = project([
      distance * Math.cos(p.view.yaw),
      -distance * Math.sin(p.view.yaw),
      p.plate,
    ]);
    assert.ok(
      x > sealRadius * p.view.scale && x < 560 - sealRadius * p.view.scale,
    );
  }
  const ends = sheet(p.view);
  boiler(ends);
  collector(ends, p.lift);
  lid(ends, p.lift, p.open);
  assert.equal(ends.finish().length, 0);
});

test("the filter stack clears the basket during the full turn and seats before the lid shuts", () => {
  let last = 0;
  for (let i = 0; i <= duration * 60; i++) {
    const p = pose(i / 60);
    assert.ok(p.orbit >= last - 1e-8 && p.orbit - last < 2);
    last = p.orbit;
    if (p.spread < basketRadius + sealRadius) {
      assert.ok(p.seal >= p.basket + 0.8 - 1e-8);
      assert.ok(p.plate >= p.seal + 3.1 - 1e-8);
    }
    if (i % 6 !== 0) continue;
    for (const [, segments] of model(p)) {
      for (let j = 0; j < segments.length; j += 2) {
        const x = segments[j],
          y = segments[j + 1];
        assert.ok(Number.isFinite(x) && Number.isFinite(y));
        if (!p.close)
          assert.ok(
            x >= 16 && x <= 544 && y >= 16 && y <= 424,
            `Frame ${i} at ${x},${y}`,
          );
      }
    }
  }
  assert.equal(last, 360);
  assert.deepEqual(model(pose(duration)), model(pose(0)));
});
