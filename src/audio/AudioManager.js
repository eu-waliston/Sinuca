export class AudioManager {
  constructor() { this.audioCtx = null; this.lastBallSound = 0; }




ensureAudio() {
  if (!this.audioCtx) {
    try { this.audioCtx = new (window.AudioContext || window.webkitAudioContext)(); }
    catch (e) { this.audioCtx = null; }
  }
  if (this.audioCtx && this.audioCtx.state === "suspended") this.audioCtx.resume();
}

playSound(type, volume = 1) {
  if (!this.audioCtx || this.audioCtx.state !== "running") return;
  const now = this.audioCtx.currentTime;
  const gain = this.audioCtx.createGain();
  gain.connect(this.audioCtx.destination);

  if (type === "ball") {
    if (performance.now() < this.lastBallSound) return;
    this.lastBallSound = performance.now() + 22;
    const osc = this.audioCtx.createOscillator();
    osc.type = "sine";
    osc.frequency.setValueAtTime(900, now);
    osc.frequency.exponentialRampToValueAtTime(380, now + 0.015);
    gain.gain.setValueAtTime(0.11 * volume, now);
    gain.gain.exponentialRampToValueAtTime(0.0008, now + 0.045);
    osc.connect(gain); osc.start(now); osc.stop(now + 0.05);
  } else if (type === "wall") {
    const osc = this.audioCtx.createOscillator();
    osc.type = "triangle";
    osc.frequency.setValueAtTime(180, now);
    osc.frequency.exponentialRampToValueAtTime(70, now + 0.04);
    gain.gain.setValueAtTime(0.09 * volume, now);
    gain.gain.exponentialRampToValueAtTime(0.0008, now + 0.09);
    osc.connect(gain); osc.start(now); osc.stop(now + 0.1);
  } else if (type === "pocket") {
    const osc = this.audioCtx.createOscillator();
    osc.type = "sine";
    osc.frequency.setValueAtTime(190, now);
    osc.frequency.exponentialRampToValueAtTime(55, now + 0.16);
    gain.gain.setValueAtTime(0.18 * volume, now);
    gain.gain.exponentialRampToValueAtTime(0.0008, now + 0.22);
    osc.connect(gain); osc.start(now); osc.stop(now + 0.24);
  } else if (type === "cue") {
    const osc = this.audioCtx.createOscillator();
    osc.type = "square";
    osc.frequency.setValueAtTime(1100, now);
    osc.frequency.exponentialRampToValueAtTime(280, now + 0.025);
    gain.gain.setValueAtTime(0.13 * volume, now);
    gain.gain.exponentialRampToValueAtTime(0.0008, now + 0.07);
    osc.connect(gain); osc.start(now); osc.stop(now + 0.08);
  }
}


}
