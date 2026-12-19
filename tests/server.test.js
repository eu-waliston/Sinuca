import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createGameServer } from "../server/index.js";

async function setup(t) {
  const dataDir = await mkdtemp(join(tmpdir(), "sinuca-server-"));
  const app = createGameServer({ tick: false, dataDir });
  await new Promise((resolve, reject) => {
    app.server.once("error", reject);
    app.server.listen(0, "127.0.0.1", resolve);
  });
  const address = app.server.address();
  const base = `http://127.0.0.1:${address.port}`;
  t.after(async () => {
    app.close();
    await new Promise(resolve => app.server.close(resolve));
    await rm(dataDir, { recursive: true, force: true });
  });
  return { app, base };
}

async function request(base, path, options = {}) {
  const response = await fetch(base + path, {
    ...options,
    headers: {
      ...(options.body ? { "content-type": "application/json" } : {}),
      ...options.headers
    }
  });
  return { response, body: await response.json() };
}

test("health endpoint reports a ready game server", async t => {
  const { base } = await setup(t);
  const { response, body } = await request(base, "/api/health");
  assert.equal(response.status, 200);
  assert.equal(body.ok, true);
  assert.equal(body.rooms, 0);
});

test("private rooms allow one guest and only the active player can shoot", async t => {
  const { base } = await setup(t);
  const created = await request(base, "/api/rooms", {
    method: "POST",
    body: JSON.stringify({ mode: "8ball", name: "Host" })
  });
  assert.equal(created.response.status, 201);
  const { code, playerId: hostId } = created.body;
  assert.match(code, /^[A-F0-9]{8}$/);

  const waiting = await request(base, `/api/rooms/${code}?playerId=${hostId}`);
  assert.equal(waiting.response.status, 200);
  assert.equal(waiting.body.status, "waiting");
  assert.equal(waiting.body.myTurn, false);

  const joined = await request(base, `/api/rooms/${code}/join`, {
    method: "POST",
    body: JSON.stringify({ name: "Guest" })
  });
  assert.equal(joined.response.status, 201);
  assert.equal(joined.body.status, "playing");

  const guestShot = await request(base, `/api/rooms/${code}/action`, {
    method: "POST",
    body: JSON.stringify({ playerId: joined.body.playerId, angle: 0, power: 0.5 })
  });
  assert.equal(guestShot.response.status, 403);

  const invalidShot = await request(base, `/api/rooms/${code}/action`, {
    method: "POST",
    body: JSON.stringify({ playerId: hostId, angle: 0, power: 2 })
  });
  assert.equal(invalidShot.response.status, 400);

  const acceptedShot = await request(base, `/api/rooms/${code}/action`, {
    method: "POST",
    body: JSON.stringify({ playerId: hostId, angle: 0, power: 0.5, spinX: 0.2, spinY: -0.3 })
  });
  assert.equal(acceptedShot.response.status, 202);
  assert.equal(acceptedShot.body.accepted, true);

  const duplicateShot = await request(base, `/api/rooms/${code}/action`, {
    method: "POST",
    body: JSON.stringify({ playerId: hostId, angle: 0, power: 0.5 })
  });
  assert.equal(duplicateShot.response.status, 409);
});

test("room codes cannot be joined twice and invalid player tokens are rejected", async t => {
  const { base } = await setup(t);
  const created = await request(base, "/api/rooms", {
    method: "POST",
    body: JSON.stringify({ mode: "9ball", name: "Host" })
  });
  const { code, playerId } = created.body;
  const joined = await request(base, `/api/rooms/${code}/join`, {
    method: "POST",
    body: JSON.stringify({ name: "Guest" })
  });
  assert.equal(joined.response.status, 201);

  const thirdPlayer = await request(base, `/api/rooms/${code}/join`, {
    method: "POST",
    body: JSON.stringify({ name: "Intruder" })
  });
  assert.equal(thirdPlayer.response.status, 409);

  const invalidToken = await request(base, `/api/rooms/${code}?playerId=not-a-token`);
  assert.equal(invalidToken.response.status, 403);

  const leaderboard = await request(base, "/api/leaderboard");
  assert.equal(leaderboard.response.status, 200);
  assert.deepEqual(leaderboard.body.entries, []);
  assert.equal(typeof playerId, "string");
});
