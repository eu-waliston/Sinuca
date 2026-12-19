import { TABLE, PHYSICS, POCKETS } from "../config.js";

const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
const EPSILON = 1e-8;

export class PhysicsEngine {
  step(balls, dt, onPocket = () => {}, onCollision = () => {}, onRail = () => {}) {
    if (!Number.isFinite(dt) || dt <= 0) return;
    const maxSpeed = balls.reduce((max, ball) => ball.active ? Math.max(max, ball.speed) : max, 0);
    const temporalSlices = Math.ceil(dt / (1 / 120));
    const travelSlices = Math.ceil(maxSpeed * dt / Math.max(1, TABLE.ballRadius * 0.45));
    const slices = Math.max(1, Math.min(32, temporalSlices, Math.max(1, travelSlices)));
    const slice = dt / slices;

    for (let frame = 0; frame < slices; frame++) {
      for (const ball of balls) {
        if (!ball.active) continue;
        const speed = ball.speed;
        if (speed <= PHYSICS.stop) {
          ball.vx = 0;
          ball.vy = 0;
          ball.spinX *= Math.max(0, 1 - PHYSICS.spinDecay * 2 * slice);
          ball.spinY *= Math.max(0, 1 - PHYSICS.spinDecay * 2 * slice);
          continue;
        }

        // Side spin bends the path gradually; top/back spin changes the
        // rolling/sliding transition instead of applying an arbitrary kick.
        if (Math.abs(ball.spinY) > 0.002) {
          const curve = ball.spinY * PHYSICS.spinCurve * slice * clamp(speed / 650, 0.25, 1.4);
          const cos = Math.cos(curve), sin = Math.sin(curve);
          const vx = ball.vx * cos - ball.vy * sin;
          ball.vy = ball.vx * sin + ball.vy * cos;
          ball.vx = vx;
        }

        const rolling = PHYSICS.rolling;
        const sliding = PHYSICS.sliding;
        const slideFactor = clamp(speed / PHYSICS.threshold, 0, 1);
        const spinFactor = 1 + clamp(ball.spinX, -1, 1) * 0.12;
        const deceleration = (rolling + (sliding - rolling) * slideFactor) * spinFactor;
        const nextSpeed = Math.max(0, speed - deceleration * slice);
        const ratio = nextSpeed / speed;
        ball.vx *= ratio;
        ball.vy *= ratio;
        ball.spinX *= Math.max(0, 1 - PHYSICS.spinDecay * slice);
        ball.spinY *= Math.max(0, 1 - PHYSICS.spinDecay * slice);
        ball.roll = (ball.roll + speed * slice / ball.r) % (Math.PI * 2);
        ball.x += ball.vx * slice;
        ball.y += ball.vy * slice;
      }

      // Multiple solver passes reduce residual overlap and tunnelling at
      // high relative speeds while keeping the fixed-step simulation stable.
      for (let pass = 0; pass < 3; pass++) this.collideBalls(balls, pass === 0 ? onCollision : () => {});
      this.resolveRailsAndPockets(balls, onPocket, onRail);
    }
  }

  resolveRailsAndPockets(balls, onPocket, onRail = () => {}) {
    for (const ball of balls) {
      if (!ball.active) continue;
      const pocket = POCKETS.find(p => Math.hypot(ball.x - p.x, ball.y - p.y) < p.r - ball.r * 0.12);
      if (pocket) {
        ball.active = false;
        ball.vx = ball.vy = 0;
        onPocket(ball);
        continue;
      }

      const nearPocket = (x, y) => POCKETS.some(p => Math.hypot(x - p.x, y - p.y) < p.r + 8);
      let railAxis = null;
      let railImpact = 0;
      if (ball.x < ball.r && !nearPocket(0, ball.y)) {
        ball.x = ball.r;
        railImpact = Math.abs(ball.vx);
        ball.vx = Math.abs(ball.vx) * PHYSICS.wall;
        ball.spinY *= -0.72;
        railAxis = "x";
      } else if (ball.x > TABLE.width - ball.r && !nearPocket(TABLE.width, ball.y)) {
        ball.x = TABLE.width - ball.r;
        railImpact = Math.abs(ball.vx);
        ball.vx = -Math.abs(ball.vx) * PHYSICS.wall;
        ball.spinY *= -0.72;
        railAxis = "x";
      }
      if (ball.y < ball.r && !nearPocket(ball.x, 0)) {
        ball.y = ball.r;
        railImpact = Math.max(railImpact, Math.abs(ball.vy));
        ball.vy = Math.abs(ball.vy) * PHYSICS.wall;
        ball.spinY *= -0.72;
        railAxis = railAxis ? "both" : "y";
      } else if (ball.y > TABLE.height - ball.r && !nearPocket(ball.x, TABLE.height)) {
        ball.y = TABLE.height - ball.r;
        railImpact = Math.max(railImpact, Math.abs(ball.vy));
        ball.vy = -Math.abs(ball.vy) * PHYSICS.wall;
        ball.spinY *= -0.72;
        railAxis = railAxis ? "both" : "y";
      }
      if (railAxis) onRail(ball, railAxis, railImpact);
    }
  }

  collideBalls(balls, onCollision = () => {}) {
    for (let i = 0; i < balls.length; i++) {
      for (let j = i + 1; j < balls.length; j++) {
        const a = balls[i], b = balls[j];
        if (!a.active || !b.active) continue;
        let dx = b.x - a.x, dy = b.y - a.y;
        const minDistance = a.r + b.r;
        let distanceSquared = dx * dx + dy * dy;
        if (distanceSquared >= minDistance * minDistance) continue;
        if (distanceSquared < EPSILON) {
          dx = minDistance;
          dy = 0;
          distanceSquared = minDistance * minDistance;
        }

        const distance = Math.sqrt(distanceSquared);
        const nx = dx / distance, ny = dy / distance;
        const overlap = minDistance - distance;
        // Equal-mass balls receive symmetric positional correction.
        const correction = Math.max(0, overlap - 0.001) * 0.52;
        a.x -= nx * correction;
        a.y -= ny * correction;
        b.x += nx * correction;
        b.y += ny * correction;

        const relativeNormal = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny;
        if (relativeNormal >= 0) continue;
        const impulse = -(1 + PHYSICS.ball) * relativeNormal * 0.5;
        a.vx -= impulse * nx;
        a.vy -= impulse * ny;
        b.vx += impulse * nx;
        b.vy += impulse * ny;

        // Tangential impulse models a small amount of throw from side spin.
        const cue = a.cue ? a : b.cue ? b : null;
        if (cue && Math.abs(cue.spinY) > 0.01) {
          const tangentX = -ny, tangentY = nx;
          const throwImpulse = clamp(cue.spinY * impulse * 0.12, -impulse * 0.16, impulse * 0.16);
          const sign = cue === a ? 1 : -1;
          a.vx -= tangentX * throwImpulse * sign;
          a.vy -= tangentY * throwImpulse * sign;
          b.vx += tangentX * throwImpulse * sign;
          b.vy += tangentY * throwImpulse * sign;
        }
        if (cue && Math.abs(cue.spinX) > 0.01) cue.spinX *= 0.28;
        onCollision(a, b, Math.abs(relativeNormal));
      }
    }
  }

  allStopped(balls) {
    return balls.every(ball => !ball.active || ball.speed < PHYSICS.stop + 0.01);
  }
}
