import test from "node:test";
import assert from "node:assert/strict";
import { StatsStore } from "../src/services/StatsStore.js";

function createStorage() {
  const values = new Map();
  return {
    getItem: key => values.get(key) ?? null,
    setItem: (key, value) => values.set(key, value),
    removeItem: key => values.delete(key)
  };
}

test("stats persist shots, wins and recent match history", () => {
  const storage = createStorage();
  const stats = new StatsStore(storage);
  stats.saveShot();
  stats.saveShot();
  const saved = stats.finish(true, 2, { mode: "8ball", opponent: "ai-hard" });

  assert.equal(saved.games, 1);
  assert.equal(saved.wins, 1);
  assert.equal(saved.best, 2);
  assert.equal(saved.totalShots, 2);
  assert.equal(saved.history.length, 1);
  assert.equal(saved.history[0].mode, "8ball");
  assert.equal(saved.history[0].opponent, "ai-hard");
  assert.equal(new StatsStore(storage).read().history.length, 1);
});

test("history is capped at twenty matches and best score only improves", () => {
  const stats = new StatsStore(createStorage());
  stats.finish(true, 12);
  stats.finish(true, 8);
  for (let i = 0; i < 22; i++) stats.finish(false, 30);

  const saved = stats.read();
  assert.equal(saved.games, 24);
  assert.equal(saved.best, 8);
  assert.equal(saved.history.length, 20);
});

test("storage failures do not prevent a session from running", () => {
  const brokenStorage = {
    getItem() { throw new Error("blocked"); },
    setItem() { throw new Error("quota"); },
    removeItem() { throw new Error("blocked"); }
  };
  const stats = new StatsStore(brokenStorage);
  assert.equal(stats.saveShot().totalShots, 1);
  assert.equal(stats.finish(true, 1).wins, 1);
  assert.equal(stats.clear().games, 0);
});
