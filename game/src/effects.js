// Everything that flies, flashes and fades: hit sparks, block glints,
// weapon trails, dust, floating damage numbers and screen shake. The
// world only says *what* happened; this file decides what it looks like.

export function createEffects() {
  const fx = {
    particles: [],
    sparks: [],
    trails: [],
    floats: [],
    rings: [],
    trauma: 0,
  };

  function burst(x, y, count, colors, speed, size, life, gravity) {
    for (let i = 0; i < count; i += 1) {
      const angle = Math.random() * Math.PI * 2;
      const v = speed * (0.35 + Math.random() * 0.65);
      fx.particles.push({
        x, y,
        vx: Math.cos(angle) * v,
        vy: Math.sin(angle) * v - speed * 0.25,
        life: 0,
        maxLife: life * (0.6 + Math.random() * 0.7),
        size: size * (0.6 + Math.random() * 0.8),
        color: colors[Math.floor(Math.random() * colors.length)],
        gravity: gravity || 0,
      });
    }
  }

  return {
    fx,

    /** A layered impact star: white core, coloured rays, flying embers. */
    spawnHit(x, y, scale, color, counter, heavy) {
      const s = scale * (heavy ? 1.7 : 1);
      fx.sparks.push({ x, y, age: 0, maxAge: heavy ? 0.32 : 0.22, scale: s, color, counter });
      burst(x, y, heavy ? 22 : 12, [color, '#ffffff', '#ffd28a'], heavy ? 520 : 380, heavy ? 7 : 5, 0.55, 900);
      burst(x, y, 6, ['#ffffff'], 180, 4, 0.3, 0);
      if (counter) burst(x, y, 10, ['#ffe94a', '#ff5a2a'], 640, 6, 0.5, 600);
      this.addShake(heavy ? 0.55 : 0.3);
    },

    /** A small blue-white glint where a block caught a swing. */
    spawnBlock(x, y) {
      fx.sparks.push({ x, y, age: 0, maxAge: 0.18, scale: 0.55, color: '#9fdcff', counter: false });
      burst(x, y, 8, ['#9fdcff', '#ffffff'], 260, 4, 0.35, 300);
      this.addShake(0.12);
    },

    /** A Surge detonating on a guard: a wide two-colour burst and a ring. */
    spawnSurgeBurst(x, y, color) {
      fx.sparks.push({ x, y, age: 0, maxAge: 0.4, scale: 2.1, color, counter: false });
      fx.rings.push({ x, y, age: 0, maxAge: 0.45, maxR: 150, color });
      burst(x, y, 26, [color, '#ffffff', '#ffd28a'], 620, 7, 0.7, 700);
      this.addShake(0.7);
    },

    /** A weapon arc: a fading thick slash from one point to another. */
    spawnTrail(x1, y1, x2, y2, color, width) {
      fx.trails.push({ x1, y1, x2, y2, age: 0, maxAge: 0.22, color, width });
    },

    /** Ground dust where feet land or a dash kicks off. */
    spawnDust(x, y, count, color) {
      burst(x, y, count, [color || '#a98a68', '#cbb28e'], 130, 6, 0.6, -160);
    },

    /** A damage number (or word) that floats up and fades. */
    addFloat(x, y, text, color, size) {
      fx.floats.push({ x, y, text, color, size: size || 34, age: 0, maxAge: 0.9 });
    },

    addShake(amount) {
      fx.trauma = Math.min(1, fx.trauma + amount);
    },

    shakeOffset() {
      const s = fx.trauma * fx.trauma * 16;
      return { x: (Math.random() * 2 - 1) * s, y: (Math.random() * 2 - 1) * s };
    },

    update(dt) {
      fx.trauma = Math.max(0, fx.trauma - dt * 1.9);
      for (let i = fx.particles.length - 1; i >= 0; i -= 1) {
        const p = fx.particles[i];
        p.life += dt;
        if (p.life >= p.maxLife) {
          fx.particles.splice(i, 1);
          continue;
        }
        p.vy += p.gravity * dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.vx *= 0.985;
      }
      for (const list of [fx.sparks, fx.trails, fx.floats, fx.rings]) {
        for (let i = list.length - 1; i >= 0; i -= 1) {
          list[i].age += dt;
          if (list[i].age >= list[i].maxAge) list.splice(i, 1);
        }
      }
      for (const f of fx.floats) f.y -= 66 * dt;
    },

    draw(ctx) {
      for (const t of fx.trails) {
        const k = 1 - t.age / t.maxAge;
        ctx.globalAlpha = k * 0.85;
        ctx.strokeStyle = t.color;
        ctx.lineWidth = t.width * k + 1;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(t.x1, t.y1);
        ctx.quadraticCurveTo((t.x1 + t.x2) / 2, Math.min(t.y1, t.y2) - 46 * k, t.x2, t.y2);
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
      for (const r of fx.rings) {
        const k = r.age / r.maxAge;
        ctx.globalAlpha = (1 - k) * 0.9;
        ctx.strokeStyle = r.color;
        ctx.lineWidth = 6 * (1 - k) + 1;
        ctx.beginPath();
        ctx.arc(r.x, r.y, 12 + r.maxR * k, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
      for (const p of fx.particles) {
        const k = 1 - p.life / p.maxLife;
        ctx.globalAlpha = Math.max(0, k);
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, Math.max(0.5, p.size * k), 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
      for (const s of fx.sparks) {
        const k = 1 - s.age / s.maxAge;
        const r = 30 * s.scale * (0.6 + 0.4 * k);
        ctx.globalAlpha = Math.max(0, k);
        ctx.strokeStyle = s.color;
        ctx.lineWidth = 3 * s.scale;
        ctx.lineCap = 'round';
        for (let i = 0; i < 8; i += 1) {
          const a = (i / 8) * Math.PI * 2 + (s.counter ? 0.4 : 0);
          const len = r * (i % 2 === 0 ? 1 : 0.55);
          ctx.beginPath();
          ctx.moveTo(s.x + Math.cos(a) * r * 0.3, s.y + Math.sin(a) * r * 0.3);
          ctx.lineTo(s.x + Math.cos(a) * len, s.y + Math.sin(a) * len);
          ctx.stroke();
        }
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(s.x, s.y, 8 * s.scale * k + 2, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
      for (const f of fx.floats) {
        const k = 1 - f.age / f.maxAge;
        ctx.globalAlpha = Math.min(1, k * 1.6);
        ctx.font = `900 ${f.size}px system-ui, sans-serif`;
        ctx.textAlign = 'center';
        ctx.lineWidth = 6;
        ctx.strokeStyle = '#1c0f22';
        ctx.strokeText(f.text, f.x, f.y);
        ctx.fillStyle = f.color;
        ctx.fillText(f.text, f.x, f.y);
      }
      ctx.globalAlpha = 1;
    },
  };
}
