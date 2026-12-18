import test from "node:test";
import assert from "node:assert/strict";
import { Ball } from "../src/entities/Ball.js";
import { PhysicsEngine } from "../src/physics/PhysicsEngine.js";

test("collision transfers momentum without leaving balls overlapped", () => {
  const engine = new PhysicsEngine();
  const first = new Ball(0, 100, 100);
  const second = new Ball(1, 121, 100);
  first.vx = 500;
  engine.step([first, second], 1 / 240);
  assert.ok(second.vx > 0, "the object ball should receive momentum");
  assert.ok(Math.hypot(second.x - first.x, second.y - first.y) >= first.r + second.r - 0.1);
});

test("side spin curves the cue ball and decays over time", () => {
  const engine = new PhysicsEngine();
  const cue = new Ball(0, 300, 200);
  cue.vx = 700;
  cue.spinY = 0.8;
  const initialSpin = cue.spinY;
  for (let i = 0; i < 24; i++) engine.step([cue], 1 / 240);
  assert.notEqual(cue.vy, 0);
  assert.ok(Math.abs(cue.spinY) < initialSpin);
});

test("rail response keeps the ball inside the playable boundary", () => {
  const engine = new PhysicsEngine();
  const ball = new Ball(1, 12, 200);
  ball.vx = -400;
  engine.step([ball], 1 / 240);
  assert.ok(ball.x >= ball.r);
  assert.ok(ball.vx >= 0);
});

test("simulation ignores invalid time steps", () => {
  const engine = new PhysicsEngine();
  const ball = new Ball(1, 200, 200);
  ball.vx = 100;
  engine.step([ball], 0);
  assert.equal(ball.x, 200);
  assert.equal(ball.vx, 100);
});
