// World: match flow, hit resolution, projectiles, CPU brain.
// Phases: title -> intro -> fight -> roundEnd -> matchEnd.
// The world owns the timer, rounds, combos, counter-hits and Rage.

import { CFG, ROSTER, FIGHTER_DEFS } from './config.js';
import { MOVES, SURGE } from './moves.js';
import { Fighter } from './fighter.js';
import { RNG } from './random.js';

const EMPTY_INPUT = {
  left: false, right: false, jump: false, crouch: false,
  jab: false, heavy: false, surge: false, dash: false,
};

export class World {
  constructor(seed, fx, audio) {
    this.rng = new RNG(seed);
    this.fx = fx;
    this.audio = audio;
    this.frame = 0;
    this.phase = 'title';
    this.phaseT = 0;
    this.round = 1;
    this.timer = CFG.ROUND_TIME * 60;
    this.fighters = [
      new Fighter(CFG.EMBER, 430, 1),
      new Fighter(CFG.FROST, 850, -1),
    ];
    this.projectiles = [];
    this.hitstop = 0;
    this.slowmo = 0;
    this.banner = null;
    this.counterT = 0;
    this.comboShow = 0;
    this.comboShowT = 0;
    this.comboAttacker = 0;
    this.winner = null;
    this.mode = 'cpu';
    this.timeUp = false;
    this.perfect = false;
    this.roundWins = [0, 0];
    this.lastMove = null; // training frame data for P1's last move
    this._lastAttackId = 0;
    // Character select: ids from ROSTER, null until picked.
    this.selP1 = null;
    this.selP2 = null;
    this.selPicking = 1; // 1 = P1 picks, 2 = P2 picks (2P local only)
    this.selCursor = 0; // index into ROSTER
    this._pickFrame = -100; // debounce: one pick per 10 frames
  }

  get p1() {
    return this.fighters[0];
  }
  get p2() {
    return this.fighters[1];
  }

  // --- character select --------------------------------------------------
  startSelect() {
    this.phase = 'select';
    this.phaseT = 0;
    this.selP1 = null;
    this.selP2 = null;
    this.selPicking = 1;
    this.selCursor = 0;
  }

  // Confirm one pick. P1 picks first; in VS CPU the CPU takes a random
  // remaining fighter, in training the dummy is always Frost, in 2P
  // local P2 picks next. Mirror matches are allowed.
  confirmPick(id) {
    if (this.phase !== 'select') return;
    if (!ROSTER.includes(id)) return;
    if (this.frame - this._pickFrame < 10) return;
    this._pickFrame = this.frame;
    if (this.selPicking === 1) {
      this.selP1 = id;
      if (this.mode === 'training') {
        this.selP2 = 'frost';
        this.startMatch(this.mode);
        return;
      }
      if (this.mode === 'cpu') {
        const rest = ROSTER.filter((r) => r !== id);
        this.selP2 = rest[Math.floor(this.rng.f() * rest.length)];
        this.startMatch(this.mode);
        return;
      }
      this.selPicking = 2;
      this.selCursor = 0;
    } else {
      this.selP2 = id;
      this.startMatch(this.mode);
    }
  }

  setBanner(text, sub, dur) {
    this.banner = { text, sub: sub || '', t: 0, dur };
  }

  startMatch(mode) {
    this.mode = mode || 'cpu';
    // Rebuild the pair from the select screen (defaults: Ember vs Frost).
    const d1 = FIGHTER_DEFS[this.selP1 || 'ember'];
    const d2 = FIGHTER_DEFS[this.selP2 || 'frost'];
    this.fighters = [new Fighter(d1, 430, 1), new Fighter(d2, 850, -1)];
    this.round = 1;
    this.roundWins = [0, 0];
    this.fighters[0].wins = 0;
    this.fighters[1].wins = 0;
    this.startRound();
  }

  startRound() {
    this.p1.reset(430, 1);
    this.p2.reset(850, -1);
    this.projectiles = [];
    this.timer = CFG.ROUND_TIME * 60;
    this.phase = 'intro';
    this.phaseT = 0;
    this.timeUp = false;
    this.setBanner(`ROUND ${this.round}`, 'FIGHT!', 85);
    this.audio.bell();
  }

