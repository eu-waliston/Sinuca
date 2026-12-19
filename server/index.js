import { createServer } from "node:http";
import { randomBytes, randomUUID } from "node:crypto";
import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import { extname, relative, resolve, sep } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { rack } from "../src/entities/Ball.js";
import { PHYSICS } from "../src/config.js";
import { PhysicsEngine } from "../src/physics/PhysicsEngine.js";
import { evaluate } from "../src/modes/rules.js";

const ROOT = resolve(fileURLToPath(new URL("../", import.meta.url)));
const MIME = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".webp": "image/webp",
  ".ico": "image/x-icon"
};
const clamp = (value, min, max) => Math.max(min, Math.min(max, value));

function json(res, status, payload) {
  res.writeHead(status, {
    "content-type": "application/json; charset=utf-8",
    "cache-control": "no-store",
    "x-content-type-options": "nosniff"
  });
  res.end(JSON.stringify(payload));
}

async function readJson(req, maxBytes = 8192) {
  let size = 0;
  const chunks = [];
  for await (const chunk of req) {
    size += chunk.length;
    if (size > maxBytes) throw Object.assign(new Error("Corpo da requisição muito grande."), { status: 413 });
    chunks.push(chunk);
  }
  if (!size) return {};
  try {
    return JSON.parse(Buffer.concat(chunks).toString("utf8"));
  } catch {
    throw Object.assign(new Error("JSON inválido."), { status: 400 });
  }
}

function cleanName(value) {
  if (typeof value !== "string") return "Jogador";
  const name = value.replace(/[\u0000-\u001f\u007f]/g, "").replace(/\s+/g, " ").trim().slice(0, 24);
  return name || "Jogador";
}

function snapshot(room, playerId) {
  const winner = room.winner ? room.players.find(player => player.id === room.winner) : null;
  return {
    code: room.code,
    mode: room.mode,
    status: room.status,
    players: room.players.map(({ name }) => ({ name })),
    playerCount: room.players.length,
    turn: room.turn,
    turnName: room.players[room.turn]?.name ?? "Aguardando",
    myTurn: room.status === "playing" && room.players[room.turn]?.id === playerId,
    balls: room.balls.map(ball => ({
      number: ball.number, x: ball.x, y: ball.y, vx: ball.vx, vy: ball.vy,
      r: ball.r, active: ball.active, cue: ball.cue, stripe: ball.stripe,
      color: ball.color, spinX: ball.spinX, spinY: ball.spinY, roll: ball.roll
    })),
    group: room.group,
    groupOwner: room.groupOwner,
    pottedHistory: room.pottedHistory,
    shotActive: Boolean(room.shot),
    shots: room.shots,
    message: room.message,
    winnerName: winner?.name ?? null,
    draw: Boolean(room.draw),
    youWon: Boolean(winner && winner.id === playerId),
    updatedAt: room.updatedAt
  };
}

