// World: the match itself. Owns the two fighters, the round timer, the
// best-of-3 score, Surge projectiles, hit detection (attack box vs hurt
// box), hit-stop, screen shake, sparks, floating damage numbers and the
// CPU opponent. It knows nothing about keys or pixels: inputs arrive as
// plain objects, pictures leave through render.js.

import { Fighter } from './fighter.js';
import { MOVES, PROJECTILES } from './moves.js';
import { Rng } from './random.js';
import {
  ARENA_LEFT,
  ARENA_RIGHT,
  FIGHTERS,
  GROUND_Y,
  INTRO_FIGHT_FRAMES,
  INTRO_ROUND_FRAMES,
  KO_SLOWMO_FRAMES,
  METER_MAX,
  METER_ON_HIT_DEALT,
  METER_ON_WHIFF,
  ROUND_END_FRAMES,
  ROUND_TIME_SECONDS,
  ROUNDS_TO_WIN,
} from './config.js';

export class World {
  constructor(mode = 'cpu', seed = 1) {
    this.mode = mode; // 'cpu' (P2 is AI) or '2p' (local versus)
    this.rng = new Rng(seed);
    this.aiRng = this.rng.fork();
    this.frame = 0;
    this.phase = 'intro'; // intro | fight | roundEnd | matchEnd
    this.phaseT = 0;
    this.round = 1;
    this.roundWinner = null; // 0 | 1 | 'draw' | null
    this.roundEndKind = null; // 'ko' | 'time' | null
    this.matchWinner = null;
    this.timerFrames = ROUND_TIME_SECONDS * 60;
    this.hitstop = 0;
    this.slowmo = 0;
    this.shake = 0;
    this.projectiles = [];
    this.particles = [];
    this.floaters = [];
    this.afterimages = [];
    this.embers = [];
    this.fighters = [
      new Fighter(FIGHTERS.ember, 480, 1),
      new Fighter(FIGHTERS.frost, 800, -1),
    ];
    this.ai = [
      { nextThink: 0, plan: { move: 0, crouch: false, attack: null, dash: 0 } },
      { nextThink: 0, plan: { move: 0, crouch: false, attack: null, dash: 0 } },
    ];
    for (let i = 0; i < 26; i++) {
      this.embers.push({
        x: this.rng.range(0, 1280),
        y: this.rng.range(0, 620),
        s: this.rng.range(1, 3.2),
        v: this.rng.range(0.2, 0.7),
        drift: this.rng.range(-0.25, 0.25),
        a: this.rng.range(0.15, 0.6),
      });
    }
    this.onSound = null; // set by main.js: (name) => void
  }

  get p1() {
    return this.fighters[0];
  }

  get p2() {
    return this.fighters[1];
  }

  playSound(name) {
    if (this.onSound) this.onSound(name);
  }

  resetMatch() {
    this.round = 1;
    this.matchWinner = null;
    this.fighters[0].wins = 0;
    this.fighters[1].wins = 0;
    this.resetRound();
  }

  resetRound() {
    this.fighters[0].reset(480, 1);
    this.fighters[1].reset(800, -1);
    this.timerFrames = ROUND_TIME_SECONDS * 60;
    this.phase = 'intro';
    this.phaseT = 0;
    this.roundWinner = null;
    this.roundEndKind = null;
    this.hitstop = 0;
    this.slowmo = 0;
    this.shake = 0;
    this.projectiles = [];
    this.floaters = [];
    this.afterimages = [];
  }

  // ---- effects (called by fighters, drawn by render) ----