  endRound(winnerIdx, reason) {
    const winner = this.fighters[winnerIdx];
    const loser = this.fighters[1 - winnerIdx];
    this.roundWins[winnerIdx] += 1;
    winner.wins = this.roundWins[winnerIdx];
    this.winner = winner;
    loser.ko = true;
    loser.state = 'ko';
    loser.stateT = 0;
    loser.hp = 0;
    winner.state = 'win';
    winner.winPose = true;
    winner.stateT = 0;
    winner.vx = 0;
    this.phase = 'roundEnd';
    this.phaseT = 0;
    this.slowmo = CFG.KO_SLOWMO;
    const perfect = winner.perfect && reason !== 'time';
    this.perfect = perfect;
    this.setBanner(perfect ? 'K.O. — PERFECT!' : 'K.O.', '', 130);
    this.fx.shake(14);
    this.fx.burst(loser.x, loser.y - loser.height * 0.5, loser.id);
    this.audio.ko();
    if (this.roundWins[winnerIdx] >= CFG.ROUNDS_TO_WIN) {
      this.phase = 'matchEnd';
      this.phaseT = 0;
    }
  }

  spawnSurge(f) {
    const s = SURGE[f.id];
    f.meter = 0;
    const dir = f.facing;
    const y = s.height === 'low' ? CFG.GROUND - 42 : f.y - f.height * 0.55;
    this.projectiles.push({
      x: f.x + dir * 70,
      y,
      vx: dir * s.speed,
      owner: f.id,
      kind: f.id,
      dmg: s.dmg,
      radius: s.radius,
      height: s.height,
      life: 240,
    });
    this.fx.surgeFlash(f);
    this.audio.surge();
    this.setBanner('SURGE!', s.name, 50);
  }

  // --- CPU brain -------------------------------------------------------
  cpuInput(me, foe) {
    const inp = { ...EMPTY_INPUT };
    const dist = Math.abs(foe.x - me.x);
    const r = this.rng;
    const toward = foe.x > me.x ? 'right' : 'left';
    const away = foe.x > me.x ? 'left' : 'right';
    const foeAttacking = foe.state === 'attack';
    const foeRecovering =
      foe.state === 'attack' && foe.move && foe.moveT > foe.move.startup + foe.move.active;

    // Block when the foe winds up close.
    if (foeAttacking && dist < 280 && r.f() < 0.55) {
      inp[away] = true;
      if (foe.move && foe.move.kind === 'low') inp.crouch = true;
      return inp;
    }
    // Whiff punish: foe recovering and close -> step in and swing heavy.
    if (foeRecovering && dist < 320 && r.f() < 0.6) {
      inp[toward] = true;
      if (dist < 200) inp.heavy = true;
      return inp;
    }
    // Surge the moment the meter is full and the foe is at range.
    if (me.meter >= CFG.MAX_METER && dist > 300 && dist < 720 && r.f() < 0.5) {
      inp.surge = true;
      return inp;
    }
    // Keep distance when hurt.
    if (me.hp <= CFG.RAGE_HP && dist < 220 && r.f() < 0.6) {
      inp[away] = true;
      if (r.f() < 0.2) inp.jump = true;
      return inp;
    }
    // Anti-air: foe above and close.
    if (foe.airborne && foe.y < CFG.GROUND - 90 && dist < 200 && r.f() < 0.5) {
      inp.jab = true;
      return inp;
    }
    // Approach and fight.
    if (dist > 190) {
      inp[toward] = true;
      if (dist > 420 && r.f() < 0.06) inp.dash = true;
      if (dist > 300 && r.f() < 0.05) inp.jump = true;
    } else if (r.f() < 0.55) {
      if (r.f() < 0.45) inp.jab = true;
      else if (r.f() < 0.6) inp.heavy = true;
      else inp.crouch = true;
    } else if (r.f() < 0.12) {
      inp.crouch = true;
      inp.jab = true; // low poke
    }
    // Occasional jump-in with an air attack.
    if (dist > 200 && dist < 420 && r.f() < 0.04) {
      inp.jump = true;
      inp.heavy = true;
    }
    return inp;
  }

  // Training dummy: stands, blocks most of the time, never attacks.
  // HP refills so practice never ends.
  dummyInput() {
    const inp = { ...EMPTY_INPUT };
    const r = this.rng.f();
    const away = this.p1.x > this.p2.x ? 'left' : 'right';
    if (r < 0.55) inp[away] = true;
    else if (r < 0.7) {
      inp[away] = true;
      inp.crouch = true;
    }
    return inp;
  }

