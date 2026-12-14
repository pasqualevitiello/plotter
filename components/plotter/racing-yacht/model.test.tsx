import { test } from "bun:test";
import { strict as assert } from "node:assert";
import { renderToStaticMarkup } from "react-dom/server";
import { Drawing } from "./drawing";
import { beam, model, stations, x } from "./model";
import { duration, pose, tack } from "./score";

test("the 11 stations align in profile and meet both rails throughout the turn", () => {
  const start = model(pose(0));
  assert.equal(stations.length, 11);
  for (const t of stations) {
    const [left, top] = start.plan(t, -1);
    const [right, bottom] = start.plan(t, 1);
    assert.equal(left, x(t));
    assert.equal(right, start.rib(t, 0)[0]);
    assert.ok(Math.abs(bottom - top - 2 * beam(t)) < 1e-8);
  }
  for (let i = 0; i < duration * 60; i++) {
    const c = model(pose(i / 60));
    if (c.fold !== 1) continue;
    for (const t of stations)
      for (const side of [-1, 1]) {
        const [x, y] = c.plan(t, side),
          [a, b] = c.rib(t, side);
        assert.ok(Math.hypot(a - x, b - y) < 1e-8);
      }
  }
});

test("the camera rests overhead while the jib crosses before the boom", () => {
  assert.equal(pose(4.25).heel, 25);
  const start = pose(6.54),
    end = pose(8.27);
  assert.equal(start.yaw - end.yaw, tack);
  assert.equal(tack, 78);
  let yaw = start.yaw;
  for (let i = 6.55 * 60; i < 8.27 * 60; i++) {
    const p = pose(i / 60);
    assert.equal(p.elevation, 90);
    assert.equal(p.cx, start.cx);
    assert.equal(p.cy, start.cy);
    assert.equal(p.scale, start.scale);
    assert.ok(p.yaw <= yaw);
    yaw = p.yaw;
  }
  assert.ok(start.jib > 0 && start.sheet > 0 && start.heel > 0);
  const crossing = pose(7.4);
  assert.ok(crossing.jib < 0 && crossing.sheet > 0);
  assert.ok(end.jib < 0 && end.sheet < 0 && end.heel < 0);
});

test("the loop returns to the still drawing with its profile and plan labels", () => {
  const frame = (time: number) => renderToStaticMarkup(<Drawing time={time} />);
  const still = renderToStaticMarkup(<Drawing />);
  assert.equal(frame(duration), still);
  assert.equal(frame(duration - 0.1), still);
  assert.match(still, />374<\/text>/);
  assert.match(frame(4.25), />25°<\/text>/);
  assert.match(frame(7.4), />78°<\/text>/);
});
