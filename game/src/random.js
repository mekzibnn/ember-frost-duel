// Seeded RNG (mulberry32) so screenshot staging and the CPU can play the
// exact same sequence twice from one seed. Visual-only effects may use
// Math.random, but anything that changes the fight must come from here.

export class Rng {
  constructor(seed = 1) {
    this.state = seed >>> 0;
    if (this.state === 0) this.state = 0x9e3779b9;
  }

  // Next float in [0, 1).
  next() {
    let t = (this.state += 0x6d2b79f5);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }

  // Integer in [min, max).
  int(min, max) {
    return min + Math.floor(this.next() * (max - min));
  }

  // Float in [min, max).
  range(min, max) {
    return min + this.next() * (max - min);
  }

  // True with probability p (0..1).
  chance(p) {
    return this.next() < p;
  }

  // A random direction in radians, for sparks and bursts.
  angle() {
    return this.next() * Math.PI * 2;
  }

  // One element of an array, uniformly.
  pick(list) {
    return list[Math.floor(this.next() * list.length)];
  }

  // A fresh Rng whose stream continues from this one.
  fork() {
    return new Rng(this.int(1, 0x7fffffff));
  }
}

// A throwaway RNG for cosmetic-only jitter (screen shake, embers) that must
// never influence the fight. Kept separate so cosmetic calls cannot shift
// the deterministic stream.
export const cosmetic = {
  range(min, max) {
    return min + Math.random() * (max - min);
  },
};
