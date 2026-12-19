export class OnlineClient {
  constructor({ onState = () => {}, onStatus = () => {} } = {}) {
    this.onState = onState;
    this.onStatus = onStatus;
    this.session = null;
    this.events = null;
    this.closedByUser = false;
  }

  async request(path, options = {}) {
    const response = await fetch(path, {
      ...options,
      headers: {
        accept: "application/json",
        ...(options.body ? { "content-type": "application/json" } : {}),
        ...options.headers
      }
    });
    const payload = await response.json().catch(() => ({}));
    if (!response.ok) {
      const error = new Error(payload.error || `Falha na conexão (${response.status}).`);
      error.status = response.status;
      throw error;
    }
    return payload;
  }

  async create(mode, name) {
    const session = await this.request("/api/rooms", {
      method: "POST",
      body: JSON.stringify({ mode, name })
    });
    this.session = session;
    return session;
  }

  async join(code, name) {
    const session = await this.request(`/api/rooms/${encodeURIComponent(code.trim().toUpperCase())}/join`, {
      method: "POST",
      body: JSON.stringify({ name })
    });
    this.session = session;
    return session;
  }

  connect(session = this.session) {
    if (!session?.code || !session?.playerId) {
      throw new Error("Sessão online inválida.");
    }
    this.disconnect();
    this.session = session;
    this.closedByUser = false;
    this.onStatus("Conectando à sala...");
    const url = `/api/rooms/${encodeURIComponent(session.code)}/events?playerId=${encodeURIComponent(session.playerId)}`;
    this.events = new EventSource(url);
    this.events.addEventListener("state", event => {
      try {
        this.onState(JSON.parse(event.data));
      } catch {
        this.onStatus("O servidor enviou um estado inválido.");
      }
    });
    this.events.onopen = () => this.onStatus("Conectado à sala.");
    this.events.onerror = () => {
      if (!this.closedByUser) this.onStatus("Conexão instável. Tentando reconectar...");
    };
  }

  async fetchLeaderboard() {
    return this.request("/api/leaderboard");
  }

  async shoot({ angle, power, spinX = 0, spinY = 0 }) {
    if (!this.session) throw new Error("Entre em uma sala antes de jogar.");
    return this.request(`/api/rooms/${encodeURIComponent(this.session.code)}/action`, {
      method: "POST",
      body: JSON.stringify({
        playerId: this.session.playerId,
        angle,
        power,
        spinX,
        spinY
      })
    });
  }

  disconnect() {
    if (this.events) {
      this.closedByUser = true;
      this.events.close();
      this.events = null;
    }
    this.session = null;
  }
}
