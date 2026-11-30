// Fighter: one combatant. State machine + physics + hurt/attack boxes.
// Rendering reads state here but lives in render.js; hit resolution
// lives in world.js. This file only owns the fighter itself.

import { CFG } from './config.js';
import { MOVES } from './moves.js';

export class Fighter {
  constructor(def, x, facing) {
    this.def = def;
    this.id = def.id;
    this.name = def.name;
    this.maxHp = CFG.MAX_HP;
    this.reset(x, facing);
    this.wins = 0;
    const seeds = { ember: 0, frost: 2.1, gale: 1.2, boulder: 3.0 };
    this.idleSeed = seeds[def.id] !== undefined ? seeds[def.id] : 1.7;
  }

  reset(x, facing) {
    this.x = x;
    this.y = CFG.GROUND;
    this.vx = 0;
    this.vy = 0;
    this.facing = facing;
    this.hp = this.maxHp;
    this.meter = 0;
    this.state = 'idle';
    this.stateT = 0;
    this.moveKey = null;
    this.move = null;
    this.moveT = 0;
    this.attackId = 0;
    this.hasHit = false;
    this.blocking = false;
    this.crouch = false;
    this.airborne = false;
    this.airUsed = false;
    this.combo = 0;
    this.comboT = 0;
    this.rage = false;
    this.hurtT = 0;
    this.flash = 0;
    this.dashT = 0;
    this.dashDir = 0;
    this.walkPhase = 0;
    this.jabToggle = false;
    this.perfect = true;
    this.winPose = false;
    this.ko = false;
  }

  get height() {
    return this.def.height;
  }
  get width() {
    return this.def.width;
  }

  // Hurt box in world coords: {x0, y0(top), x1, y1(bottom)}.
  hurtBox() {
    const h = this.ko ? 46 : this.height * (this.crouch ? 0.72 : 1);
    const w = this.ko ? this.height * 0.85 : this.width;
    return {
      x0: this.x - w / 2,
      x1: this.x + w / 2,
      y0: this.y - h,
      y1: this.y,
    };
  }

  // Current attack box while in the active window, else null.
  attackBox() {
    if (this.state !== 'attack' || !this.move) return null;
    const m = this.move;
    if (this.moveT < m.startup || this.moveT >= m.startup + m.active) return null;
    const reach = m.reach;
    const x0 = this.facing > 0 ? this.x + 10 : this.x - reach;
    const x1 = this.facing > 0 ? this.x + reach : this.x - 10;
    let y0;
    let y1;
    if (m.kind === 'low') {
      y0 = this.y - 90;
      y1 = this.y - 6;
    } else if (m.kind === 'air') {
      y0 = this.y - this.height * 0.85;
      y1 = this.y - 10;
    } else {
      y0 = this.y - this.height * 0.82;
      y1 = this.y - this.height * 0.28;
    }
    return { x0, x1, y0, y1 };
  }

  startMove(key) {
    const table = MOVES[this.id];
    const m = table[key];
    if (!m) return false;
    this.state = 'attack';
    this.stateT = 0;
    this.moveKey = key;
    this.move = m;
    this.moveT = 0;
    this.attackId += 1;
    this.hasHit = false;
    this.vx = 0;
    return true;
  }

  // Can this fighter block a move of the given height right now?
  blocksHeight(height) {
    if (!this.blocking) return false;
    if (height === 'high') return !this.crouch;
    if (height === 'low') return this.crouch;
    return true; // 'mid' is blocked either way
  }

  takeHit(dmg, stun, knock, dir) {
    this.hp = Math.max(0, this.hp - dmg);
    this.perfect = false;
    this.rage = this.hp > 0 && this.hp <= CFG.RAGE_HP;
    this.state = 'hit';
    this.stateT = 0;
    this.move = null;
    this.moveKey = null;
    this.hurtT = stun;
    this.flash = 5;
    this.vx = knock * dir;
    if (this.airborne) this.vy = Math.min(this.vy, -2);
    this.meter = Math.min(CFG.MAX_METER, this.meter + 5);
  }

  takeChip(dmg, knock, dir) {
    this.hp = Math.max(0, this.hp - dmg);
    this.perfect = false;
    this.hurtT = 6;
    this.flash = 3;
    this.vx = knock * 0.5 * dir;
    this.meter = Math.min(CFG.MAX_METER, this.meter + 2);
  }

