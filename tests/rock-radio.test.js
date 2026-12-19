import test from "node:test";
import assert from "node:assert/strict";
import { RockRadio } from "../src/services/RockRadio.js";

test("RockRadio starts disabled until an explicit user interaction", () => {
    const radio = new RockRadio();
    assert.equal(radio.isPlaying, false);
});

test("RockRadio degrades safely when Web Audio is unavailable", async () => {
    const radio = new RockRadio();
    assert.equal(await radio.start(), false);
    assert.equal(radio.isPlaying, false);
});

test("RockRadio stop is safe when already stopped", () => {
    const radio = new RockRadio();
    assert.doesNotThrow(() => radio.stop());
    assert.equal(radio.isPlaying, false);
});
