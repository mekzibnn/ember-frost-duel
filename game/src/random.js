// Deterministic seeded RNG (mulberry32). Every random choice in the game
// and in screenshots goes through this so staged shots reproduce exactly.

export function mulberry32(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export class RNG {
  constructor(seed) {
    this.seed = seed >>> 0;
    this.next = mulberry32(this.seed);
  }
  // Re-seed to the original seed (replay the same sequence).
  reset() {
    this.next = mulberry32(this.seed);
  }
  // float in [0, 1)
  f() {
    return this.next();
  }
  // float in [a, b)
  range(a, b) {
    return a + (b - a) * this.next();
  }
  // integer in [a, b]
  int(a, b) {
    return Math.floor(this.range(a, b + 1));
  }
  pick(arr) {
    return arr[Math.floor(this.next() * arr.length)];
  }
  // deterministic 1-D hash noise in [0,1) for a given index + time
  static hash(i, t) {
    const s = Math.sin(i * 127.1 + t * 0.37) * 43758.5453;
    return s - Math.floor(s);
  }
}