  update(inp, foe, world) {
    this.stateT += 1;
    if (this.flash > 0) this.flash -= 1;
    if (this.comboT > 0) {
      this.comboT -= 1;
      if (this.comboT === 0) this.combo = 0;
    }

    // Facing always tracks the opponent while standing.
    if (!this.ko && this.state !== 'attack') {
      this.facing = foe.x >= this.x ? 1 : -1;
    }

    const awayHeld = this.facing > 0 ? inp.left : inp.right;
    const towardHeld = this.facing > 0 ? inp.right : inp.left;

    switch (this.state) {
      case 'idle':
      case 'walk': {
        this.blocking = awayHeld;
        this.crouch = !!inp.crouch && !this.airborne;
        if (this.blocking) {
          this.state = 'idle';
          this.vx = 0;
          break;
        }
        if (inp.jump && !this.airborne) {
          this.vy = CFG.JUMP_VEL;
          this.airborne = true;
          this.state = 'jump';
          this.airUsed = false;
          world.fx.dust(this.x, this.y, 6);
          world.audio.jump();
          break;
        }
        if (inp.dash && this.dashT <= 0) {
          this.state = 'dash';
          this.dashT = CFG.DASH_FRAMES;
          this.dashDir = towardHeld ? this.facing : -this.facing;
          world.fx.ghost(this);
          world.audio.dash();
          break;
        }
        if (inp.jab) {
          this.crouch = !!inp.crouch;
          if (this.crouch) this.startMove('low');
          else {
            this.jabToggle = !this.jabToggle;
            this.startMove(this.jabToggle ? 'jab' : 'jab2');
          }
          break;
        }
        if (inp.heavy) {
          this.crouch = !!inp.crouch;
          if (this.crouch) this.startMove('low');
          else this.startMove('heavy');
          break;
        }
        if (inp.surge && this.meter >= CFG.MAX_METER) {
          world.spawnSurge(this);
          this.state = 'idle';
          this.stateT = 0;
          break;
        }
        // walk
        if (towardHeld || awayHeld) {
          this.state = 'walk';
          this.vx = this.facing * (towardHeld ? 1 : -1) * this.def.speed * 0.6;
          this.walkPhase += 0.22;
        } else {
          this.state = 'idle';
          this.vx = 0;
        }
        break;
      }
      case 'jump': {
        this.blocking = false;
        if (inp.jab && !this.airUsed) {
          this.airUsed = true;
          this.startMove('airJab');
          break;
        }
        if (inp.heavy && !this.airUsed) {
          this.airUsed = true;
          this.startMove('airHeavy');
          break;
        }
        if (towardHeld) this.vx = this.facing * this.def.speed * 0.7;
        else if (awayHeld) this.vx = -this.facing * this.def.speed * 0.7;
        else this.vx *= 0.94;
        break;
      }
      case 'dash': {
        this.vx = this.dashDir * CFG.DASH_SPEED;
        this.dashT -= 1;
        if (this.dashT % 3 === 0) world.fx.ghost(this);
        world.fx.speedLine(this);
        if (this.dashT <= 0) {
          this.state = 'idle';
          this.vx = 0;
        }
        break;
      }
      case 'attack': {
        this.moveT += 1;
        const m = this.move;
        if (this.moveT >= m.startup + m.active + m.recovery) {
          const wasAir = m.kind === 'air';
          this.state = wasAir && this.airborne ? 'jump' : 'idle';
          this.move = null;
          this.moveKey = null;
          this.stateT = 0;
        }
        break;
      }
      case 'hit': {
        if (this.stateT >= this.hurtT) {
          this.state = this.airborne ? 'jump' : 'idle';
          this.stateT = 0;
        }
        break;
      }
      case 'ko':
      case 'win':
        break;
      default:
        this.state = 'idle';
        break;
    }

    // Gravity + ground.
    if (this.airborne || this.vy !== 0) {
      this.vy += CFG.GRAVITY;
      this.y += this.vy;
      if (this.y >= CFG.GROUND) {
        this.y = CFG.GROUND;
        this.vy = 0;
        if (this.airborne) {
          this.airborne = false;
          world.fx.dust(this.x, this.y, 8);
          if (this.state === 'jump') {
            this.state = 'idle';
            this.stateT = 0;
          }
        }
      }
    }

    // Horizontal motion + friction + arena bounds.
    this.x += this.vx;
    if (this.state !== 'dash') this.vx *= 0.82;
    if (Math.abs(this.vx) < 0.08) this.vx = 0;
    const minX = 70;
    const maxX = CFG.W - 70;
    if (this.x < minX) this.x = minX;
    if (this.x > maxX) this.x = maxX;

    // Body separation so fighters never overlap.
    const push = (this.width + foe.width) / 2 - 14;
    const dx = this.x - foe.x;
    if (!this.ko && !foe.ko && Math.abs(dx) < push && Math.abs(this.y - foe.y) < 120) {
      const shove = (push - Math.abs(dx)) / 2;
      this.x += dx >= 0 ? shove : -shove;
    }
  }
}
