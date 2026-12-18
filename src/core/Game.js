import { R, PW, PH, BORDER, UI_AREA, CW, CH, SPIN_UI, POWER_BAR, ROLLING_DECEL, SLIDING_DECEL, ROLLING_THRESH, WALL_E, BALL_E, MAX_SPEED, MIN_SPEED, STOP_EPS, SPIN_CURVE_RATE, SPIN_KICK, SPIN_DECAY, POCKETS, COLORS, FIXED_STEP } from "../../config/GameConfig.js";
import { AudioManager } from "../audio/AudioManager.js";

export function startGame() {
const audio = new AudioManager();
const canvas = document.getElementById("game");
const ctx = canvas.getContext("2d");
canvas.width = CW;
canvas.height = CH;

/* ============================== CONSTANTES ============================== */


/* ================================ ESTADO ================================ */
let balls = [];
let cueBall = null;
let mouse = { x: PW/2, y: PH/2 };
let aimAngle = 0;
let charging = false;
let power = 0;
let shots = 0;
let potted = 0;
let pendingRespawn = false;
let gameOver = false;

// UI de spin (persistente entre tacadas)
let uiSpin = { x: 0, y: 0 };   // x: top(+)/back(-) · y: right(+)/left(-)
let draggingSpin = false;

// Modo 8-Ball
let gameMode = "practice";
let group = null;              // "solids" | "stripes" | null
let pottedThisShot = [];
let firstContact = null;
let shotInProgress = false;
let message = null;
let messageTime = 0;

/* ================================= ÁUDIO ================================ */
/* ================================ HELPERS =============================== */
function roundRect(c, x, y, w, h, r) {
  r = Math.min(r, w/2, h/2);
  c.beginPath();
  c.moveTo(x+r, y);
  c.arcTo(x+w, y, x+w, y+h, r);
  c.arcTo(x+w, y+h, x, y+h, r);
  c.arcTo(x, y+h, x, y, r);
  c.arcTo(x, y, x+w, y, r);
  c.closePath();
}

function allStopped() {
  for (const b of balls) if (b.active && (b.vx !== 0 || b.vy !== 0)) return false;
  return true;
}

function freeSpot(x, y) {
  if (x < R+2 || x > PW-R-2 || y < R+2 || y > PH-R-2) return false;
  for (const b of balls) {
    if (!b.active || b.isCue) continue;
    if (Math.hypot(b.x - x, b.y - y) < 2*R + 2) return false;
  }
  return true;
}

function isGroupCleared(g) {
  const nums = g === "solids" ? [1,2,3,4,5,6,7] : [9,10,11,12,13,14,15];
  return nums.every(n => !balls.some(b => b.number === n && b.active));
}

/* ============================== NOVA PARTIDA ============================ */
function resetGame() {
  balls = [];
  cueBall = {
    x: PW*0.25, y: PH/2, vx: 0, vy: 0, r: R,
    isCue: true, active: true, number: 0,
    color: "#f7f7f2", striped: false,
    spin: { x: 0, y: 0 }, rollAngle: 0
  };
  balls.push(cueBall);

  const positions = [];
  const d = 2*R + 0.8;
  const startX = PW * 0.68;
  for (let row = 0; row < 5; row++) {
    for (let i = 0; i <= row; i++) {
      positions.push({ x: startX + row*d*0.866, y: PH/2 + (i - row/2)*d });
    }
  }

  const nums = [1,2,3,4,5,6,7,8,9,10,11,12,13,14,15];
  for (let i = nums.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [nums[i], nums[j]] = [nums[j], nums[i]];
  }
  const i8 = nums.indexOf(8);
  [nums[4], nums[i8]] = [nums[i8], nums[4]];

  for (let i = 0; i < 15; i++) {
    const n = nums[i];
    balls.push({
      x: positions[i].x, y: positions[i].y, vx: 0, vy: 0, r: R,
      isCue: false, active: true, number: n,
      color: COLORS[n > 8 ? n - 8 : n],
      striped: n > 8,
      spin: { x: 0, y: 0 }, rollAngle: 0
    });
  }

  shots = 0; potted = 0; power = 0;
  charging = false; pendingRespawn = false; gameOver = false;
  group = null; pottedThisShot = []; firstContact = null;
  shotInProgress = false; message = null; messageTime = 0;
}

/* ================================ FÍSICA ================================ */
function stepPhysics(dt) {
  // 1) Spin + atrito (dependente da velocidade)
  for (const b of balls) {
    if (!b.active) continue;

    const speed = Math.hypot(b.vx, b.vy);

    if (speed < STOP_EPS) {
      b.vx = 0; b.vy = 0;
      // Decai spin mesmo parado
      b.spin.x *= Math.max(0, 1 - 3 * dt);
      b.spin.y *= Math.max(0, 1 - 3 * dt);
      continue;
    }

    // Side spin curva a trajetória (rotação do vetor velocidade)
    if (b.isCue && Math.abs(b.spin.y) > 0.005) {
      const ang = b.spin.y * SPIN_CURVE_RATE * dt;
      const c = Math.cos(ang), s = Math.sin(ang);
      const nvx = b.vx*c - b.vy*s;
      const nvy = b.vx*s + b.vy*c;
      b.vx = nvx; b.vy = nvy;
    }

    // Atrito: interpola entre rolamento (baixo) e deslizamento (alto)
    const blend = Math.min(1, speed / ROLLING_THRESH);
    const decel = ROLLING_DECEL + (SLIDING_DECEL - ROLLING_DECEL) * blend;
    const ns = speed - decel * dt;
    if (ns <= STOP_EPS) {
      b.vx = 0; b.vy = 0;
    } else {
      b.vx = (b.vx / speed) * ns;
      b.vy = (b.vy / speed) * ns;
    }

    // Decaimento do spin
    b.spin.x *= Math.max(0, 1 - SPIN_DECAY * dt);
    b.spin.y *= Math.max(0, 1 - SPIN_DECAY * dt);

    // Rotação visual (para o número "rolar")
    b.rollAngle = (b.rollAngle + (speed * dt) / R) % (Math.PI * 2);
  }

  // 2) Integração de posição
  for (const b of balls) {
    if (!b.active) continue;
    b.x += b.vx * dt;
    b.y += b.vy * dt;
  }

  // 3) Colisão com tabelas
  for (const b of balls) {
    if (!b.active) continue;
    let hit = false;
    if (b.x < R)      { b.x = R;      b.vx = -b.vx * WALL_E; hit = true; }
    if (b.x > PW - R) { b.x = PW - R; b.vx = -b.vx * WALL_E; hit = true; }
    if (b.y < R)      { b.y = R;      b.vy = -b.vy * WALL_E; hit = true; }
    if (b.y > PH - R) { b.y = PH - R; b.vy = -b.vy * WALL_E; hit = true; }
    if (hit) {
      const spd = Math.hypot(b.vx, b.vy);
      audio.playSound("wall", Math.min(1, spd / 900));
    }
  }

  // 4) Colisão bola-bola
  for (let i = 0; i < balls.length; i++) {
    const a = balls[i];
    if (!a.active) continue;
    for (let j = i + 1; j < balls.length; j++) {
      const b = balls[j];
      if (!b.active) continue;

      const dx = b.x - a.x, dy = b.y - a.y;
      const d2 = dx*dx + dy*dy;
      const minD = 2*R;
      if (d2 >= minD*minD || d2 === 0) continue;

      const dist = Math.sqrt(d2);
      const nx = dx / dist, ny = dy / dist;

      // Captura estado do cue antes do impulso
      const cue = a.isCue ? a : (b.isCue ? b : null);
      const preVx = cue ? cue.vx : 0;
      const preVy = cue ? cue.vy : 0;
      const preSpeed = Math.hypot(preVx, preVy);

      // Registra primeiro contato (para 8-ball)
      if (cue && !firstContact) {
        const other = cue === a ? b : a;
        if (other.number) firstContact = other.number;
      }

      // Separa sobreposição
      const overlap = (minD - dist) / 2;
      a.x -= nx * overlap; a.y -= ny * overlap;
      b.x += nx * overlap; b.y += ny * overlap;

      // Impulso elástico
      const rvn = (b.vx - a.vx)*nx + (b.vy - a.vy)*ny;
      if (rvn < 0) {
        const imp = -(1 + BALL_E) * rvn / 2;
        a.vx -= imp * nx; a.vy -= imp * ny;
        b.vx += imp * nx; b.vy += imp * ny;
        audio.playSound("ball", Math.min(1, Math.abs(rvn) / 800));

        // Aplica "spin kick" (follow/draw) na bola branca
        if (cue && Math.abs(cue.spin.x) > 0.01 && preSpeed > 20) {
          const dirX = preVx / preSpeed;
          const dirY = preVy / preSpeed;
          const kick = cue.spin.x * SPIN_KICK * Math.min(1, preSpeed / 450);
          cue.vx += dirX * kick;
          cue.vy += dirY * kick;
          // Consome parte do spin
          cue.spin.x *= 0.15;
          cue.spin.y *= 0.55;
        }
      }
    }
  }

  // 5) Caçapas
  for (const b of balls) {
    if (!b.active) continue;
    for (const p of POCKETS) {
      if (Math.hypot(b.x - p.x, b.y - p.y) < p.r) {
        b.active = false;
        b.vx = 0; b.vy = 0;
        audio.playSound("pocket", 1);
        if (b.isCue) {
          pendingRespawn = true;
        } else {
          potted++;
          pottedThisShot.push(b.number);
          if (potted >= 15) gameOver = true;
        }
        break;
      }
    }
  }
}

function respawnCue() {
  const hx = PW*0.25, hy = PH/2;
  if (freeSpot(hx, hy)) { cueBall.x = hx; cueBall.y = hy; }
  else {
    let placed = false;
    for (let d = 24; d < PW; d += 24) {
      if (freeSpot(hx - d, hy)) { cueBall.x = hx - d; cueBall.y = hy; placed = true; break; }
    }
    if (!placed) for (let d = 24; d < PW; d += 24) {
      if (freeSpot(hx + d, hy)) { cueBall.x = hx + d; cueBall.y = hy; placed = true; break; }
    }
    if (!placed) { cueBall.x = hx; cueBall.y = hy; }
  }
  cueBall.vx = 0; cueBall.vy = 0;
  cueBall.spin.x = 0; cueBall.spin.y = 0;
  cueBall.active = true;
}

/* ============================ AVALIAÇÃO 8-BALL ========================== */
function evaluateShot() {
  if (gameMode !== "8ball") {
    pottedThisShot = []; firstContact = null;
    return;
  }

  const pottedList = pottedThisShot;
  pottedThisShot = [];

  // Falta: bola branca na caçapa
  if (pendingRespawn) {
    message = "Falta: bola branca na caçapa";
    messageTime = 2;
    return;
  }

  // Bola 8
  if (pottedList.includes(8)) {
    if (group && isGroupCleared(group)) {
      message = "🏆 Você venceu!";
      gameOver = true;
    } else {
      message = "Bola 8 antecipada — fim de jogo";
      gameOver = true;
    }
    return;
  }

  // Atribuir grupo se ainda estiver aberto
  if (group === null && pottedList.length > 0) {
    const first = pottedList.find(n => n !== 8);
    if (first) {
      group = first <= 7 ? "solids" : "stripes";
      message = `Seu grupo: ${group === "solids" ? "Lisas (1–7)" : "Listradas (9–15)"}`;
      messageTime = 2.5;
    }
  }

  // Verifica se a 8 está "na vez"
  if (group !== null && isGroupCleared(group)) {
    const b8 = balls.find(b => b.number === 8);
    if (b8 && b8.active) {
      message = "Sua bola agora é a 8!";
      messageTime = 2;
    }
  }
}

/* ================================ TIRO ================================== */
function shoot() {
  if (gameOver || !cueBall.active || !allStopped()) { power = 0; return; }
  const shotPower = power;
  const speed = MIN_SPEED + shotPower * (MAX_SPEED - MIN_SPEED);
  cueBall.spin.x = uiSpin.x;
  cueBall.spin.y = uiSpin.y;
  cueBall.vx = Math.cos(aimAngle) * speed;
  cueBall.vy = Math.sin(aimAngle) * speed;
  shots++;
  power = 0;
  audio.playSound("cue", 0.4 + shotPower * 0.5);
  shotInProgress = true;
  firstContact = null;
  pottedThisShot = [];
}

/* ================================ UPDATE ================================ */
function update(dt) {
  if (charging && !gameOver) power = Math.min(1, power + dt / 1.1);
  if (messageTime > 0) messageTime = Math.max(0, messageTime - dt);

  // Sub-stepping adaptativo: mais passos se bolas rápidas
  const maxSpeed = balls.reduce(
    (m, b) => b.active ? Math.max(m, Math.hypot(b.vx, b.vy)) : m, 0
  );
  const subSteps = Math.max(1, Math.min(6, Math.ceil(maxSpeed / 1000)));
  const subDt = dt / subSteps;
  for (let i = 0; i < subSteps; i++) stepPhysics(subDt);

  if (pendingRespawn && allStopped() && !gameOver) {
    respawnCue();
    pendingRespawn = false;
  }

  if (shotInProgress && allStopped() && !gameOver) {
    shotInProgress = false;
    evaluateShot();
  }
}

/* ================================ DESENHO =============================== */
function drawTable() {
  ctx.fillStyle = "#1a1410";
  ctx.fillRect(0, 0, CW, CH);

  const wood = ctx.createLinearGradient(0, 0, 0, BORDER + PH + BORDER);
  wood.addColorStop(0, "#7d4d24");
  wood.addColorStop(0.45, "#5b3418");
  wood.addColorStop(1, "#3a2010");
  ctx.fillStyle = wood;
  roundRect(ctx, 0, 0, CW, BORDER + PH + BORDER, 18);
  ctx.fill();

  // Brilho superior
  const shine = ctx.createLinearGradient(0, 0, 0, 14);
  shine.addColorStop(0, "rgba(255,255,255,0.16)");
  shine.addColorStop(1, "rgba(255,255,255,0)");
  ctx.fillStyle = shine;
  roundRect(ctx, 6, 6, CW - 12, 16, 10);
  ctx.fill();

  // Feltro
  ctx.save();
  ctx.translate(BORDER, BORDER);
  const felt = ctx.createRadialGradient(PW/2, PH/2, 40, PW/2, PH/2, PW*0.78);
  felt.addColorStop(0, "#1f9355");
  felt.addColorStop(1, "#0a5630");
  ctx.fillStyle = felt;
  ctx.fillRect(0, 0, PW, PH);

  ctx.strokeStyle = "rgba(0,0,0,0.38)";
  ctx.lineWidth = 7;
  ctx.strokeRect(3.5, 3.5, PW - 7, PH - 7);

  ctx.strokeStyle = "rgba(255,255,255,0.07)";
  ctx.lineWidth = 1.5;
  ctx.strokeRect(8, 8, PW - 16, PH - 16);
  ctx.restore();

  // Caçapas
  for (const p of POCKETS) {
    const px = p.x + BORDER, py = p.y + BORDER;
    const rim = ctx.createRadialGradient(px, py, p.r*0.55, px, py, p.r*1.4);
    rim.addColorStop(0, "#000");
    rim.addColorStop(0.7, "#1b1208");
    rim.addColorStop(1, "rgba(20,12,6,0)");
    ctx.beginPath(); ctx.arc(px, py, p.r*1.4, 0, Math.PI*2);
    ctx.fillStyle = rim; ctx.fill();

    ctx.beginPath(); ctx.arc(px, py, p.r, 0, Math.PI*2);
    ctx.fillStyle = "#040302"; ctx.fill();
  }

  // Faixa de UI
  ctx.fillStyle = "#1a1410";
  ctx.fillRect(0, BORDER + PH + BORDER, CW, UI_AREA);
}

function drawBall(b) {
  if (!b.active) return;
  const x = b.x + BORDER;
  const y = b.y + BORDER;

  // Sombra
  ctx.beginPath();
  ctx.arc(x + 2.5, y + 3.5, R*0.95, 0, Math.PI*2);
  ctx.fillStyle = "rgba(0,0,0,0.32)";
  ctx.fill();

  // Base
  if (b.isCue) {
    ctx.beginPath(); ctx.arc(x, y, R, 0, Math.PI*2);
    ctx.fillStyle = "#f6f6f0"; ctx.fill();
  } else if (b.striped) {
    ctx.beginPath(); ctx.arc(x, y, R, 0, Math.PI*2);
    ctx.fillStyle = "#f6f6f0"; ctx.fill();
    ctx.save();
    ctx.beginPath(); ctx.arc(x, y, R, 0, Math.PI*2); ctx.clip();
    ctx.fillStyle = b.color;
    ctx.fillRect(x - R, y - R*0.62, R*2, R*1.24);
    ctx.restore();
  } else {
    ctx.beginPath(); ctx.arc(x, y, R, 0, Math.PI*2);
    ctx.fillStyle = b.color; ctx.fill();
  }

  // Número (com rotação visual baseada em rollAngle)
  if (!b.isCue) {
    const off = R * 0.22;
    const nx = x + Math.cos(b.rollAngle) * off;
    const ny = y + Math.sin(b.rollAngle) * off;
    const nr = R * 0.46;
    ctx.beginPath(); ctx.arc(nx, ny, nr, 0, Math.PI*2);
    ctx.fillStyle = "#fff"; ctx.fill();
    ctx.fillStyle = "#111";
    ctx.font = `700 ${Math.round(R*0.72)}px system-ui, sans-serif`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(String(b.number), nx, ny + 0.5);
    ctx.textBaseline = "alphabetic";
  }

  // Brilho / volume
  const hl = ctx.createRadialGradient(
    x - R*0.38, y - R*0.42, R*0.05,
    x, y, R*1.15
  );
  hl.addColorStop(0, "rgba(255,255,255,0.80)");
  hl.addColorStop(0.32, "rgba(255,255,255,0.14)");
  hl.addColorStop(1, "rgba(0,0,0,0.38)");
  ctx.beginPath(); ctx.arc(x, y, R, 0, Math.PI*2);
  ctx.fillStyle = hl; ctx.fill();

  // Contorno
  ctx.beginPath(); ctx.arc(x, y, R - 0.4, 0, Math.PI*2);
  ctx.strokeStyle = "rgba(0,0,0,0.25)";
  ctx.lineWidth = 1; ctx.stroke();
}

function drawBalls() {
  for (const b of balls) if (!b.isCue) drawBall(b);
  if (cueBall && cueBall.active) drawBall(cueBall);
}

function drawAim() {
  if (gameOver || !cueBall.active || !allStopped()) return;

  const dx = Math.cos(aimAngle), dy = Math.sin(aimAngle);
  let bestT = 3000;

  if (dx > 0.0001)  bestT = Math.min(bestT, (PW - R - cueBall.x) / dx);
  if (dx < -0.0001) bestT = Math.min(bestT, (R - cueBall.x) / dx);
  if (dy > 0.0001)  bestT = Math.min(bestT, (PH - R - cueBall.y) / dy);
  if (dy < -0.0001) bestT = Math.min(bestT, (R - cueBall.y) / dy);

  for (const b of balls) {
    if (!b.active || b.isCue) continue;
    const tox = b.x - cueBall.x, toy = b.y - cueBall.y;
    const proj = tox*dx + toy*dy;
    if (proj <= 0) continue;
    const perp2 = tox*tox + toy*toy - proj*proj;
    const rr = 4*R*R;
    if (perp2 > rr) continue;
    const t = proj - Math.sqrt(rr - perp2);
    if (t > 0 && t < bestT) bestT = t;
  }

  const ex = cueBall.x + dx*bestT, ey = cueBall.y + dy*bestT;
  const cx = cueBall.x + BORDER, cy = cueBall.y + BORDER;

  // Linha
  ctx.save();
  ctx.setLineDash([9, 9]);
  ctx.lineWidth = 2;
  ctx.strokeStyle = "rgba(255,255,255,0.55)";
  ctx.beginPath();
  ctx.moveTo(cx + dx*R, cy + dy*R);
  ctx.lineTo(ex + BORDER, ey + BORDER);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.restore();

  // Bola fantasma
  ctx.beginPath();
  ctx.arc(ex + BORDER, ey + BORDER, R, 0, Math.PI*2);
  ctx.strokeStyle = "rgba(255,255,255,0.55)";
  ctx.lineWidth = 1.6;
  ctx.stroke();

  // Taco
  const pull = R + 12 + power * 78;
  const sx = cx - dx*pull, sy = cy - dy*pull;
  const ex2 = sx - dx*200, ey2 = sy - dy*200;
  const nx = -dy, ny = dx;
  const w1 = 3.2, w2 = 6.6;

  const grad = ctx.createLinearGradient(sx, sy, ex2, ey2);
  grad.addColorStop(0, "#e8c48a");
  grad.addColorStop(0.18, "#d9a566");
  grad.addColorStop(1, "#6b4423");
  ctx.beginPath();
  ctx.moveTo(sx + nx*w1, sy + ny*w1);
  ctx.lineTo(ex2 + nx*w2, ey2 + ny*w2);
  ctx.lineTo(ex2 - nx*w2, ey2 - ny*w2);
  ctx.lineTo(sx - nx*w1, sy - ny*w1);
  ctx.closePath();
  ctx.fillStyle = grad; ctx.fill();

  // Ponta do taco
  ctx.beginPath();
  ctx.moveTo(sx + nx*w1, sy + ny*w1);
  ctx.lineTo(sx + dx*7 + nx*w1, sy + dy*7 + ny*w1);
  ctx.lineTo(sx + dx*7 - nx*w1, sy + dy*7 - ny*w1);
  ctx.lineTo(sx - nx*w1, sy - ny*w1);
  ctx.closePath();
  ctx.fillStyle = "#2f6fb5"; ctx.fill();
}

function drawHUD() {
  ctx.font = "600 14px system-ui, sans-serif";
  ctx.fillStyle = "#c9b795";

  ctx.textAlign = "left";
  ctx.fillText(`Bolas: ${potted}/15`, 56, 28);

  ctx.textAlign = "right";
  ctx.fillText(`Tacadas: ${shots}`, CW - 56, 28);

  // Info do 8-ball
  if (gameMode === "8ball") {
    ctx.textAlign = "center";
    ctx.font = "600 13px system-ui, sans-serif";
    const gTxt = group === null
      ? "Mesa aberta"
      : (group === "solids" ? "Grupo: Lisas (1–7)" : "Grupo: Listradas (9–15)");
    ctx.fillStyle = group === null ? "#c9b795" : "#8de8a5";
    ctx.fillText(gTxt, CW/2, 28);
  }
}

function drawMessage() {
  if (!message || messageTime <= 0) return;
  const alpha = Math.min(1, messageTime / 0.4);
  ctx.globalAlpha = alpha;

  const w = 360, h = 46;
  const x = (CW - w) / 2;
  const y = BORDER + 30;
  roundRect(ctx, x, y, w, h, 10);
  ctx.fillStyle = "rgba(0,0,0,0.78)";
  ctx.fill();

  ctx.fillStyle = "#fff";
  ctx.font = "600 17px system-ui, sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(message, CW/2, y + h/2 + 1);
  ctx.textBaseline = "alphabetic";
  ctx.globalAlpha = 1;
}

function drawSpinUI() {
  const { x, y, r } = SPIN_UI;

  ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI*2);
  ctx.fillStyle = "rgba(0,0,0,0.55)"; ctx.fill();
  ctx.strokeStyle = "rgba(255,255,255,0.22)";
  ctx.lineWidth = 1.5; ctx.stroke();

  // Cruz
  ctx.beginPath();
  ctx.moveTo(x - r + 6, y); ctx.lineTo(x + r - 6, y);
  ctx.moveTo(x, y - r + 6); ctx.lineTo(x, y + r - 6);
  ctx.strokeStyle = "rgba(255,255,255,0.15)"; ctx.lineWidth = 1; ctx.stroke();

  // Círculo interno
  ctx.beginPath(); ctx.arc(x, y, r*0.55, 0, Math.PI*2);
  ctx.strokeStyle = "rgba(255,255,255,0.12)"; ctx.stroke();

  // Dot
  const dotX = x + uiSpin.y * r * 0.85;
  const dotY = y - uiSpin.x * r * 0.85;
  ctx.beginPath(); ctx.arc(dotX, dotY, 7, 0, Math.PI*2);
  ctx.fillStyle = "#f5c518"; ctx.fill();
  ctx.strokeStyle = "#fff"; ctx.lineWidth = 1.5; ctx.stroke();

  // Label
  ctx.fillStyle = "#a58f6d";
  ctx.font = "600 10px system-ui, sans-serif";
  ctx.textAlign = "center";
  ctx.fillText("SPIN", x, y + r + 14);
}

