// Effects: particles, sparks, debris, dust, floating damage numbers,
// impact rings, speed lines, dash afterimages and screen shake.
// Everything is spawned through the world's seeded RNG so staged
// screenshots reproduce exactly.

import { CFG } from './config.js';

// Effect colors per fighter id — every burst, spark and flash keys
// off the attacker, so new fighters read in their own element.
const FX_COLORS = {
  ember: {
    burst: ['#fff3b0', '#ffb347', '#ff5a3c', '#ff2a1e'],
    debris: '#ff7a2a', spark: '#ffd94d', flash: '#ffb347',
  },
  frost: {
    burst: ['#e8f4ff', '#aee6ff', '#5fb8f2', '#1d6fb8'],
    debris: '#7fd4ff', spark: '#bfe9ff', flash: '#8ef2ff',
  },
  gale: {
    burst: ['#eafff5', '#7ff2c8', '#2fd4a8', '#0e8f6b'],
    debris: '#2fd4a8', spark: '#c8ffe9', flash: '#7ff2c8',
  },
  boulder: {
    burst: ['#fff3d0', '#e8b23a', '#c98a3a', '#6b4a2f'],
    debris: '#c98a3a', spark: '#ffe9a8', flash: '#e8b23a',
  },
};
const fxCols = (kind) => FX_COLORS[kind] || FX_COLORS.frost;

export class Effects {
  constructor(rng) {
    this.rng = rng;
    this.particles = [];
    this.floats = [];
    this.rings = [];
    this.ghosts = [];
    this.lines = [];
    this.shakeMag = 0;
    this.shakeT = 0;
    this.time = 0;
  }

  shake(mag) {
    this.shakeMag = Math.max(this.shakeMag, mag);
    this.shakeT = 10;
  }

  shakeOffset() {
    if (this.shakeT <= 0) return { x: 0, y: 0 };
    const m = this.shakeMag * (this.shakeT / 10);
    return {
      x: (this.rng.f() - 0.5) * m * 2,
      y: (this.rng.f() - 0.5) * m * 2,
    };
  }

  addParticle(p) {
    p.t = 0;
    p.maxLife = p.life;
    this.particles.push(p);
    if (this.particles.length > 420) this.particles.splice(0, 40);
  }

  dust(x, y, n) {
    for (let i = 0; i < n; i += 1) {
      this.addParticle({
        x: x + this.rng.range(-26, 26),
        y: y - this.rng.range(0, 8),
        vx: this.rng.range(-2.4, 2.4),
        vy: this.rng.range(-2.2, -0.2),
        life: this.rng.int(18, 34),
        size: this.rng.range(4, 10),
        color: '#c9a37a',
        shape: 'dust',
        grav: -0.02,
      });
    }
  }

  hitBurst(x, y, kind, heavy, counter) {
    const n = heavy ? 26 : 14;
    const cols = fxCols(kind).burst;
    for (let i = 0; i < n; i += 1) {
      const a = this.rng.range(0, Math.PI * 2);
      const sp = this.rng.range(2, heavy ? 9 : 6);
      this.addParticle({
        x, y,
        vx: Math.cos(a) * sp,
        vy: Math.sin(a) * sp - 1,
        life: this.rng.int(14, 30),
        size: this.rng.range(3, heavy ? 9 : 6),
        color: this.rng.pick(cols),
        shape: 'spark',
        grav: 0.12,
      });
    }
    // Debris shards.
    for (let i = 0; i < (heavy ? 10 : 5); i += 1) {
      const a = this.rng.range(-Math.PI / 2 - 0.9, -Math.PI / 2 + 0.9);
      const sp = this.rng.range(3, 8);
      this.addParticle({
        x, y,
        vx: Math.cos(a) * sp,
        vy: Math.sin(a) * sp,
        life: this.rng.int(20, 38),
        size: this.rng.range(4, 8),
        color: fxCols(kind).debris,
        shape: 'debris',
        grav: 0.35,
        rot: this.rng.range(0, 6.28),
        vr: this.rng.range(-0.3, 0.3),
      });
    }
    this.rings.push({ x, y, r: 8, maxR: heavy ? 120 : 70, t: 0, dur: counter ? 16 : 12 });
    if (counter) this.rings.push({ x, y, r: 4, maxR: 170, t: 0, dur: 20 });
  }