  // Frame-data bookkeeping for P1's moves (training panel).
  recordMove(att, move, result, adv) {
    if (att !== this.p1) return;
    this.lastMove = {
      name: move.name,
      startup: move.startup,
      active: move.active,
      recovery: move.recovery,
      dmg: move.dmg,
      result,
      adv,
    };
  }

  trackMoveStart(att) {
    if (att !== this.p1) return;
    if (att.state === 'attack' && att.move && att.attackId !== this._lastAttackId) {
      this._lastAttackId = att.attackId;
      // Whiff until the hit resolution overwrites it.
      this.recordMove(att, att.move, 'WHIFF', -att.move.recovery);
    }
  }

  // --- hit resolution --------------------------------------------------
  resolveAttack(att, def) {
    const box = att.attackBox();
    if (!box) return;
    const hb = def.hurtBox();
    const overlap =
      box.x0 < hb.x1 && box.x1 > hb.x0 && box.y0 < hb.y1 && box.y1 > hb.y0;
    if (!overlap) return;
    if (att.hasHit) return;
    att.hasHit = true;
    const m = att.move;
    const counter =
      def.state === 'attack' && def.move && def.moveT < def.move.startup;
    let dmg = m.dmg;
    if (att.rage) dmg = Math.round(dmg * CFG.RAGE_DMG);
    if (counter) dmg = Math.round(dmg * CFG.COUNTER_DMG);
    const cx = (Math.max(box.x0, hb.x0) + Math.min(box.x1, hb.x1)) / 2;
    const cy = (box.y0 + box.y1) / 2;
    const dir = att.facing;

    if (def.blocksHeight(m.height)) {
      const chip = Math.max(1, Math.round(dmg * CFG.CHIP));
      def.takeChip(chip, m.knock, dir);
      def.blocking = true;
      att.meter = Math.min(CFG.MAX_METER, att.meter + 4);
      this.recordMove(att, m, 'BLOCKED', 6 - m.recovery); // chip stun 6f
      this.fx.blockSpark(cx, cy, def.id);
      this.fx.addFloat(cx, cy - 30, `-${chip}`, '#9fd8ff', 26);
      this.hitstop = 2;
      this.audio.block();
      return;
    }

    def.takeHit(dmg, 12 + m.hitstop, m.knock, dir);
    this.recordMove(att, m, 'HIT', (12 + m.hitstop) - m.recovery);
    att.meter = Math.min(CFG.MAX_METER, att.meter + m.meter);
    // Combo bookkeeping.
    if (att.comboT > 0) att.combo += 1;
    else att.combo = 1;
    att.comboT = CFG.COMBO_WINDOW;
    this.comboShow = att.combo;
    this.comboShowT = 45;
    this.comboAttacker = att === this.p1 ? 0 : 1;
    if (counter) {
      this.counterT = 55;
      this.fx.ring(cx, cy);
    }
    this.fx.hitBurst(cx, cy, att.id, m.kind === 'heavy' || m.kind === 'air', counter);
    this.fx.addFloat(cx, cy - 44, `-${dmg}`, counter ? '#ffd94d' : '#ffffff', counter ? 44 : 36);
    this.fx.shake(counter ? 9 : m.kind === 'heavy' ? 7 : 4);
    this.hitstop = counter ? m.hitstop + 3 : m.hitstop;
    this.audio.hit(m.kind === 'heavy' || m.kind === 'air');
  }

  resolveProjectile(p, def) {
    const hb = def.hurtBox();
    const overlap =
      p.x + p.radius > hb.x0 && p.x - p.radius < hb.x1 &&
      p.y + p.radius > hb.y0 && p.y - p.radius < hb.y1;
    if (!overlap) return false;
    const att = this.fighters.find((f) => f.id === p.owner) || this.p1;
    if (def.blocksHeight(p.height)) {
      const chip = Math.max(1, Math.round(p.dmg * CFG.CHIP));
      def.takeChip(chip, 5, Math.sign(p.vx));
      this.fx.blockSpark(p.x, p.y, def.id);
      this.fx.addFloat(p.x, p.y - 40, `-${chip}`, '#9fd8ff', 26);
      this.audio.block();
      return true; // projectile dies on block
    }
    let dmg = p.dmg;
    if (att.rage) dmg = Math.round(dmg * CFG.RAGE_DMG);
    def.takeHit(dmg, 16, 8, Math.sign(p.vx));
    att.meter = Math.min(CFG.MAX_METER, att.meter + 10);
    this.fx.hitBurst(p.x, p.y, p.kind, true, false);
    this.fx.addFloat(p.x, p.y - 50, `-${dmg}`, '#ffffff', 38);
    this.fx.shake(8);
    this.hitstop = 5;
    this.audio.hit(true);
    return true;
  }

