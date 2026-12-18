import { TABLE } from "../config.js";

const R = 22;
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const normAngle = angle => Math.atan2(Math.sin(angle), Math.cos(angle));

export class ShotPlanner {
  constructor(level = "ai-medium") {
    this.level = level;
    this.depth = level === "ai-hard" ? 3 : level === "ai-medium" ? 2 : 1;
  }

  choose(balls, options = {}) {
    const cue = balls.find(ball => ball.cue && ball.active);
    const targets = balls.filter(ball => ball.active && !ball.cue);
    if (!cue || !targets.length) return null;

    let eligible = targets;
    if (options.mode === "9ball") {
      const lowest = Math.min(...targets.map(ball => ball.number));
      eligible = targets.filter(ball => ball.number === lowest);
    }
    if (options.mode === "8ball" && options.group) {
      const group = options.group === "solids"
        ? [1, 2, 3, 4, 5, 6, 7]
        : [9, 10, 11, 12, 13, 14, 15];
      const own = targets.filter(ball => group.includes(ball.number));
      eligible = own.length ? own : targets.filter(ball => ball.number === 8);
    }

    const pockets = [
      { x: 0, y: 0 }, { x: TABLE.width / 2, y: 0 }, { x: TABLE.width, y: 0 },
      { x: 0, y: TABLE.height }, { x: TABLE.width / 2, y: TABLE.height },
      { x: TABLE.width, y: TABLE.height }
    ];
    const obstacles = targets;
    const candidates = [];

    for (const target of eligible) {
      for (const pocket of pockets) {
        const pocketVector = { x: pocket.x - target.x, y: pocket.y - target.y };
        const pocketDistance = Math.hypot(pocketVector.x, pocketVector.y);
        if (pocketDistance < 1) continue;
        const ux = pocketVector.x / pocketDistance, uy = pocketVector.y / pocketDistance;
        const ghost = { x: target.x - ux * (R + target.r), y: target.y - uy * (R + target.r) };
        if (ghost.x < 18 || ghost.x > TABLE.width - 18 || ghost.y < 18 || ghost.y > TABLE.height - 18) continue;

        const angle = Math.atan2(ghost.y - cue.y, ghost.x - cue.x);
        const cueDistance = dist(cue, ghost);
        if (cueDistance < 1) continue;
        const blockedCue = obstacles.some(ball => ball !== target &&
          this.segmentDistance(ball, cue, ghost) < ball.r + R * 0.9);
        const blockedPocket = obstacles.some(ball => ball !== target &&
          this.segmentDistance(ball, target, pocket) < ball.r + 2);
        if (blockedCue || blockedPocket) continue;

        const approach = Math.atan2(target.y - cue.y, target.x - cue.x);
        const cut = Math.abs(normAngle(angle - approach));
        const positionRisk = this.positionRisk(target, pocket, obstacles);
        const score = cueDistance + pocketDistance * 0.32 + cut * 190 + positionRisk;
        candidates.push({ angle, score, cut, cueDistance, pocketDistance, target, ghost });
      }
    }

    candidates.sort((a, b) => a.score - b.score);
    if (!candidates.length) return this.safeShot(cue, eligible);

    const rank = this.level === "ai-hard" ? 0
      : this.level === "ai-medium" ? Math.min(candidates.length - 1, Math.floor(candidates.length * 0.18))
      : Math.min(candidates.length - 1, Math.floor(candidates.length * 0.45));
    const shot = candidates[rank];
    const accuracy = this.level === "ai-hard" ? 1 : this.level === "ai-medium" ? 0.94 : 0.82;
    const spread = (1 - accuracy) * 0.22;
    const power = Math.max(0.2, Math.min(0.9, 0.24 + shot.cueDistance / 1050 + shot.pocketDistance / 2400));
    return {
      angle: shot.angle + (Math.random() - 0.5) * spread,
      power,
      target: shot.target.number,
      safety: false,
      plannedPosition: shot.ghost
    };
  }

  positionRisk(target, pocket, obstacles) {
    const towardPocket = Math.atan2(pocket.y - target.y, pocket.x - target.x);
    const exit = { x: target.x - Math.cos(towardPocket) * 65, y: target.y - Math.sin(towardPocket) * 65 };
    return obstacles.some(ball => ball !== target && dist(ball, exit) < ball.r * 2.8) ? 95 : 0;
  }

  segmentDistance(point, start, end) {
    const dx = end.x - start.x, dy = end.y - start.y, length = dx * dx + dy * dy;
    if (!length) return dist(point, start);
    const t = Math.max(0, Math.min(1, ((point.x - start.x) * dx + (point.y - start.y) * dy) / length));
    return Math.hypot(point.x - (start.x + t * dx), point.y - (start.y + t * dy));
  }

  safeShot(cue, targets) {
    const target = [...targets].sort((a, b) => dist(cue, a) - dist(cue, b))[0];
    return target ? {
      angle: Math.atan2(target.y - cue.y, target.x - cue.x),
      power: 0.35,
      target: target.number,
      safety: true
    } : null;
  }
}