function drawPowerBar() {
  const { x, y, w, h } = POWER_BAR;
  roundRect(ctx, x, y, w, h, h/2);
  ctx.fillStyle = "rgba(0,0,0,0.55)"; ctx.fill();

  if (power > 0.01) {
    const fillW = Math.max(h, w * power);
    roundRect(ctx, x, y, fillW, h, h/2);
    const pg = ctx.createLinearGradient(x, 0, x + w, 0);
    pg.addColorStop(0, "#4ade80");
    pg.addColorStop(0.5, "#facc15");
    pg.addColorStop(1, "#ef4444");
    ctx.fillStyle = pg; ctx.fill();
  }

  ctx.strokeStyle = "rgba(255,255,255,0.18)";
  ctx.lineWidth = 1;
  roundRect(ctx, x, y, w, h, h/2); ctx.stroke();

  ctx.fillStyle = "#a58f6d";
  ctx.font = "600 10px system-ui, sans-serif";
  ctx.textAlign = "center";
  ctx.fillText("FORÇA", x + w/2, y - 6);
}

function drawGameOver() {
  ctx.fillStyle = "rgba(0,0,0,0.62)";
  ctx.fillRect(BORDER, BORDER, PW, PH);

  ctx.textAlign = "center";
  ctx.fillStyle = "#fff";
  ctx.font = "700 44px system-ui, sans-serif";
  ctx.fillText("FIM DE JOGO", BORDER + PW/2, BORDER + PH/2 - 14);

  ctx.font = "600 19px system-ui, sans-serif";
  ctx.fillStyle = "#8de8a5";
  const txt = gameMode === "8ball" && group
    ? `Grupo: ${group === "solids" ? "Lisas" : "Listradas"} · ${shots} tacadas`
    : `Você limpou a mesa em ${shots} tacadas`;
  ctx.fillText(txt, BORDER + PW/2, BORDER + PH/2 + 32);
}

