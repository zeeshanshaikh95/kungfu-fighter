// Tiny synthesized sound kit: no asset files, everything is built from
// oscillators and a noise buffer. The context is created on the first key
// press so browsers do not block it.

class Sound {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.noise = null;
    this.enabled = true;
    this.volume = 0.55;
  }

  init() {
    if (this.ctx) return;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();
    this.master = this.ctx.createGain();
    this.master.gain.value = this.enabled ? this.volume : 0;
    this.master.connect(this.ctx.destination);

    const len = Math.floor(this.ctx.sampleRate * 0.6);
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    this.noise = buf;
  }

  resume() {
    if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume();
  }

  toggle() {
    this.enabled = !this.enabled;
    if (this.master) this.master.gain.value = this.enabled ? this.volume : 0;
    return this.enabled;
  }

  tone(freq, dur, type = 'sine', gain = 0.18, slideTo = null) {
    if (!this.ctx || !this.enabled) return;
    const t0 = this.ctx.currentTime;
    const o = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, t0);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(Math.max(22, slideTo), t0 + dur);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(gain, t0 + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    o.connect(g);
    g.connect(this.master);
    o.start(t0);
    o.stop(t0 + dur + 0.03);
  }

  hiss(dur, freq, gain = 0.2, type = 'bandpass', q = 1.1) {
    if (!this.ctx || !this.enabled) return;
    const t0 = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noise;
    const filter = this.ctx.createBiquadFilter();
    filter.type = type;
    filter.frequency.setValueAtTime(freq, t0);
    filter.frequency.exponentialRampToValueAtTime(Math.max(120, freq * 0.35), t0 + dur);
    filter.Q.value = q;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(gain, t0);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    src.connect(filter);
    filter.connect(g);
    g.connect(this.master);
    src.start(t0);
    src.stop(t0 + dur + 0.02);
  }

  jab() {
    this.hiss(0.09, 2400, 0.3);
    this.tone(240, 0.07, 'triangle', 0.12, 150);
  }

  kick() {
    this.hiss(0.13, 1500, 0.34);
    this.tone(150, 0.12, 'triangle', 0.16, 80);
  }

  heavy() {
    this.hiss(0.2, 900, 0.42);
    this.tone(110, 0.22, 'sine', 0.32, 44);
    this.tone(320, 0.1, 'square', 0.07, 120);
  }

  block() {
    this.hiss(0.1, 3200, 0.3, 'highpass', 0.6);
    this.tone(680, 0.09, 'square', 0.07, 420);
  }

  whoosh() {
    this.hiss(0.18, 700, 0.22, 'lowpass', 0.8);
  }

  jump() {
    this.tone(300, 0.12, 'sine', 0.1, 620);
    this.hiss(0.1, 700, 0.12, 'lowpass');
  }

  fire() {
    this.tone(180, 0.28, 'sawtooth', 0.18, 640);
    this.hiss(0.26, 1400, 0.22);
  }

  super() {
    this.tone(90, 0.55, 'sawtooth', 0.2, 200);
    this.tone(180, 0.5, 'sine', 0.16, 420);
    this.hiss(0.5, 2600, 0.28, 'bandpass', 0.6);
  }

  ko() {
    this.tone(420, 0.6, 'sawtooth', 0.22, 60);
    this.tone(210, 0.8, 'sine', 0.16, 40);
    this.hiss(0.5, 500, 0.3, 'lowpass');
  }

  bell() {
    this.tone(880, 0.5, 'sine', 0.14, 820);
    this.tone(1320, 0.4, 'sine', 0.08, 1200);
  }

  select() {
    this.tone(720, 0.07, 'square', 0.09, 900);
  }

  confirm() {
    this.tone(560, 0.1, 'square', 0.1, 840);
    this.tone(1120, 0.12, 'sine', 0.07, 1320);
  }
}

export const audio = new Sound();
