// Fighter: one combatant's state machine. A fighter is always in exactly
// one state — idle, walk, jump, crouch, dash, attack, hit, blockstun, ko or
// win — and this file owns every transition between them, plus HP, meter,
// facing, knockback and the boxes other modules collide against.
// It never draws anything and never reads the keyboard: input arrives as a
// small plain object from input.js, effects leave through world.spawn*.

import { MOVES, blockstunFor } from './moves.js';
import {
  ARENA_LEFT,
  ARENA_RIGHT,
  CHIP_FRACTION,
  DASH_COOLDOWN_FRAMES,
  DASH_FRAMES,
  DASH_SPEED,
  GRAVITY,
  MAX_FALL,
  METER_MAX,
  METER_ON_BLOCK,
  METER_ON_HIT_TAKEN,
} from './config.js';

const HIT_STUN_BASE = 10;

export class Fighter {
  constructor(def, x, facing) {
    this.def = def;
    this.id = def.id;
    this.name = def.name;
    this.colors = def.colors;
    this.height = def.height;
    this.halfWidth = def.halfWidth;
    this.walkSpeed = def.walkSpeed;
    this.jumpSpeed = def.jumpSpeed;
    this.knockbackTaken = def.knockbackTaken;
    this.reset(x, facing);
    this.wins = 0;
  }

  reset(x, facing) {
    this.x = x;
    this.y = 0; // feet height above the ground line; 0 = standing on it
    this.vx = 0;
    this.vy = 0;
    this.facing = facing;
    this.hp = 100;
    this.meter = 0;
    this.state = 'idle';
    this.t = 0;
    this.attackKey = null;
    this.attackHit = false;
    this.chainUsed = false;
    this.bufferedAttack = null;
    this.dashDir = 0;
    this.dashCooldown = 0;
    this.hitStun = 0;
    this.blockStun = 0;
    this.walkPhase = 0;
    this.onGround = true;
    this.crouchBlocking = false;
  }

  get alive() {
    return this.hp > 0;
  }

  get heightNow() {
    if (this.state === 'ko') return 34;
    if (this.state === 'crouch' || this.crouchBlocking) return Math.round(this.height * 0.62);
    return this.height;
  }

  get halfWidthNow() {
    return this.state === 'ko' ? Math.round(this.height * 0.48) : this.halfWidth;
  }

  // Standing in a blocking stance: on the ground, not mid-move, holding
  // away from the opponent. Crouch + away = low block.
  get blocking() {
    if (!this.onGround) return false;
    if (this.state !== 'idle' && this.state !== 'walk' && this.state !== 'crouch') return false;
    return this.holdingAway;
  }

  hurtBox() {
    const h = this.heightNow;
    const w = this.halfWidthNow;
    return { x0: this.x - w, y0: -h, x1: this.x + w, y1: 0 };
  }

  // The strike box, only while an attack is in its active frames.
  attackBox() {
    if (this.state !== 'attack' || !this.attackKey) return null;
    const move = MOVES[this.id][this.attackKey];
    if (this.t < move.startup || this.t >= move.startup + move.active) return null;
    const front = this.x + this.facing * this.halfWidth;
    const x0 = this.facing === 1 ? front : front - move.reach;
    const x1 = this.facing === 1 ? front + move.reach : front;
    const h = this.height;
    if (move.height === 'low') {
      return { x0, y0: -Math.round(h * 0.45), x1, y1: -4 };
    }
    return { x0, y0: -Math.round(h * 0.88), x1, y1: -Math.round(h * 0.28) };
  }

  gainMeter(n) {
    this.meter = Math.max(0, Math.min(METER_MAX, this.meter + n));
  }

  startAttack(key) {
    const move = MOVES[this.id][key];
    if (!move) return false;
    if (key === 'surge' && this.meter < METER_MAX) return false;
    this.state = 'attack';
    this.t = 0;
    this.attackKey = key;
    this.attackHit = false;
    this.chainUsed = false;
    this.bufferedAttack = null;
    this.vx = 0;
    if (key === 'surge') this.meter = 0;
    return true;
  }

  // Resolve one incoming strike. Returns what happened so world can set
  // hit-stop, sparks and sound. `dir` is +1 when the attacker is to the
  // left of this fighter (knockback pushes right), -1 otherwise.
  takeHit(move, dir, world) {
    const lowBlock = this.blocking && (this.state === 'crouch' || this.crouchBlocking);
    const blocked = this.blocking && (move.height === 'mid' || lowBlock);
    if (blocked) {
      const chip = Math.max(1, Math.round(move.damage * CHIP_FRACTION));
      this.hp = Math.max(0, this.hp - chip);
      this.gainMeter(METER_ON_BLOCK);
      this.state = 'blockstun';
      this.t = 0;
      this.blockStun = blockstunFor(move);
      this.vx = dir * move.knockback * 0.45;
      world.spawnSpark(this.x - dir * this.halfWidth, -this.height * 0.6, 'block');
      world.playSound('block');
      if (this.hp <= 0) this.fallDown(world);
      return { blocked: true, damage: chip, ko: this.hp <= 0, hitstop: 2 };
    }
    this.hp = Math.max(0, this.hp - move.damage);
    this.gainMeter(METER_ON_HIT_TAKEN);
    this.vx = dir * move.knockback * this.knockbackTaken;
    this.vy = 0;
    world.spawnSpark(this.x - dir * this.halfWidth, -this.height * 0.62, move.key === 'heavy' ? 'heavy' : 'hit');
    world.spawnFloater(this.x, -this.height - 14, `-${move.damage}`, move.key === 'heavy' ? '#ffd76a' : '#ffffff');
    world.playSound(move.sfx ?? (move.key === 'heavy' ? 'heavy' : 'jab'));
    if (this.hp <= 0) {
      this.fallDown(world);
      return { blocked: false, damage: move.damage, ko: true, hitstop: move.hitstop + 4 };
    }
    this.state = 'hit';
    this.t = 0;
    this.hitStun = HIT_STUN_BASE + move.hitstop;
    return { blocked: false, damage: move.damage, ko: false, hitstop: move.hitstop };
  }