function draw() {
  ctx.clearRect(0, 0, CW, CH);
  drawTable();
  drawBalls();
  drawAim();
  drawHUD();
  drawMessage();
  drawSpinUI();
  drawPowerBar();
  if (gameOver) drawGameOver();
}

/* ================================= LOOP ================================= */
let last = performance.now();
let acc = 0;
const FIXED = FIXED_STEP;

function loop(now) {
  let dt = (now - last) / 1000;
  last = now;
  if (dt > 0.1) dt = 0.1;

  acc += dt;
  let guard = 0;
  while (acc >= FIXED && guard < 400) {
    update(FIXED);
    acc -= FIXED;
    guard++;
  }
  if (guard >= 400) acc = 0;

  draw();
  requestAnimationFrame(loop);
}

/* =============================== ENTRADA ================================ */
function getPos(e) {
  const r = canvas.getBoundingClientRect();
  const src = e.touches && e.touches.length ? e.touches[0] : e;
  return {
    x: (src.clientX - r.left) * (CW / r.width),
    y: (src.clientY - r.top) * (CH / r.height)
  };
}

function inSpinUI(x, y) {
  return Math.hypot(x - SPIN_UI.x, y - SPIN_UI.y) < SPIN_UI.r + 6;
}

function updateSpinFrom(x, y) {
  const dx = x - SPIN_UI.x;
  const dy = y - SPIN_UI.y;
  const dist = Math.hypot(dx, dy);
  const r = SPIN_UI.r * 0.85;
  if (dist < 1) {
    uiSpin.x = 0; uiSpin.y = 0;
    return;
  }
  const k = Math.min(1, dist / r) / dist;
  uiSpin.x = -dy * k;   // top(+) / back(-)
  uiSpin.y =  dx * k;   // right(+) / left(-)
}

