const KEY = "sinuca.tableclub.stats.v2";
const EMPTY = Object.freeze({ games: 0, wins: 0, best: null, totalShots: 0, history: [] });

export class StatsStore {
  constructor(storage) {
    if (storage !== undefined) {
      this.storage = storage;
      return;
    }
    try {
      this.storage = globalThis.localStorage ?? null;
    } catch {
      this.storage = null;
    }
  }

  read() {
    try {
      if (!this.storage) return { ...EMPTY, history: [] };
      const saved = JSON.parse(this.storage.getItem(KEY) || "{}");
      return {
        ...EMPTY,
        ...saved,
        games: Number.isFinite(saved.games) ? saved.games : 0,
        wins: Number.isFinite(saved.wins) ? saved.wins : 0,
        best: Number.isFinite(saved.best) ? saved.best : null,
        totalShots: Number.isFinite(saved.totalShots) ? saved.totalShots : 0,
        history: Array.isArray(saved.history) ? saved.history.slice(0, 20) : []
      };
    } catch {
      return { ...EMPTY, history: [] };
    }
  }

  write(stats) {
    try {
      this.storage?.setItem(KEY, JSON.stringify(stats));
    } catch {
      // Storage can be disabled or full. The current session still works.
    }
    return stats;
  }

  saveShot() {
    const stats = this.read();
    stats.totalShots += 1;
    return this.write(stats);
  }

  finish(won, shots, metadata = {}) {
    const stats = this.read();
    stats.games += 1;
    if (won) stats.wins += 1;
    if (won && (stats.best === null || shots < stats.best)) stats.best = shots;

    stats.history.unshift({
      date: new Date().toISOString(),
      mode: metadata.mode ?? "practice",
      opponent: metadata.opponent ?? "none",
      shots: Number.isFinite(shots) ? shots : 0,
      outcome: won ? "win" : "loss"
    });
    stats.history = stats.history.slice(0, 20);
    return this.write(stats);
  }

  clear() {
    try {
      this.storage?.removeItem(KEY);
    } catch {
      // Clearing history must not block a new session.
    }
    return { ...EMPTY, history: [] };
  }
}
