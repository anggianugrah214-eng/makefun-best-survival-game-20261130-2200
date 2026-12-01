// Emberfall Vale — synthesized sound. One clear job: every sound effect is
// built with the Web Audio API at run time, so the game ships no audio files
// and plays fully offline. Nothing here loads anything.

export class SoundEngine {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.fireNodes = null;
  }

  // Browsers only allow audio after a user gesture; call from the first click.
  unlock() {
    if (!this.ctx) {
      try {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return;
        this.ctx = new AC();
      } catch {
        return;
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') void this.ctx.resume();
  }

  toggleMute() {
    this.muted = !this.muted;
    return this.muted;
  }

  tone(freq, dur, type = 'sine', vol = 0.12, slideTo = null, delay = 0) {
    if (!this.ctx || this.muted) return;
    const t0 = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo !== null) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t0 + dur);
    gain.gain.setValueAtTime(vol, t0);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(gain).connect(this.ctx.destination);
    osc.start(t0);
    osc.stop(t0 + dur + 0.02);
  }

  noise(dur, vol = 0.1, lowpass = 1200, delay = 0) {
    if (!this.ctx || this.muted) return;
    const t0 = this.ctx.currentTime + delay;
    const len = Math.max(1, Math.floor(this.ctx.sampleRate * dur));
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = lowpass;
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(vol, t0);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    src.connect(filter).connect(gain).connect(this.ctx.destination);
    src.start(t0);
  }

  chop() {
    this.noise(0.08, 0.22, 900);
    this.tone(140, 0.08, 'triangle', 0.14, 70);
  }

  mine() {
    this.tone(320, 0.06, 'square', 0.06, 180);
    this.noise(0.05, 0.12, 2400);
  }

  pickup() {
    this.tone(660, 0.09, 'sine', 0.1, 990);
  }

  eat() {
    this.tone(300, 0.07, 'triangle', 0.12, 220);
    this.tone(240, 0.07, 'triangle', 0.1, 180, 0.08);
  }

  craft() {
    this.tone(523, 0.12, 'sine', 0.1);
    this.tone(784, 0.16, 'sine', 0.1, null, 0.1);
  }

  hurt() {
    this.tone(110, 0.25, 'sawtooth', 0.16, 55);
    this.noise(0.15, 0.14, 500);
  }

  swing() {
    this.noise(0.09, 0.07, 1800);
  }

  wolfHowl() {
    this.tone(420, 0.9, 'sawtooth', 0.05, 620);
    this.tone(630, 0.7, 'sine', 0.04, 840, 0.15);
  }

  place() {
    this.noise(0.12, 0.16, 700);
    this.tone(196, 0.14, 'triangle', 0.12, 130);
  }

  win() {
    [523, 659, 784, 1046].forEach((f, i) => this.tone(f, 0.35, 'sine', 0.1, null, i * 0.14));
  }

  lose() {
    [392, 330, 262, 196].forEach((f, i) => this.tone(f, 0.4, 'triangle', 0.1, null, i * 0.16));
  }

  dawn() {
    this.tone(392, 0.3, 'sine', 0.08, 523);
    this.tone(523, 0.4, 'sine', 0.07, null, 0.2);
  }
}