  blockSpark(x, y, kind) {
    for (let i = 0; i < 10; i += 1) {
      const a = this.rng.range(0, Math.PI * 2);
      const sp = this.rng.range(1.5, 5);
      this.addParticle({
        x, y,
        vx: Math.cos(a) * sp,
        vy: Math.sin(a) * sp,
        life: this.rng.int(10, 20),
        size: this.rng.range(2, 5),
        color: fxCols(kind).spark,
        shape: 'spark',
        grav: 0.05,
      });
    }
  }

  burst(x, y, kind) {
    const cols = fxCols(kind).burst;
    for (let i = 0; i < 22; i += 1) {
      const a = this.rng.range(0, Math.PI * 2);
      const sp = this.rng.range(2, 8);
      this.addParticle({
        x, y,
        vx: Math.cos(a) * sp,
        vy: Math.sin(a) * sp,
        life: this.rng.int(16, 34),
        size: this.rng.range(3, 8),
        color: this.rng.pick(cols),
        shape: 'spark',
        grav: 0.1,
      });
    }
    this.rings.push({ x, y, r: 10, maxR: 140, t: 0, dur: 16 });
  }

  ring(x, y) {
    this.rings.push({ x, y, r: 6, maxR: 150, t: 0, dur: 18 });
  }

  addFloat(x, y, text, color, size) {
    this.floats.push({ x, y, text, color, size, t: 0, dur: 42 });
  }

  surgeFlash(f) {
    for (let i = 0; i < 16; i += 1) {
      const a = this.rng.range(0, Math.PI * 2);
      this.addParticle({
        x: f.x + f.facing * 60,
        y: f.y - f.height * 0.55,
        vx: Math.cos(a) * this.rng.range(1, 4),
        vy: Math.sin(a) * this.rng.range(1, 4),
        life: this.rng.int(12, 24),
        size: this.rng.range(3, 7),
        color: fxCols(f.id).flash,
        shape: 'spark',
        grav: -0.05,
      });
    }
    this.rings.push({
      x: f.x + f.facing * 60,
      y: f.y - f.height * 0.55,
      r: 10, maxR: 110, t: 0, dur: 14,
    });
  }

  ghost(f) {
    this.ghosts.push({
      kind: f.id,
      x: f.x,
      y: f.y,
      facing: f.facing,
      state: f.state,
      moveKey: f.moveKey,
      moveT: f.moveT,
      crouch: f.crouch,
      airborne: f.airborne,
      t: 0,
      dur: 14,
    });
    if (this.ghosts.length > 6) this.ghosts.shift();
  }

  speedLine(f) {
    this.lines.push({
      x: f.x - f.facing * 40,
      y: f.y - this.rng.range(40, f.height * 0.8),
      dir: f.facing,
      len: this.rng.range(50, 110),
      t: 0,
      dur: 9,
    });
  }