  spawnSpark(x, y, kind) {
    const colors =
      kind === 'block' ? ['#9fdcff', '#4aa8ff', '#ffffff'] : kind === 'heavy' ? ['#ffd76a', '#ff9a3d', '#ffffff'] : ['#ffe9a8', '#ffb347', '#ffffff'];
    const n = kind === 'heavy' ? 20 : kind === 'block' ? 10 : 14;
    // A bright starburst at the exact point of impact, so the hit reads
    // even on a small contact sheet.
    this.particles.push({
      x, y: GROUND_Y + y, vx: 0, vy: 0,
      life: 7, maxLife: 7, size: kind === 'heavy' ? 34 : 26,
      color: '#ffffff', kind: 'flash',
    });
    for (let i = 0; i < n; i++) {
      const a = this.rng.range(0, Math.PI * 2);
      const sp = this.rng.range(1.5, kind === 'heavy' ? 8 : 5.5);
      this.particles.push({
        x, y: GROUND_Y + y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 1,
        life: this.rng.int(10, 22), maxLife: 22, size: this.rng.range(3, kind === 'heavy' ? 8 : 6.5),
        color: this.rng.pick(colors), kind: 'spark',
      });
    }
    if (kind === 'heavy') this.shake = Math.max(this.shake, 9);
    else if (kind === 'hit') this.shake = Math.max(this.shake, 3);
  }

  spawnFloater(x, y, text, color) {
    this.floaters.push({ x, y: GROUND_Y + y, text, color, life: 34, maxLife: 34 });
  }

  spawnAfterimage(f) {
    this.afterimages.push({ x: f.x, y: f.y, facing: f.facing, id: f.id, state: f.state, t: f.t, life: 12, maxLife: 12 });
  }

  spawnProjectile(fighter, move) {
    const spec = PROJECTILES[move.projectile];
    const y = -fighter.height * spec.yOffset;
    this.projectiles.push({
      kind: move.projectile,
      owner: fighter === this.p1 ? 0 : 1,
      x: fighter.x + fighter.facing * (fighter.halfWidth + 14),
      y,
      vx: fighter.facing * spec.speed,
      radius: spec.radius,
      life: spec.life,
      damage: move.damage,
      knockback: move.knockback,
      hitstop: move.hitstop,
      height: move.height,
    });
    this.playSound(move.projectile === 'fireball' ? 'surgeFire' : 'surgeIce');
  }

  // ---- per-frame update ----

  update(p1input, p2input) {
    this.frame++;
    this.updateAmbient();
    if (this.hitstop > 0) {
      this.hitstop--;
      this.updateParticles();
      return;
    }
    if (this.slowmo > 0) {
      this.slowmo--;
      // Slow motion: the fighters only move every other frame.
      if (this.frame % 2 === 0) {
        this.updateParticles();
        return;
      }
    }

    this.phaseT++;
    if (this.phase === 'intro') {
      if (this.phaseT >= INTRO_ROUND_FRAMES + INTRO_FIGHT_FRAMES) {
        this.phase = 'fight';
        this.phaseT = 0;
      }
      return;
    }
    if (this.phase === 'roundEnd') {
      this.updateFightersIdle();
      if (this.phaseT >= ROUND_END_FRAMES) this.advanceAfterRound();
      return;
    }
    if (this.phase === 'matchEnd') {
      this.updateFightersIdle();
      return;
    }

    // phase === 'fight'
    if (this.timerFrames > 0) this.timerFrames--;
    const p2in = this.mode === 'cpu' ? this.cpuInput() : p2input;
    this.p1.update(p1input, this.p2, this);
    this.p2.update(p2in, this.p1, this);
    this.separateFighters();
    this.checkAttackHits();
    this.updateProjectiles();
    this.updateParticles();

    if (this.timerFrames <= 0) this.endRound('time');
  }

  // Fighters drift through their idle/ko/win poses during banners.
  updateFightersIdle() {
    for (const f of this.fighters) {
      f.t++;
      if (f.state === 'ko' || f.state === 'win') {
        f.vx *= 0.8;
        f.x += f.vx;
      }
    }
    this.updateParticles();
  }

  updateAmbient() {
    for (const e of this.embers) {
      e.y -= e.v;
      e.x += e.drift + Math.sin((this.frame + e.y) * 0.01) * 0.2;
      if (e.y < -6) {
        e.y = 626;
        e.x = this.rng.range(0, 1280);
      }
    }
    if (this.shake > 0) this.shake *= 0.86;
    if (this.shake < 0.3) this.shake = 0;
  }

