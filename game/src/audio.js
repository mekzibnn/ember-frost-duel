// Sound: every effect is synthesized with WebAudio oscillators and noise —
// no audio files, no network. The context only starts after the first user
// interaction (a click or a key), per browser rules; before that every call
// is a silent no-op. Music is a tiny bass + hat loop that can be muted
// with M.

export class SoundEngine {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.musicGain = null;
    this.muted = false;
    this.musicOn = false;
    this.musicTimer = null;
    this.musicStep = 0;
    // A slow dawn-duel bass line: root notes in Hz.
    this.bassLine = [55, 55, 65.41, 49, 55, 55, 73.42, 65.41];
    this.beatSeconds = 0.42;
  }

  ensure() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') this.ctx.resume();
      return true;
    }
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return false;
      this.ctx = new AC();
      this.master = this.ctx.createGain();
      this.master.gain.value = 0.5;
      this.master.connect(this.ctx.destination);
      this.musicGain = this.ctx.createGain();
      this.musicGain.gain.value = 0.16;
      this.musicGain.connect(this.master);
      return true;
    } catch {
      return false;
    }
  }

  setMuted(m) {
    this.muted = m;
    if (this.master) this.master.gain.value = m ? 0 : 0.5;
  }

  // Seconds per beat. Main raises the tempo in the last ten seconds of a
  // round so the music tightens with the timer; the scheduler reads the
  // live value on every tick.
  setTempo(secondsPerBeat) {
    this.beatSeconds = secondsPerBeat;
  }

  // One oscillator blip with an optional pitch slide.
  tone(freq, endFreq, dur, type = 'sine', vol = 0.3, when = 0) {
    if (!this.ctx || this.muted) return;
    const t0 = this.ctx.currentTime + when;
    const o = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, t0);
    if (endFreq !== freq) o.frequency.exponentialRampToValueAtTime(Math.max(1, endFreq), t0 + dur);
    g.gain.setValueAtTime(vol, t0);
    g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    o.connect(g);
    g.connect(this.master);
    o.start(t0);
    o.stop(t0 + dur + 0.02);
  }

  // Filtered noise burst (hits, whooshes, fire).
  noise(dur, vol = 0.3, filterFreq = 1200, type = 'lowpass', when = 0) {
    if (!this.ctx || this.muted) return;
    const t0 = this.ctx.currentTime + when;
    const len = Math.max(1, Math.floor(this.ctx.sampleRate * dur));
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    const f = this.ctx.createBiquadFilter();
    f.type = type;
    f.frequency.value = filterFreq;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(vol, t0);
    g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    src.connect(f);
    f.connect(g);
    g.connect(this.master);
    src.start(t0);
  }

  play(name) {
    if (!this.ctx) return;
    switch (name) {
      case 'jab':
        this.tone(190, 90, 0.07, 'square', 0.22);
        this.noise(0.05, 0.14, 2400, 'bandpass');
        break;
      case 'heavy':
        this.tone(110, 38, 0.28, 'sine', 0.5);
        this.noise(0.18, 0.3, 500);
        break;
      case 'block':
        this.tone(880, 840, 0.09, 'triangle', 0.25);
        this.tone(1318, 1260, 0.07, 'triangle', 0.14);
        break;
      case 'jump':
        this.tone(280, 620, 0.13, 'sine', 0.12);
        break;
      case 'dash':
        this.noise(0.12, 0.12, 3000, 'highpass');
        break;
      case 'surgeFire':
        this.noise(0.5, 0.35, 900);
        this.tone(220, 90, 0.45, 'sawtooth', 0.16);
        break;
      case 'surgeIce':
        this.tone(1250, 1900, 0.4, 'sine', 0.14);
        this.tone(1560, 2200, 0.35, 'triangle', 0.1);
        this.noise(0.3, 0.12, 5000, 'highpass');
        break;
      case 'ko':
        this.tone(70, 30, 0.7, 'sine', 0.6);
        this.noise(0.5, 0.4, 300);
        this.tone(98, 49, 0.9, 'sine', 0.3, 0.12);
        break;
      case 'bell':
        this.tone(660, 660, 0.9, 'sine', 0.25);
        this.tone(990, 990, 0.7, 'sine', 0.15);
        break;
      case 'click':
        this.tone(700, 900, 0.05, 'square', 0.12);
        break;
      default:
        break;
    }
  }

  startMusic() {
    if (!this.ctx || this.musicOn) return;
    this.musicOn = true;
    this.musicStep = 0;
    const tick = () => {
      if (!this.musicOn) return;
      const step = this.musicStep++;
      const note = this.bassLine[step % this.bassLine.length];
      // Bass on the beat, a soft hat tick between beats.
      this.toneAt(note, 0.3, 'triangle', 0.5, this.musicGain);
      this.noiseAt(0.03, 0.05, 6000, 'highpass', this.musicGain, this.beatSeconds / 2);
      this.musicTimer = setTimeout(tick, this.beatSeconds * 1000);
    };
    tick();
  }

  stopMusic() {
    this.musicOn = false;
    if (this.musicTimer) clearTimeout(this.musicTimer);
    this.musicTimer = null;
  }

  toneAt(freq, dur, type, vol, dest) {
    if (!this.ctx || this.muted) return;
    const t0 = this.ctx.currentTime;
    const o = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    o.type = type;
    o.frequency.value = freq;
    g.gain.setValueAtTime(vol, t0);
    g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    o.connect(g);
    g.connect(dest);
    o.start(t0);
    o.stop(t0 + dur + 0.02);
  }

  noiseAt(dur, vol, filterFreq, type, dest, when = 0) {
    if (!this.ctx || this.muted) return;
    const t0 = this.ctx.currentTime + when;
    const len = Math.max(1, Math.floor(this.ctx.sampleRate * dur));
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    const f = this.ctx.createBiquadFilter();
    f.type = type;
    f.frequency.value = filterFreq;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(vol, t0);
    g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    src.connect(f);
    f.connect(g);
    g.connect(dest);
    src.start(t0);
  }
}
