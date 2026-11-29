// One fighter: its body, its state machine and its physics. This file
// knows nothing about the match around it — the world decides when an
// attack starts and whether it lands; this file only moves, jumps, dashes
// and recovers. States: idle, walk, jump, crouch, dash, attack, hit,
// block, ko, win.

import { ARENA, FIELD } from './config.js';
import { moveOf } from './moves.js';

const DASH_FRAMES = 10;
const DASH_SPEED = 920;
const DASH_COOLDOWN = 26;
const HIT_STUN_BASE = 10;

export function createFighter(def, facing) {
  return {
    def,
    facing,
    x: def.spawnX,
    y: FIELD.groundY,
    vx: 0,
    vy: 0,
    grounded: true,
    state: 'idle',
    stateT: 0,
    attackId: null,
    attackT: 0,
    attackConnected: false,
    crouching: false,
    hp: 100,
    meter: 0,
    wins: 0,
    combo: 0,
    comboTimer: 0,
    rage: false,
    hitFlash: 0,
    hitStun: 0,
    blockStun: 0,
    walkPhase: 0,
    dashCd: 0,
    dashDir: 0,
    cpuTimer: 0,
    cpuPlan: null,
    cpuEdge: false,
  };
}

export function resetFighter(f, x, facing) {
  f.x = x;
  f.y = FIELD.groundY;
  f.vx = 0;
  f.vy = 0;
  f.facing = facing;
  f.grounded = true;
  f.state = 'idle';
  f.stateT = 0;
  f.attackId = null;
  f.attackT = 0;
  f.attackConnected = false;
  f.crouching = false;
  f.hp = 100;
  f.meter = 0;
  f.combo = 0;
  f.comboTimer = 0;
  f.rage = false;
  f.hitFlash = 0;
  f.hitStun = 0;
  f.blockStun = 0;
  f.walkPhase = 0;
  f.dashCd = 0;
  f.cpuTimer = 0;
  f.cpuPlan = null;
}

/** The body box an attack must overlap: narrower and shorter while crouched. */
export function fighterHurtBox(f) {
  const h = f.def.height * (f.crouching || f.state === 'crouch' ? 0.72 : 1);
  const w = f.def.halfWidth * 2;
  if (f.state === 'ko') return { x: f.x - 95, y: f.y - 42, w: 190, h: 42 };
  return { x: f.x - f.def.halfWidth, y: f.y - h, w, h };
}

/**
 * The strike box of the current swing, or null when the swing is not in
 * its active frames. The box reaches forward from the fighter's front
 * edge by the move's reach; low swings hug the ground.
 */
export function fighterAttackBox(f, move) {
  if (f.state !== 'attack' || !move || move.kind !== 'strike') return null;
  if (f.attackT < move.startup || f.attackT >= move.startup + move.active) return null;
  const front = f.x + f.facing * f.def.halfWidth;
  const x = f.facing === 1 ? front : front - move.reach;
  const top = move.height === 'low' ? f.y - 74 : f.y - f.def.height * 0.8;
  const h = move.height === 'low' ? 64 : f.def.height * 0.52;
  return { x, y: top, w: move.reach, h };
}

/** True while the fighter is holding away from the foe, standing or crouched. */
export function fighterIsBlocking(f) {
  return f.state === 'block';
}

/** Start a swing if the fighter is free to act. Returns false otherwise. */
export function fighterStartAttack(f, moveId) {
  const move = moveOf(f.def.id, moveId);
  if (!move) return false;
  if (f.state !== 'idle' && f.state !== 'walk' && f.state !== 'crouch' && f.state !== 'jump') return false;
  if (move.air && f.grounded) return false;
  if (!move.air && !f.grounded) return false;
  f.state = 'attack';
  f.stateT = 0;
  f.attackId = moveId;
  f.attackT = 0;
  f.attackConnected = false;
  if (f.grounded) f.vx = 0;
  return true;
}

function landFighter(f, events, hard) {
  f.y = FIELD.groundY;
  f.vy = 0;
  f.grounded = true;
  if (f.state === 'jump') {
    f.state = 'idle';
    f.stateT = 0;
    events.push({ kind: 'land', x: f.x, y: f.y, hard: !!hard });
  } else if (f.state === 'attack') {
    const wasAirHeavy = f.attackId === 'airHeavy';
    f.state = 'idle';
    f.stateT = 0;
    f.attackId = null;
    events.push({ kind: 'land', x: f.x, y: f.y, hard: wasAirHeavy });
  }
}

/**
 * One fixed step of movement and state timing. `control` carries held
 * directions and edge-triggered actions for this step. Attack starts are
 * the world's job; this only times them out and moves the body.
 */
