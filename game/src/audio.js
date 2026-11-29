// All sound is synthesised here with WebAudio — oscillators and filtered
// noise, no audio files. The context only starts after a first gesture,
// and the fight music is a quiet bass-and-hat loop scheduled ahead.

export function createAudio() {
  let ctx = null;
  let master = null;
  let musicGain = null;
  let muted = false;
  let musicOn = false;
  let nextNote = 0;
  let step = 0;
  const BASS = [55, 55, 65.41, 49, 55, 55, 73.42, 65.41];

  function ensure() {
    if (ctx) {
      if (ctx.state === 'suspended') ctx.resume();
      return true;
    }
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return false;
      ctx = new AC();
      master = ctx.createGain();
      master.gain.value = muted ? 0 : 0.55;
      master.connect(ctx.destination);
      musicGain = ctx.createGain();
      musicGain.gain.value = 0.16;
      musicGain.connect(master);
      nextNote = ctx.currentTime + 0.1;
    } catch {
      return false;
    }
    return true;
  }

  function tone(freq, endFreq, dur, type, vol, when) {
    if (!ctx || !master) return;
    const t0 = when || ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (endFreq) osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), t0 + dur);
    g.gain.setValueAtTime(vol, t0);
    g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    osc.connect(g);
    g.connect(master);
    osc.start(t0);
    osc.stop(t0 + dur + 0.02);
  }

  function noise(dur, vol, filterFreq, sweepTo, type) {
    if (!ctx || !master) return;
    const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i += 1) data[i] = Math.random() * 2 - 1;
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const filter = ctx.createBiquadFilter();
    filter.type = type || 'lowpass';
    filter.frequency.setValueAtTime(filterFreq, ctx.currentTime);
    if (sweepTo) filter.frequency.exponentialRampToValueAtTime(sweepTo, ctx.currentTime + dur);
    const g = ctx.createGain();
    g.gain.setValueAtTime(vol, ctx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + dur);
    src.connect(filter);
    filter.connect(g);
    g.connect(master);
    src.start();
  }

  return {
    ensure,
    get muted() {
      return muted;
    },
    toggleMute() {
      muted = !muted;
      if (master) master.gain.value = muted ? 0 : 0.55;
      return muted;
    },
    click() {
      tone(660, 520, 0.06, 'square', 0.12);
    },
    jab() {
      tone(230, 90, 0.08, 'square', 0.22);
      noise(0.06, 0.16, 1800, 500);
    },
    heavy() {
      tone(170, 46, 0.22, 'sine', 0.5);
      noise(0.16, 0.3, 900, 160);
    },
    block() {
      tone(1250, 1180, 0.09, 'sine', 0.2);
      tone(1870, 1750, 0.07, 'sine', 0.12);
    },
    jump() {
      noise(0.18, 0.12, 500, 2400, 'bandpass');
    },
    land(hard) {
      noise(hard ? 0.16 : 0.08, hard ? 0.3 : 0.14, 420, 120);
    },
    dash() {
      noise(0.12, 0.14, 900, 2600, 'bandpass');
    },
    surgeFire() {
      noise(0.5, 0.32, 700, 2600);
      tone(90, 220, 0.4, 'sawtooth', 0.16);
    },
    surgeIce() {
      tone(880, 1760, 0.35, 'sine', 0.16);
      tone(1320, 2200, 0.3, 'triangle', 0.1);
      noise(0.4, 0.14, 3200, 7000, 'highpass');
    },
    counter() {
      tone(1560, 1560, 0.1, 'square', 0.18);
      tone(2090, 2090, 0.14, 'square', 0.14, ctx ? ctx.currentTime + 0.07 : 0);
    },
    ko() {
      tone(120, 30, 0.7, 'sine', 0.6);
      noise(0.5, 0.4, 500, 90);
      tone(196, 98, 0.9, 'triangle', 0.2, ctx ? ctx.currentTime + 0.15 : 0);
    },
    bell() {
      tone(880, 880, 0.5, 'sine', 0.25);
      tone(1318, 1318, 0.4, 'sine', 0.12);
    },
    roundStart() {
      tone(523, 523, 0.12, 'square', 0.16);
      tone(784, 784, 0.22, 'square', 0.18, ctx ? ctx.currentTime + 0.12 : 0);
    },
    setMusic(on) {
      musicOn = on;
    },
    /** Schedule the next bass-and-hat notes; call every animation frame. */
    update() {
      if (!ctx || !musicOn || muted) return;
      // After a hidden tab or a suspended context, jump forward instead
      // of scheduling a burst of stale notes all at once.
      if (nextNote < ctx.currentTime - 0.1) nextNote = ctx.currentTime + 0.05;
      while (nextNote < ctx.currentTime + 0.18) {
        const freq = BASS[step % BASS.length];
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.value = freq;
        g.gain.setValueAtTime(0.5, nextNote);
        g.gain.exponentialRampToValueAtTime(0.001, nextNote + 0.24);
        osc.connect(g);
        g.connect(musicGain);
        osc.start(nextNote);
        osc.stop(nextNote + 0.26);
        if (step % 2 === 1) {
          const len = Math.floor(ctx.sampleRate * 0.03);
          const buf = ctx.createBuffer(1, len, ctx.sampleRate);
          const d = buf.getChannelData(0);
          for (let i = 0; i < len; i += 1) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
          const src = ctx.createBufferSource();
          src.buffer = buf;
          const hp = ctx.createBiquadFilter();
          hp.type = 'highpass';
          hp.frequency.value = 6000;
          const hg = ctx.createGain();
          hg.gain.value = 0.25;
          src.connect(hp);
          hp.connect(hg);
          hg.connect(musicGain);
          src.start(nextNote);
        }
        nextNote += 0.25;
        step += 1;
      }
    },
  };
}