function onMove(e) {
  const p = getPos(e);

  if (draggingSpin) {
    updateSpinFrom(p.x, p.y);
    return;
  }

  mouse.x = p.x - BORDER;
  mouse.y = p.y - BORDER;

  if (!charging && cueBall && cueBall.active && allStopped() && !gameOver) {
    aimAngle = Math.atan2(mouse.y - cueBall.y, mouse.x - cueBall.x);
  }
}

function onDown(e) {
  e.preventDefault();
  audio.ensureAudio();
  const p = getPos(e);

  // Prioridade: spin UI
  if (inSpinUI(p.x, p.y)) {
    draggingSpin = true;
    updateSpinFrom(p.x, p.y);
    return;
  }

  if (gameOver || !cueBall || !cueBall.active || !allStopped()) return;
  onMove(e);
  charging = true;
  power = 0;
}

function onUp(e) {
  if (draggingSpin) {
    draggingSpin = false;
    return;
  }
  if (!charging) return;
  e.preventDefault();
  charging = false;
  shoot();
}

canvas.addEventListener("mousemove", onMove);
canvas.addEventListener("mousedown", onDown);
window.addEventListener("mouseup", onUp);

canvas.addEventListener("touchstart", (e) => { onMove(e); onDown(e); }, { passive: false });
canvas.addEventListener("touchmove", (e) => { e.preventDefault(); onMove(e); }, { passive: false });
canvas.addEventListener("touchend", onUp, { passive: false });

