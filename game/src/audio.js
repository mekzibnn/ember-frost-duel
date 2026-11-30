// Audio: fully synthesized WebAudio SFX + a slow bass music loop.
// No audio files, no network. Everything is guarded so the game runs
// fine in headless browsers where AudioContext does not exist.

export class AudioEngine {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.muted = false;
    this.volume = 0.5;
    this.musicOn = false;
    this.musicStep = 0;
    this.nextNoteT = 0;
    this.noiseBuf = null;
  }

  ensure() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
      return true;
    }
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return false;
      this.ctx = new AC();
      this.master = this.ctx.createGain();
      this.master.gain.value = this.volume;
      this.master.connect(this.ctx.destination);
      const len = this.ctx.sampleRate;
      this.noiseBuf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const d = this.noiseBuf.getChannelData(0);
      for (let i = 0; i < len; i += 1) d[i] = Math.random() * 2 - 1;
      return true;
    } catch (e) {
      return false;
    }
  }

  setMuted(m) {
    this.muted = m;
    if (this.master) this.master.gain.value = m ? 0 : this.volume;
  }

  // Master volume 0..1 (default 0.5); applies immediately, even muted.
  setVolume(v) {
    this.volume = Math.max(0, Math.min(1, v));
    if (this.master && !this.muted) this.master.gain.value = this.volume;
  }

  tone(freq, dur, type, gain, slideTo) {
    if (!this.ensure() || this.muted) return;
    try {
      const t0 = this.ctx.currentTime;
      const o = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      o.type = type || 'sine';
      o.frequency.setValueAtTime(freq, t0);
      if (slideTo) o.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t0 + dur);
      g.gain.setValueAtTime(gain || 0.2, t0);
      g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
      o.connect(g);
      g.connect(this.master);
      o.start(t0);
      o.stop(t0 + dur + 0.02);
    } catch (e) { /* headless: ignore */ }
  }

  noise(dur, filterFreq, gain, type) {
    if (!this.ensure() || this.muted) return;
    try {
      const t0 = this.ctx.currentTime;
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuf;
      src.loop = true;
      const f = this.ctx.createBiquadFilter();
      f.type = type || 'bandpass';
      f.frequency.value = filterFreq || 1200;
      f.Q.value = 0.8;
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(gain || 0.25, t0);
      g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
      src.connect(f);
      f.connect(g);
      g.connect(this.master);
      src.start(t0);
      src.stop(t0 + dur + 0.02);
    } catch (e) { /* headless: ignore */ }
  }

  swing() {
    this.noise(0.12, 2400, 0.12, 'highpass');
  }
  hit(heavy) {
    if (heavy) {
      this.tone(90, 0.22, 'sine', 0.5, 40);
      this.noise(0.16, 900, 0.4, 'lowpass');
    } else {
      this.tone(160, 0.1, 'triangle', 0.3, 70);
      this.noise(0.08, 1600, 0.25);
    }
  }
  block() {
    this.tone(620, 0.08, 'square', 0.12, 420);
    this.noise(0.05, 3200, 0.12, 'highpass');
  }
  jump() {
    this.tone(280, 0.12, 'sine', 0.1, 520);
  }
  dash() {
    this.noise(0.14, 1800, 0.12, 'bandpass');
  }
  surge() {
    this.tone(180, 0.5, 'sawtooth', 0.2, 720);
    this.noise(0.4, 800, 0.2, 'lowpass');
  }
  ko() {
    this.tone(70, 0.7, 'sine', 0.55, 28);
    this.noise(0.5, 400, 0.4, 'lowpass');
  }
  bell() {
    this.tone(880, 0.35, 'sine', 0.22);
    this.tone(1320, 0.3, 'sine', 0.1);
  }
  click() {
    this.tone(700, 0.06, 'square', 0.1);
  }

  startMusic() {
    if (this.musicOn) return;
    this.musicOn = true;
    this.musicStep = 0;
    if (this.ensure()) this.nextNoteT = this.ctx.currentTime + 0.1;
  }

  // Slow minor-key bass loop, scheduled a little ahead of time.
  update() {
    if (!this.musicOn || !this.ctx || this.muted) return;
    try {
      const bass = [55, 55, 65.41, 49, 55, 55, 73.42, 65.41];
      while (this.nextNoteT < this.ctx.currentTime + 0.25) {
        const f = bass[this.musicStep % bass.length];
        const t0 = this.nextNoteT;
        const o = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        o.type = 'triangle';
        o.frequency.value = f;
        g.gain.setValueAtTime(0.0001, t0);
        g.gain.exponentialRampToValueAtTime(0.11, t0 + 0.05);
        g.gain.exponentialRampToValueAtTime(0.001, t0 + 0.42);
        o.connect(g);
        g.connect(this.master);
        o.start(t0);
        o.stop(t0 + 0.45);
        this.musicStep += 1;
        this.nextNoteT += 0.46;
      }
    } catch (e) { /* headless: ignore */ }
  }
}
