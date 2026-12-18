import test from "node:test";
import assert from "node:assert/strict";
import { R, PW, PH, BORDER, UI_AREA, CW, CH, FIXED_STEP, WALL_E, BALL_E, MAX_SPEED, MIN_SPEED, STOP_EPS } from "../config/GameConfig.js";

test("mantém as dimensões lógicas e do canvas", () => {
  assert.equal(PW, 900);
  assert.equal(PH, 450);
  assert.equal(R, 11);
  assert.equal(CW, PW + BORDER * 2);
  assert.equal(CH, PH + BORDER * 2 + UI_AREA);
});

test("preserva os parâmetros físicos originais", () => {
  assert.equal(FIXED_STEP, 1 / 240);
  assert.equal(WALL_E, 0.72);
  assert.equal(BALL_E, 0.96);
  assert.equal(MAX_SPEED, 1950);
  assert.equal(MIN_SPEED, 320);
  assert.equal(STOP_EPS, 6);
});