// Teclado
window.addEventListener("keydown", (e) => {
  if (e.key === "ArrowLeft")  { aimAngle -= 0.035; e.preventDefault(); }
  if (e.key === "ArrowRight") { aimAngle += 0.035; e.preventDefault(); }
  if (e.key === "Escape" && charging) { charging = false; power = 0; }
  if (e.key === " " && !charging && allStopped() && !gameOver && cueBall && cueBall.active) {
    audio.ensureAudio();
    e.preventDefault();
    charging = true; power = 0;
  }
});
window.addEventListener("keyup", (e) => {
  if (e.key === " " && charging) { e.preventDefault(); charging = false; shoot(); }
});

window.addEventListener("blur", () => { if (charging) { charging = false; power = 0; } });

/* ================================ MODOS ================================= */
function updateModeButtons() {
  document.getElementById("modePractice").classList.toggle("active", gameMode === "practice");
  document.getElementById("mode8ball").classList.toggle("active", gameMode === "8ball");
}

document.getElementById("modePractice").addEventListener("click", () => {
  gameMode = "practice";
  updateModeButtons();
  resetGame();
});
document.getElementById("mode8ball").addEventListener("click", () => {
  gameMode = "8ball";
  updateModeButtons();
  resetGame();
});

document.getElementById("reset").addEventListener("click", () => {
  resetGame();
  last = performance.now();
  acc = 0;
});

/* ================================= INÍCIO =============================== */
updateModeButtons();
resetGame();
requestAnimationFrame(loop);
}