  updateParticles() {
    for (const p of this.particles) {
      p.x += p.vx;
      p.y += p.vy;
      p.vy += 0.12;
      p.life--;
    }
    this.particles = this.particles.filter((p) => p.life > 0);
    for (const f of this.floaters) {
      f.y -= 1.1;
      f.life--;
    }
    this.floaters = this.floaters.filter((f) => f.life > 0);
    for (const a of this.afterimages) a.life--;
    this.afterimages = this.afterimages.filter((a) => a.life > 0);
  }

  // Keep the two bodies from walking through each other.
  separateFighters() {
    const a = this.p1;
    const b = this.p2;
    const minGap = a.halfWidthNow + b.halfWidthNow - 4;
    const gap = b.x - a.x;
    if (Math.abs(gap) < minGap) {
      const push = (minGap - Math.abs(gap)) / 2;
      const dir = gap >= 0 ? 1 : -1;
      a.x = Math.max(ARENA_LEFT, a.x - dir * push);
      b.x = Math.min(ARENA_RIGHT, b.x + dir * push);
    }
  }

  // Attack boxes are relative to each fighter's feet; convert to screen
  // space (feet sit at GROUND_Y minus height above ground) and test.
  checkAttackHits() {
    for (let i = 0; i < 2; i++) {
      const atk = this.fighters[i];
      const def = this.fighters[1 - i];
      if (atk.state !== 'attack' || atk.attackHit) continue;
      const box = atk.attackBox();
      if (!box) continue;
      const hb = def.hurtBox();
      const ax0 = box.x0;
      const ax1 = box.x1;
      const ay0 = GROUND_Y - atk.y + box.y0;
      const ay1 = GROUND_Y - atk.y + box.y1;
      const dx0 = hb.x0;
      const dx1 = hb.x1;
      const dy0 = GROUND_Y - def.y + hb.y0;
      const dy1 = GROUND_Y - def.y + hb.y1;
      if (ax0 < dx1 && ax1 > dx0 && ay0 < dy1 && ay1 > dy0) {
        const move = MOVES[atk.id][atk.attackKey];
        atk.attackHit = true;
        const dir = def.x >= atk.x ? 1 : -1;
        const res = def.takeHit(move, dir, this);
        // A clean hit pays the move's own meter; a blocked hit pays a
        // little for the pressure. Surge pays nothing (it spent the bar).
        if (atk.attackKey !== 'surge') {
          atk.gainMeter(res.blocked ? METER_ON_WHIFF : move.meterOnHit ?? METER_ON_HIT_DEALT);
        }
        this.hitstop = res.hitstop;
        if (res.ko) this.endRound('ko', i);
      }
    }
  }

  updateProjectiles() {
    for (const pr of this.projectiles) {
      pr.x += pr.vx;
      pr.life--;
      if (this.rng.chance(0.6)) {
        this.particles.push({
          x: pr.x, y: GROUND_Y + pr.y, vx: this.rng.range(-1, 1), vy: this.rng.range(-1.5, -0.2),
          life: 12, maxLife: 12, size: this.rng.range(2, 4.5),
          color: pr.kind === 'fireball' ? '#ff9a3d' : '#9fdcff', kind: 'trail',
        });
      }
      const foe = this.fighters[1 - pr.owner];
      const hb = foe.hurtBox();
      const dy0 = GROUND_Y - foe.y + hb.y0;
      const dy1 = GROUND_Y - foe.y + hb.y1;
      const py = GROUND_Y + pr.y;
      if (pr.x + pr.radius > hb.x0 && pr.x - pr.radius < hb.x1 && py > dy0 - pr.radius && py < dy1 + pr.radius) {
        const move = { key: 'surge', damage: pr.damage, knockback: pr.knockback, hitstop: pr.hitstop, height: pr.height };
        const dir = foe.x >= pr.x ? 1 : -1;
        const res = foe.takeHit(move, dir, this);
        this.hitstop = res.hitstop;
        pr.life = 0;
        if (res.ko) this.endRound('ko', pr.owner);
      }
      if (pr.x < ARENA_LEFT - 60 || pr.x > ARENA_RIGHT + 60) pr.life = 0;
    }
    this.projectiles = this.projectiles.filter((p) => p.life > 0);
  }

