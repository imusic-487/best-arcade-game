// audio.js — every sound in VOID HARVEST is synthesized live with WebAudio.
// No audio files are loaded; nothing is fetched from the network.
export class SoundBank {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.muted = false;
    this.musicTimer = null;
    this.musicStep = 0;
  }

  ensure() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') void this.ctx.resume();
      return;
    }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();
    this.master = this.ctx.createGain();
    this.master.gain.value = 0.35;
    this.master.connect(this.ctx.destination);
  }

  setMuted(muted) {
    this.muted = muted;
    if (this.master) this.master.gain.value = muted ? 0 : 0.35;
  }

  tone(freqStart, freqEnd, duration, type, volume, when = 0) {
    if (!this.ctx || this.muted) return;
    const t0 = this.ctx.currentTime + when;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freqStart, t0);
    osc.frequency.exponentialRampToValueAtTime(Math.max(1, freqEnd), t0 + duration);
    gain.gain.setValueAtTime(volume, t0);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + duration);
    osc.connect(gain);
    gain.connect(this.master);
    osc.start(t0);
    osc.stop(t0 + duration + 0.02);
  }

  noise(duration, volume, filterFreq, when = 0) {
    if (!this.ctx || this.muted) return;
    const t0 = this.ctx.currentTime + when;
    const len = Math.max(1, Math.floor(this.ctx.sampleRate * duration));
    const buffer = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = this.ctx.createBufferSource();
    src.buffer = buffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = filterFreq;
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(volume, t0);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + duration);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.master);
    src.start(t0);
  }

  shoot() { this.tone(920, 240, 0.12, 'square', 0.16); }
  explodeBig() { this.noise(0.5, 0.5, 900); this.tone(160, 40, 0.45, 'sawtooth', 0.3); }
  explodeSmall() { this.noise(0.25, 0.3, 1400); this.tone(220, 60, 0.2, 'sawtooth', 0.18); }
  collect(comboStep) {
    const base = 520 + Math.min(comboStep, 8) * 60;
    this.tone(base, base * 1.5, 0.12, 'sine', 0.25);
    this.tone(base * 1.5, base * 2, 0.14, 'sine', 0.18, 0.07);
  }
  graze() { this.tone(1400, 1900, 0.08, 'triangle', 0.14); }
  hurt() { this.tone(300, 55, 0.5, 'sawtooth', 0.4); this.noise(0.4, 0.35, 700); }
  powerup() {
    this.tone(440, 440, 0.09, 'sine', 0.22);
    this.tone(660, 660, 0.09, 'sine', 0.22, 0.09);
    this.tone(880, 880, 0.16, 'sine', 0.22, 0.18);
  }
  waveClear() {
    this.tone(523, 523, 0.12, 'triangle', 0.25);
    this.tone(659, 659, 0.12, 'triangle', 0.25, 0.11);
    this.tone(784, 784, 0.22, 'triangle', 0.28, 0.22);
  }
  gameOver() {
    this.tone(392, 392, 0.22, 'triangle', 0.25);
    this.tone(311, 311, 0.22, 'triangle', 0.25, 0.22);
    this.tone(233, 180, 0.6, 'triangle', 0.28, 0.44);
  }

  // A quiet pulsing bass line that loops while the game runs.
  startMusic() {
    this.ensure();
    if (!this.ctx || this.musicTimer) return;
    const bassLine = [55, 0, 55, 0, 65.4, 0, 49, 0, 55, 0, 82.4, 0, 73.4, 0, 65.4, 0];
    this.musicTimer = window.setInterval(() => {
      if (this.muted || !this.ctx) return;
      const note = bassLine[this.musicStep % bassLine.length];
      this.musicStep++;
      if (note > 0) this.tone(note, note, 0.22, 'triangle', 0.12);
    }, 170);
  }

  stopMusic() {
    if (this.musicTimer) {
      window.clearInterval(this.musicTimer);
      this.musicTimer = null;
    }
  }
}