  update() {
    this.time += 1;
    if (this.shakeT > 0) {
      this.shakeT -= 1;
      if (this.shakeT === 0) this.shakeMag = 0;
    }
    for (let i = this.particles.length - 1; i >= 0; i -= 1) {
      const p = this.particles[i];
      p.t += 1;
      p.x += p.vx;
      p.y += p.vy;
      p.vy += p.grav || 0;
      if (p.rot !== undefined) p.rot += p.vr;
      if (p.t >= p.life || p.y > CFG.GROUND + 40) this.particles.splice(i, 1);
    }
    for (let i = this.floats.length - 1; i >= 0; i -= 1) {
      const f = this.floats[i];
      f.t += 1;
      f.y -= 1.4;
      if (f.t >= f.dur) this.floats.splice(i, 1);
    }
    for (let i = this.rings.length - 1; i >= 0; i -= 1) {
      const r = this.rings[i];
      r.t += 1;
      if (r.t >= r.dur) this.rings.splice(i, 1);
    }
    for (let i = this.ghosts.length - 1; i >= 0; i -= 1) {
      const g = this.ghosts[i];
      g.t += 1;
      if (g.t >= g.dur) this.ghosts.splice(i, 1);
    }
    for (let i = this.lines.length - 1; i >= 0; i -= 1) {
      const l = this.lines[i];
      l.t += 1;
      if (l.t >= l.dur) this.lines.splice(i, 1);
    }
  }

  // Draw everything except ghosts (the renderer draws those, it owns
  // the fighter art). Pass a ghost drawer if ghosts should show.
  draw(ctx, drawGhost) {
    this.drawBack(ctx, drawGhost);
    this.drawFront(ctx);
  }

  // Back layer: speed lines + dash ghosts, under the fighters.
  drawBack(ctx, drawGhost) {
    // Speed lines behind fighters.
    ctx.save();
    for (const l of this.lines) {
      const a = 1 - l.t / l.dur;
      ctx.globalAlpha = a * 0.55;
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(l.x, l.y);
      ctx.lineTo(l.x + l.dir * l.len, l.y);
      ctx.stroke();
    }
    ctx.restore();

    // Ghost afterimages.
    if (drawGhost) {
      for (const g of this.ghosts) drawGhost(g);
    }
  }

  // Front layer: impact rings, particles, floating numbers.
  drawFront(ctx) {
    // Impact rings.
    for (const r of this.rings) {
      const k = r.t / r.dur;
      const rad = r.r + (r.maxR - r.r) * k;
      ctx.save();
      ctx.globalAlpha = (1 - k) * 0.9;
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 5 * (1 - k) + 1;
      ctx.beginPath();
      ctx.arc(r.x, r.y, rad, 0, Math.PI * 2);
      ctx.stroke();
      ctx.globalAlpha = (1 - k) * 0.5;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(r.x, r.y, rad * 0.7, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // Particles.
    for (const p of this.particles) {
      const k = 1 - p.t / p.life;
      ctx.save();
      ctx.globalAlpha = Math.min(1, k * 1.4);
      if (p.shape === 'spark') {
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size * k + 0.5, 0, Math.PI * 2);
        ctx.fill();
        // star cross
        ctx.strokeStyle = p.color;
        ctx.lineWidth = 2;
        const s = p.size * 2.2 * k;
        ctx.beginPath();
        ctx.moveTo(p.x - s, p.y);
        ctx.lineTo(p.x + s, p.y);
        ctx.moveTo(p.x, p.y - s);
        ctx.lineTo(p.x, p.y + s);
        ctx.stroke();
      } else if (p.shape === 'debris') {
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot || 0);
        ctx.fillStyle = p.color;
        ctx.fillRect(-p.size / 2, -p.size / 4, p.size, p.size / 2);
      } else {
        // dust: soft circle
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size * (0.5 + k * 0.5), 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    // Floating damage numbers.
    for (const f of this.floats) {
      const k = f.t / f.dur;
      ctx.save();
      ctx.globalAlpha = k < 0.7 ? 1 : 1 - (k - 0.7) / 0.3;
      ctx.font = `900 ${f.size}px system-ui, sans-serif`;
      ctx.textAlign = 'center';
      ctx.lineWidth = 6;
      ctx.strokeStyle = '#1a0a08';
      ctx.strokeText(f.text, f.x, f.y);
      ctx.fillStyle = f.color;
      ctx.fillText(f.text, f.x, f.y);
      ctx.restore();
    }
  }
}