export function createGameServer(options = {}) {
  const rooms = new Map();
  const dataDir = options.dataDir ?? resolve(ROOT, "data");
  const leaderboardFile = resolve(dataDir, "leaderboard.json");
  const physics = new PhysicsEngine();
  const rateLimits = new Map();
  let persistQueue = Promise.resolve();
  let ticker = null;

  function broadcast(room) {
    room.updatedAt = Date.now();
    for (const client of room.clients) {
      if (client.res.destroyed || client.res.writableEnded) {
        room.clients.delete(client);
        continue;
      }
      try {
        client.res.write(`event: state\ndata: ${JSON.stringify(snapshot(room, client.playerId))}\n\n`);
      } catch {
        room.clients.delete(client);
      }
    }
  }

  async function persistMatch(room) {
    const record = {
      date: new Date().toISOString(),
      mode: room.mode,
      winner: room.draw ? "Empate" : room.players.find(player => player.id === room.winner)?.name ?? "Jogador",
      players: room.players.map(player => player.name),
      shots: room.shots
    };
    persistQueue = persistQueue.then(async () => {
      await mkdir(dataDir, { recursive: true });
      let history = [];
      try {
        history = JSON.parse(await readFile(leaderboardFile, "utf8"));
        if (!Array.isArray(history)) history = [];
      } catch {
        history = [];
      }
      history.unshift(record);
      const temporary = leaderboardFile + ".tmp";
      await writeFile(temporary, JSON.stringify(history.slice(0, 1000), null, 2));
      await rename(temporary, leaderboardFile);
    }).catch(() => {});
    await persistQueue;
  }

  function limitRequest(req) {
    const address = req.socket.remoteAddress ?? "unknown";
    const now = Date.now();
    const current = rateLimits.get(address) ?? { started: now, count: 0 };
    if (now - current.started > 60_000) {
      current.started = now;
      current.count = 0;
    }
    current.count++;
    rateLimits.set(address, current);
    return current.count <= 60;
  }

  function findRoom(code) {
    const room = rooms.get(String(code || "").toUpperCase());
    if (!room) throw Object.assign(new Error("Sala não encontrada."), { status: 404 });
    return room;
  }

  function findPlayer(room, playerId) {
    const player = room.players.find(item => item.id === playerId);
    if (!player) throw Object.assign(new Error("Credencial de jogador inválida."), { status: 403 });
    return player;
  }

  function createRoom(input = {}) {
    const body = input && typeof input === "object" && !Array.isArray(input) ? input : {};
    if (rooms.size >= 500) {
      throw Object.assign(new Error("O servidor atingiu o limite de salas ativas."), { status: 503 });
    }
    const mode = body.mode === "9ball" ? "9ball" : "8ball";
    let code;
    do { code = randomBytes(4).toString("hex").toUpperCase(); } while (rooms.has(code));
    const player = { id: randomUUID(), name: cleanName(body.name) };
    const room = {
      code, mode, players: [player], balls: rack(mode), turn: 0,
      group: null, groupOwner: null, status: "waiting", shot: null,
      shots: 0, pottedHistory: [], message: "Aguardando o segundo jogador.", winner: null, draw: false,
      clients: new Set(), updatedAt: Date.now(), createdAt: Date.now(),
      lastBroadcastAt: 0, recorded: false
    };
    rooms.set(code, room);
    return { code, playerId: player.id, mode, status: room.status };
  }

  function joinRoom(room, input = {}) {
    const body = input && typeof input === "object" && !Array.isArray(input) ? input : {};
    if (room.status !== "waiting" || room.players.length !== 1) {
      throw Object.assign(new Error("Esta sala já está cheia ou em andamento."), { status: 409 });
    }
    const player = { id: randomUUID(), name: cleanName(body.name) };
    room.players.push(player);
    room.status = "playing";
    room.message = "Partida iniciada. Boa tacada!";
    broadcast(room);
    return { code: room.code, playerId: player.id, mode: room.mode, status: room.status };
  }

  function submitShot(room, player, input = {}) {
    const body = input && typeof input === "object" && !Array.isArray(input) ? input : {};
    if (room.status !== "playing") throw Object.assign(new Error("A partida não está ativa."), { status: 409 });
    if (room.players[room.turn]?.id !== player.id) {
      throw Object.assign(new Error("Não é a sua vez."), { status: 403 });
    }
    if (room.shot || !physics.allStopped(room.balls)) {
      throw Object.assign(new Error("Aguarde as bolas pararem."), { status: 409 });
    }
    const angle = Number(body.angle);
    const power = Number(body.power);
    const spinX = Number(body.spinX ?? 0);
    const spinY = Number(body.spinY ?? 0);
    if (![angle, power, spinX, spinY].every(Number.isFinite) ||
        power < 0.05 || power > 1 || Math.abs(spinX) > 1 || Math.abs(spinY) > 1 ||
        Math.abs(angle) > Math.PI * 4) {
      throw Object.assign(new Error("Parâmetros da tacada inválidos."), { status: 400 });
    }
    const cue = room.balls.find(ball => ball.cue && ball.active);
    if (!cue) throw Object.assign(new Error("A bola branca não está disponível."), { status: 409 });
    const speed = PHYSICS.minSpeed + clamp(power, 0, 1) * (PHYSICS.maxSpeed - PHYSICS.minSpeed);
    cue.vx = Math.cos(angle) * speed;
    cue.vy = Math.sin(angle) * speed;
    cue.spinX = clamp(spinX, -1, 1);
    cue.spinY = clamp(spinY, -1, 1);
    room.shots++;
    room.shot = { playerId: player.id, potted: [], firstContact: null, railContact: false };
    room.message = `${player.name} executou uma tacada.`;
    broadcast(room);
    return { accepted: true, shots: room.shots };
  }

  function respotCue(room) {
    const cue = room.balls.find(ball => ball.cue);
    if (!cue) return;
    const candidates = [{ x: 220, y: 235 }, { x: 185, y: 235 }, { x: 220, y: 180 }, { x: 220, y: 290 }];
    const spot = candidates.find(point => room.balls.every(ball =>
      ball === cue || !ball.active || Math.hypot(ball.x - point.x, ball.y - point.y) >= ball.r + cue.r + 2
    )) ?? candidates[0];
    Object.assign(cue, { active: true, x: spot.x, y: spot.y, vx: 0, vy: 0, spinX: 0, spinY: 0 });
  }

  function finishShot(room) {
    const shot = room.shot;
    if (!shot) return;
    room.shot = null;
    const shooterIndex = room.players.findIndex(player => player.id === shot.playerId);
    const shooterGroup = room.group && room.groupOwner !== null && shooterIndex !== room.groupOwner
      ? (room.group === "solids" ? "stripes" : "solids")
      : room.group;
    const result = evaluate(room.mode, room.balls, {
      potted: shot.potted,
      firstContact: shot.firstContact,
      railContact: shot.railContact,
      group: shooterGroup
    });
    if (result.group && !room.group) {
      room.group = result.group;
      room.groupOwner = shooterIndex;
    }
    room.message = result.message;
    if (result.over) {
      const shooterWon = result.message.startsWith("Vitória");
      if (result.winner === "shooter" || (!result.winner && result.message.startsWith("Vitória"))) {
        room.winner = room.players[shooterIndex].id;
        room.draw = false;
      } else if (result.winner === "opponent" || !result.winner) {
        room.winner = room.players[1 - shooterIndex].id;
        room.draw = false;
      } else {
        room.winner = null;
        room.draw = true;
      }
      room.status = "finished";
      if (!room.recorded) {
        room.recorded = true;
        void persistMatch(room);
      }
    } else if (!result.keepTurn) {
      room.turn = 1 - room.turn;
    }
    broadcast(room);
  }

  function tick() {
    for (const room of rooms.values()) {
      const now = Date.now();
      if (room.status === "finished" || (room.status === "waiting" && now - room.createdAt > 30 * 60_000) ||
          (room.status === "playing" && now - room.updatedAt > 6 * 60 * 60_000)) {
        if (room.clients.size === 0) rooms.delete(room.code);
        continue;
      }
      if (room.status !== "playing" || !room.shot) continue;
      for (let frame = 0; frame < 4; frame++) {
        physics.step(
          room.balls,
          PHYSICS.fixed,
          ball => {
            room.shot?.potted.push(ball.number);
            room.pottedHistory.push({ number: ball.number, color: ball.color, stripe: ball.stripe });
            if (room.pottedHistory.length > 30) room.pottedHistory.shift();
            if (ball.cue) respotCue(room);
          },
          (a, b) => {
            if (room.shot && room.shot.firstContact === null && (a.cue || b.cue)) {
              room.shot.firstContact = a.cue ? b.number : a.number;
            }
          },
          () => {
            if (room.shot?.firstContact !== null && room.shot) room.shot.railContact = true;
          }
        );
      }
      if (physics.allStopped(room.balls)) finishShot(room);
      else if (Date.now() - room.lastBroadcastAt >= 50) {
        room.lastBroadcastAt = Date.now();
        broadcast(room);
      }
    }
  }

  function openEvents(req, res, room, playerId) {
    findPlayer(room, playerId);
    res.writeHead(200, {
      "content-type": "text/event-stream; charset=utf-8",
      "cache-control": "no-cache, no-transform",
      "connection": "keep-alive",
      "x-accel-buffering": "no"
    });
    const client = { res, playerId };
    room.clients.add(client);
    res.write("retry: 2000\n\n");
    res.write(`event: state\ndata: ${JSON.stringify(snapshot(room, playerId))}\n\n`);
    const heartbeat = setInterval(() => {
      if (!res.destroyed && !res.writableEnded) res.write(": keepalive\n\n");
    }, 15_000);
    res.on("close", () => {
      clearInterval(heartbeat);
      room.clients.delete(client);
    });
  }

  async function serveStatic(pathname, res) {
    const requested = pathname === "/" ? "/index.html" : decodeURIComponent(pathname);
    const filePath = resolve(ROOT, "." + requested);
    const relativePath = relative(ROOT, filePath);
    const blocked = relativePath.split(sep).some(part =>
      part === "server" || part === "data" || part === "tests" || part === ".github" || part.startsWith(".")
    );
    if (blocked || relativePath.startsWith("..")) return json(res, 404, { error: "Não encontrado." });
    const rootAllowed = relativePath === "index.html" || relativePath.startsWith("src" + sep) || relativePath.startsWith("styles" + sep);
    if (!rootAllowed) return json(res, 404, { error: "Não encontrado." });
    try {
      const file = await readFile(filePath);
      res.writeHead(200, {
        "content-type": MIME[extname(filePath)] ?? "application/octet-stream",
        "cache-control": "no-cache",
        "x-content-type-options": "nosniff",
        "referrer-policy": "strict-origin-when-cross-origin"
      });
      res.end(file);
    } catch {
      json(res, 404, { error: "Arquivo não encontrado." });
    }
  }

  const server = createServer(async (req, res) => {
    try {
      const url = new URL(req.url ?? "/", `http://${req.headers.host ?? "localhost"}`);
      if (req.method === "GET" && url.pathname === "/api/health") {
        return json(res, 200, { ok: true, rooms: rooms.size });
      }
      if (req.method === "GET" && url.pathname === "/api/leaderboard") {
        let history = [];
        try {
          history = JSON.parse(await readFile(leaderboardFile, "utf8"));
          if (!Array.isArray(history)) history = [];
        } catch {
          history = [];
        }
            const scores = new Map();
        for (const match of history) {
          for (const playerName of match.players ?? []) {
            const score = scores.get(playerName) ?? { name: playerName, wins: 0, games: 0 };
            score.games++;
            if (playerName === match.winner) score.wins++;
            scores.set(playerName, score);
          }
        }
        return json(res, 200, {
          entries: [...scores.values()].sort((a, b) => b.wins - a.wins).slice(0, 20),
          recentMatches: history.slice(0, 20)
        });
      }
      if (req.method === "POST" && !limitRequest(req)) return json(res, 429, { error: "Muitas requisições. Tente novamente em um minuto." });

      if (req.method === "POST" && url.pathname === "/api/rooms") {
        const body = await readJson(req);
        return json(res, 201, createRoom(body));
      }

      const match = url.pathname.match(/^\/api\/rooms\/([A-F0-9]{8})(?:\/(join|events|action))?$/i);
      if (match) {
        const room = findRoom(match[1]);
        const action = match[2] ?? "";
        if (req.method === "POST" && action === "join") {
          return json(res, 201, joinRoom(room, await readJson(req)));
        }
        if (req.method === "GET" && action === "events") {
          return openEvents(req, res, room, url.searchParams.get("playerId"));
        }
        if (req.method === "GET" && !action) {
          const playerId = url.searchParams.get("playerId");
          findPlayer(room, playerId);
          return json(res, 200, snapshot(room, playerId));
        }
        if (req.method === "POST" && action === "action") {
          const body = await readJson(req);
          const payload = body && typeof body === "object" && !Array.isArray(body) ? body : {};
          const player = findPlayer(room, payload.playerId);
          return json(res, 202, submitShot(room, player, payload));
        }
      }

      if (req.method === "GET") return serveStatic(url.pathname, res);
      return json(res, 404, { error: "Rota não encontrada." });
    } catch (error) {
      if (!res.headersSent) json(res, error.status ?? 500, { error: error.message ?? "Erro interno." });
      else res.end();
    }
  });

  if (options.tick !== false) {
    ticker = setInterval(tick, 1000 / 60);
    ticker.unref?.();
  }

  return {
    server,
    rooms,
    close() {
      if (ticker) clearInterval(ticker);
      for (const room of rooms.values()) {
        for (const client of room.clients) client.res.end();
        room.clients.clear();
      }
    }
  };
}

const invokedPath = process.argv[1] ? pathToFileURL(resolve(process.argv[1])).href : "";
if (invokedPath === import.meta.url) {
  const app = createGameServer();
  const port = Number(process.env.PORT || 3000);
  app.server.listen(port, () => {
    process.stdout.write(`Sinuca Table Club disponível em http://localhost:${port}\n`);
  });
  const shutdown = () => {
    app.close();
    app.server.close(() => process.exit(0));
  };
  process.on("SIGINT", shutdown);
  process.on("SIGTERM", shutdown);
}