  // --- main step ---------------------------------------------------------
  step(raw1, raw2) {
    this.frame += 1;
    if (this.banner) {
      this.banner.t += 1;
      if (this.banner.t >= this.banner.dur) this.banner = null;
    }
    if (this.counterT > 0) this.counterT -= 1;
    if (this.comboShowT > 0) this.comboShowT -= 1;

    if (this.phase === 'title' || this.phase === 'select') {
      this.fighters[0].update({ ...EMPTY_INPUT }, this.fighters[1], this);
      this.fighters[1].update({ ...EMPTY_INPUT }, this.fighters[0], this);
      this.fx.update();
      return;
    }

    if (this.phase === 'intro') {
      this.phaseT += 1;
      this.fx.update();
      if (this.phaseT >= 85) {
        this.phase = 'fight';
        this.phaseT = 0;
      }
      return;
    }

    if (this.phase === 'roundEnd' || this.phase === 'matchEnd') {
      this.phaseT += 1;
      if (this.slowmo > 0) {
        this.slowmo -= 1;
        if (this.frame % 2 === 0) this.fx.update();
        return;
      }
      this.fx.update();
      if (this.phase === 'roundEnd' && this.phaseT > 150) {
        if (this.roundWins[0] >= CFG.ROUNDS_TO_WIN || this.roundWins[1] >= CFG.ROUNDS_TO_WIN) {
          this.phase = 'matchEnd';
          this.phaseT = 0;
        } else {
          this.round += 1;
          this.startRound();
        }
      }
      return;
    }

    // phase === 'fight'
    if (this.hitstop > 0) {
      this.hitstop -= 1;
      this.fx.update();
      return;
    }

    // Timer.
    this.timer -= 1;
    if (this.timer <= 0) {
      this.timeUp = true;
      const hp1 = this.p1.hp;
      const hp2 = this.p2.hp;
      if (hp1 === hp2) {
        const m1 = this.p1.meter;
        const m2 = this.p2.meter;
        this.endRound(m1 >= m2 ? 0 : 1, 'time');
      } else {
        this.endRound(hp1 > hp2 ? 0 : 1, 'time');
      }
      return;
    }

    const inp1 = raw1 || EMPTY_INPUT;
    const inp2 = this.mode === 'cpu'
      ? this.cpuInput(this.p2, this.p1)
      : this.mode === 'training' ? this.dummyInput() : raw2 || EMPTY_INPUT;
    this.p1.update(inp1, this.p2, this);
    this.p2.update(inp2, this.p1, this);
    this.trackMoveStart(this.p1);

    // Melee hits.
    this.resolveAttack(this.p1, this.p2);
    this.resolveAttack(this.p2, this.p1);

    // Projectiles.
    for (let i = this.projectiles.length - 1; i >= 0; i -= 1) {
      const p = this.projectiles[i];
      p.x += p.vx;
      p.life -= 1;
      const def = this.fighters.find((f) => f.id !== p.owner);
      let dead = p.life <= 0 || p.x < -80 || p.x > CFG.W + 80;
      if (!dead && def.hp > 0) dead = this.resolveProjectile(p, def);
      if (dead) {
        if (p.x > -80 && p.x < CFG.W + 80) this.fx.burst(p.x, p.y, p.kind);
        this.projectiles.splice(i, 1);
      }
    }

    // Training never ends: the dummy refills instead of dying, and the
    // timer stays full so rounds never time out.
    if (this.mode === 'training') {
      this.timer = CFG.ROUND_TIME * 60;
      if (this.p2.hp <= 0) {
        this.p2.hp = this.p2.maxHp;
        this.p2.ko = false;
        this.p2.state = 'idle';
        this.p2.stateT = 0;
        this.p2.rage = false;
      } else if (this.p2.hp < this.p2.maxHp) {
        this.p2.hp = Math.min(this.p2.maxHp, this.p2.hp + 0.5);
      }
    }

    // KO check (not in training — the dummy just refills).
    if (this.mode !== 'training') {
      if (this.p1.hp <= 0 && this.phase === 'fight') this.endRound(1, 'ko');
      else if (this.p2.hp <= 0 && this.phase === 'fight') this.endRound(0, 'ko');
    }

    this.fx.update();
  }
}