export function fighterStep(f, control, events) {
  f.stateT += 1;
  if (f.hitFlash > 0) f.hitFlash -= 1;
  if (f.dashCd > 0) f.dashCd -= 1;

  if (f.state === 'ko' || f.state === 'win') {
    f.vx = 0;
    return;
  }

  if (f.state === 'hit') {
    f.x += f.vx * (1 / 60);
    f.vx *= 0.86;
    if (f.stateT >= f.hitStun) {
      f.state = 'idle';
      f.stateT = 0;
      f.vx = 0;
    }
    clampToArena(f);
    return;
  }

  if (f.state === 'block') {
    if (f.blockStun > 0) f.blockStun -= 1;
    f.x += f.vx * (1 / 60);
    f.vx *= 0.8;
    const stillHolding = f.grounded && control.move === -f.facing;
    if (f.blockStun <= 0 && !stillHolding) {
      f.state = 'idle';
      f.stateT = 0;
    }
    f.crouching = control.crouch && f.grounded;
    clampToArena(f);
    return;
  }

  if (f.state === 'attack') {
    const move = moveOf(f.def.id, f.attackId);
    f.attackT += 1;
    if (!f.grounded) {
      f.vy += f.def.gravity * (1 / 60);
      f.y += f.vy * (1 / 60);
      f.x += f.vx * (1 / 60);
      if (f.y >= FIELD.groundY) landFighter(f, events, false);
    }
    if (move && f.attackT >= move.startup + move.active + move.recovery) {
      f.state = f.grounded ? 'idle' : 'jump';
      f.stateT = 0;
      f.attackId = null;
    }
    clampToArena(f);
    return;
  }

  if (f.state === 'dash') {
    f.vx = f.dashDir * DASH_SPEED;
    f.x += f.vx * (1 / 60);
    if (f.stateT >= DASH_FRAMES) {
      f.state = 'idle';
      f.stateT = 0;
      f.vx = 0;
    }
    clampToArena(f);
    return;
  }

  // Neutral ground states: idle, walk, crouch, jump.
  f.crouching = !!control.crouch && f.grounded;
  if (f.grounded && control.move === -f.facing && f.state !== 'jump') {
    f.state = 'block';
    f.stateT = 0;
    f.vx = 0;
    return;
  }
  if (control.jump && f.grounded) {
    f.vy = -f.def.jumpVel;
    f.grounded = false;
    f.state = 'jump';
    f.stateT = 0;
    events.push({ kind: 'jump', x: f.x, y: f.y });
  }
  if (control.dash && f.grounded && f.dashCd <= 0) {
    f.state = 'dash';
    f.stateT = 0;
    f.dashDir = control.move !== 0 ? control.move : f.facing;
    f.dashCd = DASH_COOLDOWN;
    events.push({ kind: 'dash', x: f.x, y: f.y, dir: f.dashDir });
    return;
  }
  if (f.grounded) {
    if (f.crouching) {
      f.vx = 0;
      f.state = 'crouch';
    } else if (control.move !== 0) {
      f.vx = control.move * f.def.walkSpeed;
      f.state = 'walk';
      f.walkPhase += 0.22;
    } else {
      f.vx = 0;
      f.state = 'idle';
    }
    f.x += f.vx * (1 / 60);
  } else {
    f.vy += f.def.gravity * (1 / 60);
    f.y += f.vy * (1 / 60);
    f.x += (f.vx + control.move * f.def.walkSpeed * 0.45) * (1 / 60);
    if (f.y >= FIELD.groundY) landFighter(f, events, false);
  }
  clampToArena(f);
}

function clampToArena(f) {
  if (f.x < ARENA.left) {
    f.x = ARENA.left;
    f.vx = 0;
  } else if (f.x > ARENA.right) {
    f.x = ARENA.right;
    f.vx = 0;
  }
}

/** A clean hit: damage, knockback away from the attacker, stun, flash. */
export function fighterApplyHit(f, damage, knockDir, knock, stun) {
  f.hp = Math.max(0, f.hp - damage);
  f.vx = knockDir * knock;
  f.vy = 0;
  f.state = 'hit';
  f.stateT = 0;
  f.hitStun = HIT_STUN_BASE + stun;
  f.hitFlash = 6;
  f.combo = 0;
  f.comboTimer = 0;
}

/** A blocked hit: chip damage only, brief block stun, small push. */
export function fighterApplyBlock(f, chip, stun) {
  f.hp = Math.max(0, f.hp - chip);
  f.vx = -f.facing * 46;
  f.state = 'block';
  f.stateT = 0;
  f.blockStun = stun;
}

export function fighterAddMeter(f, amount) {
  f.meter = Math.max(0, Math.min(100, f.meter + amount));
}

export function fighterSetKo(f) {
  f.state = 'ko';
  f.stateT = 0;
  f.vx = 0;
  f.vy = 0;
  f.y = FIELD.groundY;
  f.grounded = true;
  f.attackId = null;
  // A fallen fighter keeps no combo: the counter belongs to the living.
  f.combo = 0;
  f.comboTimer = 0;
}

export function fighterSetWin(f) {
  f.state = 'win';
  f.stateT = 0;
  f.vx = 0;
  f.vy = 0;
  f.attackId = null;
}