  fallDown(world) {
    this.state = 'ko';
    this.t = 0;
    this.vx = 0;
    world.playSound('ko');
  }

  // `input` is { move:-1|0|1, jump, crouch, attack, dash:-1|0|1 } in screen
  // space; `foe` is the other fighter. Called once per fixed step, never
  // while the world is in hit-stop.
  update(input, foe, world) {
    this.t++;
    if (this.dashCooldown > 0) this.dashCooldown--;
    // Which way is "away" this frame (recomputed every step: facing flips
    // when the opponent crosses over).
    const away = this.facing === 1 ? input.move === -1 : input.move === 1;
    this.holdingAway = away;
    this.crouchBlocking = away && input.crouch && this.onGround;

    switch (this.state) {
      case 'ko':
      case 'win':
        this.vx *= 0.8;
        this.x += this.vx;
        break;

      case 'hit': {
        this.x += this.vx;
        this.vx *= 0.82;
        // A hit taken mid-jump still falls back to the ground.
        if (!this.onGround) {
          this.vy -= GRAVITY;
          if (this.vy < -MAX_FALL) this.vy = -MAX_FALL;
          this.y += this.vy;
          if (this.y <= 0) {
            this.y = 0;
            this.vy = 0;
            this.onGround = true;
          }
        }
        if (this.t >= this.hitStun) {
          this.state = 'idle';
          this.t = 0;
          this.vx = 0;
        }
        break;
      }

      case 'blockstun': {
        this.x += this.vx;
        this.vx *= 0.8;
        if (this.t >= this.blockStun) {
          this.state = 'idle';
          this.t = 0;
          this.vx = 0;
        }
        break;
      }

      case 'attack': {
        const move = MOVES[this.id][this.attackKey];
        // Jab chains into a second jab if pressed during the first.
        // Any other buffered strike must differ from the current move, so
        // a held button cannot loop the same heavy over and over.
        if (input.attack === 'jab' && move.chainInto && !this.chainUsed && this.t >= move.startup) {
          this.bufferedAttack = 'jab';
          this.chainUsed = true;
        } else if (input.attack && input.attack !== this.attackKey && this.t >= move.startup + move.active - 1) {
          this.bufferedAttack = input.attack;
        }
        // Surge spawns its projectile the moment the active frames start.
        if (move.projectile && this.t === move.startup && !this.attackHit) {
          world.spawnProjectile(this, move);
          this.attackHit = true;
        }
        // Heavy lunges a little as it swings.
        if (this.attackKey === 'heavy' && this.t >= move.startup && this.t < move.startup + move.active) {
          this.x += this.facing * 2.2;
        }
        if (this.t >= move.startup + move.active + move.recovery) {
          this.state = 'idle';
          this.t = 0;
          const next = this.bufferedAttack;
          this.bufferedAttack = null;
          if (next) this.tryAttack(next, input);
        }
        break;
      }

      case 'dash': {
        const k = 1 - this.t / DASH_FRAMES;
        this.x += this.dashDir * DASH_SPEED * Math.max(0.25, k);
        if (this.t % 3 === 0) world.spawnAfterimage(this);
        if (this.t >= DASH_FRAMES) {
          this.state = 'idle';
          this.t = 0;
        }
        break;
      }

      case 'jump': {
        this.vy -= GRAVITY;
        if (this.vy < -MAX_FALL) this.vy = -MAX_FALL;
        this.y += this.vy;
        this.x += input.move * this.walkSpeed * 0.7;
        if (this.y <= 0) {
          this.y = 0;
          this.vy = 0;
          this.onGround = true;
          this.state = 'idle';
          this.t = 0;
        }
        break;
      }

      default: {
        // idle / walk / crouch: full control.
        if (this.onGround) {
          this.facing = foe.x >= this.x ? 1 : -1;
        }
        if (input.jump && this.onGround) {
          this.state = 'jump';
          this.t = 0;
          this.vy = this.jumpSpeed;
          this.onGround = false;
          world.playSound('jump');
          break;
        }
        if (input.dash !== 0 && this.dashCooldown <= 0 && this.onGround) {
          this.state = 'dash';
          this.t = 0;
          this.dashDir = input.dash;
          this.dashCooldown = DASH_COOLDOWN_FRAMES;
          world.playSound('dash');
          break;
        }
        if (input.attack) {
          if (this.tryAttack(input.attack, input)) break;
        }
        if (input.crouch && this.onGround) {
          this.state = 'crouch';
          this.t = 0;
        } else if (input.move !== 0 && !away) {
          this.state = 'walk';
          this.walkPhase += 0.22;
          this.x += input.move * this.walkSpeed;
        } else {
          // Holding away is the block stance: stand still. Anything else
          // is standing still too — idle either way.
          this.state = 'idle';
          this.t = 0;
        }
        break;
      }
    }

    // Leaving crouch when the stick is released.
    if (this.state === 'crouch' && !input.crouch) {
      this.state = 'idle';
      this.t = 0;
    }
    this.x = Math.max(ARENA_LEFT, Math.min(ARENA_RIGHT, this.x));
  }

  tryAttack(key, input) {
    // Crouch + jab = low kick; Surge needs a full meter.
    let use = key;
    if (key === 'jab' && (this.state === 'crouch' || input.crouch)) use = 'low';
    if (use === 'surge' && this.meter < METER_MAX) return false;
    return this.startAttack(use);
  }
}