  endRound(kind, winnerIdx = null) {
    if (this.phase !== 'fight') return;
    this.phase = 'roundEnd';
    this.phaseT = 0;
    this.roundEndKind = kind;
    // Freeze the loser out of any mid-attack pose for the banner.
    for (let i = 0; i < 2; i++) {
      if (i !== winnerIdx && this.fighters[i].state !== 'ko') {
        this.fighters[i].state = 'idle';
        this.fighters[i].t = 0;
        this.fighters[i].vx = 0;
      }
    }
    if (kind === 'ko') {
      this.roundWinner = winnerIdx;
      this.slowmo = KO_SLOWMO_FRAMES;
      this.shake = 14;
      this.fighters[winnerIdx].wins++;
      this.fighters[winnerIdx].state = 'win';
      this.fighters[winnerIdx].t = 0;
      this.playSound('bell');
    } else {
      const a = this.p1;
      const b = this.p2;
      if (a.hp === b.hp && a.meter === b.meter) {
        this.roundWinner = 'draw';
      } else {
        const w = a.hp > b.hp || (a.hp === b.hp && a.meter >= b.meter) ? 0 : 1;
        this.roundWinner = w;
        this.fighters[w].wins++;
        this.fighters[w].state = 'win';
        this.fighters[w].t = 0;
      }
      this.playSound('bell');
    }
  }

  advanceAfterRound() {
    if (this.roundWinner === 'draw') {
      this.resetRound();
      return;
    }
    const w = this.fighters[this.roundWinner];
    if (w.wins >= ROUNDS_TO_WIN) {
      this.phase = 'matchEnd';
      this.phaseT = 0;
      this.matchWinner = this.roundWinner;
      return;
    }
    this.round++;
    this.resetRound();
  }

  // ---- CPU opponent ----
  // Re-thinks every 12 frames: close in when far, strike in range, block
  // sometimes while the rival attacks, back off and dash away at low HP.
  // cpuInput() drives P2 in VS CPU mode; cpuInputFor(i) drives either side
  // (the screenshot autopilot uses both).
  cpuInput() {
    return this.cpuInputFor(1);
  }

  cpuInputFor(idx) {
    const me = this.fighters[idx];
    const foe = this.fighters[1 - idx];
    const ai = this.ai[idx];
    if (this.frame >= ai.nextThink) {
      ai.nextThink = this.frame + 12;
      const dist = Math.abs(foe.x - me.x);
      const toward = foe.x > me.x ? 1 : -1;
      const plan = { move: 0, crouch: false, attack: null, dash: 0 };
      if (me.state === 'hit' || me.state === 'blockstun' || me.state === 'ko') {
        ai.plan = plan;
        return this.aiInput(idx);
      }
      const foeAttacking = foe.state === 'attack' && foe.t < 14;
      if (foeAttacking && dist < 260 && this.aiRng.chance(0.45)) {
        plan.move = -toward; // hold away: block
      } else if (dist > 190) {
        plan.move = toward;
        if (dist > 420 && this.aiRng.chance(0.2)) plan.dash = toward;
      } else if (dist > 130) {
        plan.move = toward;
        if (this.aiRng.chance(0.3)) plan.attack = 'jab';
      } else {
        const r = this.aiRng.next();
        if (me.meter >= METER_MAX && r < 0.3) plan.attack = 'surge';
        else if (r < 0.45) plan.attack = 'jab';
        else if (r < 0.62) plan.attack = 'heavy';
        else if (r < 0.74) {
          plan.crouch = true;
          plan.attack = 'jab'; // crouch + jab = low kick
        } else if (r < 0.8) plan.move = -toward;
        else plan.move = toward;
      }
      if (me.hp < 25 && dist < 150 && this.aiRng.chance(0.35)) {
        plan.move = -toward;
        plan.dash = -toward;
        plan.attack = null;
      }
      ai.plan = plan;
    }
    return this.aiInput(idx);
  }

  aiInput(idx) {
    const p = this.ai[idx].plan;
    return { move: p.move, jump: false, crouch: p.crouch, attack: p.attack, dash: p.dash };
  }
}
