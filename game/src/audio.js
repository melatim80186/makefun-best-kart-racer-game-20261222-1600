// Synthesised sound: engine, drift sparks, pickups, boosts, bumps,
// countdown and fanfare — no audio files, silent until first input.
// One clear job: every noise the game makes, from oscillators and noise.

export class KartAudio {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.engineOsc = null;
    this.engineGain = null;
  }

  // Browsers require a gesture; the menu click / first key starts us.
  unlock() {
    if (this.ctx) { this.ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();
    this.master = this.ctx.createGain();
    this.master.gain.value = 0.5;
    this.master.connect(this.ctx.destination);
    this.startEngine();
  }

  toggleMute() {
    this.muted = !this.muted;
    if (this.master) this.master.gain.value = this.muted ? 0 : 0.5;
    return this.muted;
  }

  startEngine() {
    const ctx = this.ctx;
    this.engineOsc = ctx.createOscillator();
    this.engineOsc.type = 'sawtooth';
    this.engineFilter = ctx.createBiquadFilter();
    this.engineFilter.type = 'lowpass';
    this.engineFilter.frequency.value = 700;
    this.engineGain = ctx.createGain();
    this.engineGain.gain.value = 0;
    this.engineOsc.connect(this.engineFilter).connect(this.engineGain).connect(this.master);
    this.engineOsc.start();
  }

  // speedPct 0..1.3, drifting adds a sparkle of filtered noise.
  updateEngine(speedPct, drifting, boosting) {
    if (!this.ctx || !this.engineOsc) return;
    const t = this.ctx.currentTime;
    const freq = 55 + speedPct * 165 + (boosting ? 40 : 0);
    this.engineOsc.frequency.setTargetAtTime(freq, t, 0.06);
    this.engineFilter.frequency.setTargetAtTime(500 + speedPct * 1600, t, 0.08);
    this.engineGain.gain.setTargetAtTime(0.028 + speedPct * 0.05, t, 0.1);
    if (drifting && Math.random() < 0.3) this.noiseBurst(0.05, 3200, 0.012);
  }

  tone(freq, dur, type = 'square', vol = 0.12, slideTo = null, delay = 0) {
    if (!this.ctx) return;
    const ctx = this.ctx;
    const t0 = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
    gain.gain.setValueAtTime(vol, t0);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(gain).connect(this.master);
    osc.start(t0);
    osc.stop(t0 + dur + 0.02);
  }

  noiseBurst(dur, filterFreq, vol, delay = 0) {
    if (!this.ctx) return;
    const ctx = this.ctx;
    const t0 = ctx.currentTime + delay;
    const buffer = ctx.createBuffer(1, Math.max(1, ctx.sampleRate * dur), ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / data.length);
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = filterFreq;
    const gain = ctx.createGain();
    gain.gain.value = vol;
    src.connect(filter).connect(gain).connect(this.master);
    src.start(t0);
  }
}

// Named cues the race layer fires by event tag.
KartAudio.prototype.cue = function cue(name) {
  if (!this.ctx) return;
  switch (name) {
    case 'countBeep': this.tone(440, 0.16, 'square', 0.14); break;
    case 'countGo':
      this.tone(880, 0.5, 'square', 0.16);
      this.tone(1320, 0.5, 'triangle', 0.1, null, 0.02);
      break;
    case 'pickup':
      this.tone(660, 0.09, 'triangle', 0.14);
      this.tone(990, 0.12, 'triangle', 0.14, null, 0.07);
      break;
    case 'itemReady': this.tone(1175, 0.14, 'triangle', 0.13, 1568); break;
    case 'boost':
      this.noiseBurst(0.55, 900, 0.16);
      this.tone(220, 0.5, 'sawtooth', 0.07, 660);
      break;
    case 'driftTier': this.tone(1568, 0.1, 'sine', 0.1, 2093); break;
    case 'bump': this.noiseBurst(0.14, 240, 0.2); this.tone(90, 0.16, 'sine', 0.18, 55); break;
    case 'spinOut': this.tone(720, 0.7, 'square', 0.1, 140); break;
    case 'shieldPop': this.tone(1046, 0.22, 'sine', 0.14, 523); break;
    case 'shellFire': this.noiseBurst(0.4, 1800, 0.12); this.tone(523, 0.35, 'sawtooth', 0.05, 1046); break;
    case 'oilDrop': this.tone(330, 0.2, 'sine', 0.1, 165); break;
    case 'lap':
      this.tone(784, 0.14, 'triangle', 0.14);
      this.tone(1046, 0.22, 'triangle', 0.14, null, 0.12);
      break;
    case 'finalLap':
      [784, 988, 1175].forEach((f, i) => this.tone(f, 0.18, 'triangle', 0.15, null, i * 0.12));
      break;
    case 'fanfare':
      [523, 659, 784, 1046, 784, 1046].forEach((f, i) =>
        this.tone(f, 0.34, 'triangle', 0.16, null, i * 0.17));
      break;
    case 'click': this.tone(880, 0.06, 'triangle', 0.1); break;
    default: break;
  }
};
