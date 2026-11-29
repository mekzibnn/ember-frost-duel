// The match: rounds, timer, hit resolution, meter, combos, counter-hits,
// Rage, projectiles, the CPU brain and the phase flow (intro, fight,
// round end, match end). The world owns the rules; the renderer only
// shows what happened here, and the effects only dress it up.

import {
  ARENA, COMBO_WINDOW, COUNTER_MULT, CHIP_FRACTION, FIELD,
  FIGHTERS, RAGE_HP, RAGE_MULT, ROUND_SECONDS, ROUNDS_TO_WIN, SURGE_COST,
} from './config.js';
import { createRandom } from './random.js';
import { moveOf, SURGE_PROJECTILE } from './moves.js';
import {
  createFighter, resetFighter, fighterHurtBox, fighterAttackBox,
  fighterIsBlocking, fighterStartAttack, fighterStep, fighterApplyHit,
  fighterApplyBlock, fighterAddMeter, fighterSetKo, fighterSetWin,
} from './fighter.js';

const INTRO_FRAMES = 70;
const ROUND_END_FRAMES = 150;

export function createWorld(seed) {
  const world = {
    rng: createRandom(seed),
    fighters: [createFighter(FIGHTERS.ember, 1), createFighter(FIGHTERS.frost, -1)],
    projectiles: [],
    round: 1,
    timerFrames: ROUND_SECONDS * 60,
    phase: 'intro',
    phaseT: 0,
    hitstop: 0,
    winnerId: null,
    roundWinnerId: null,
    timeUp: false,
    lastHit: null,
  };
  return world;
}

export function resetWorld(world) {
  world.fighters[0].wins = 0;
  world.fighters[1].wins = 0;
  world.round = 1;
  startRound(world);
}

export function startRound(world) {
  const [a, b] = world.fighters;
  resetFighter(a, FIGHTERS.ember.spawnX, 1);
  resetFighter(b, FIGHTERS.frost.spawnX, -1);
  a.meter = Math.min(a.meter, 100);
  b.meter = Math.min(b.meter, 100);
  world.projectiles = [];
  world.timerFrames = ROUND_SECONDS * 60;
  world.phase = 'intro';
  world.phaseT = 0;
  world.hitstop = 0;
  world.roundWinnerId = null;
  world.timeUp = false;
  world.lastHit = null;
}

function boxesOverlap(a, b) {
  return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
}

function endRound(world, winner, loser, how, events) {
  world.roundWinnerId = winner.def.id;
  winner.wins += 1;
  fighterSetWin(winner);
  fighterSetKo(loser);
  world.phase = 'roundEnd';
  world.phaseT = 0;
  world.projectiles = [];
  events.push({ kind: 'ko', winner: winner.def.id, how, x: loser.x, y: loser.y - 160 });
}

function endRoundByTime(world, events) {
  const [a, b] = world.fighters;
  let winner = a;
  let loser = b;
  if (b.hp > a.hp || (b.hp === a.hp && b.meter > a.meter)) {
    winner = b;
    loser = a;
  }
  world.timeUp = true;
  endRound(world, winner, loser, 'time', events);
}

/** Resolve one connecting strike (or projectile) against its defender. */
function resolveHit(world, attacker, defender, move, events, projectile) {
  const defenderMove = defender.attackId ? moveOf(defender.def.id, defender.attackId) : null;
  const counter = defender.state === 'attack' && defenderMove
    && defender.attackT < defenderMove.startup;
  const blocking = fighterIsBlocking(defender)
    && (move.height === 'mid' || (move.height === 'low' && defender.crouching));
  const hx = (attacker.x + defender.x) / 2;
  const hy = defender.y - defender.def.height * 0.55;

  if (blocking) {
    const chip = Math.max(1, Math.round(move.damage * CHIP_FRACTION));
    fighterApplyBlock(defender, chip, 12);
    fighterAddMeter(defender, 8);
    fighterAddMeter(attacker, 3);
    events.push({ kind: 'block', x: hx, y: hy, chip, defender: defender.def.id });
    world.hitstop = 2;
    if (defender.hp <= 0) endRound(world, attacker, defender, 'chip', events);
    return;
  }

  const mult = (attacker.rage ? RAGE_MULT : 1) * (counter ? COUNTER_MULT : 1);
  const damage = Math.max(1, Math.round(move.damage * mult));
  const stun = 6 + damage;
  fighterApplyHit(defender, damage, attacker.facing, move.knock, stun);
  fighterAddMeter(attacker, move.meterGain + (attacker.comboTimer > 0 ? 2 : 0));
  fighterAddMeter(defender, Math.round(damage * 0.8));
  attacker.combo = attacker.comboTimer > 0 ? attacker.combo + 1 : 1;
  attacker.comboTimer = COMBO_WINDOW;
  const heavy = move.id === 'heavy' || move.id === 'airHeavy';
  events.push({
    kind: 'hit', x: hx, y: hy, damage, move: move.id, counter, heavy,
    attacker: attacker.def.id, defender: defender.def.id, projectile: !!projectile,
  });
  world.hitstop = move.hitstop + (counter ? 2 : 0);
  world.lastHit = { x: hx, y: hy, damage, move: move.id, counter, heavy, frame: 0 };
  if (defender.hp <= 0) endRound(world, attacker, defender, 'ko', events);
}

function spawnSurge(world, fighter, move, events) {
  const spec = SURGE_PROJECTILE[fighter.def.id];
  const px = fighter.x + fighter.facing * (fighter.def.halfWidth + 10);
  world.projectiles.push({
    owner: fighter.def.id,
    kind: spec.kind,
    x: px,
    y: fighter.y + spec.yOff,
    vx: fighter.facing * spec.speed,
    w: spec.width,
    h: spec.height,
    damage: move.damage,
    knock: move.knock,
    move,
    life: 180,
  });
  events.push({ kind: 'surge', x: px, y: fighter.y + spec.yOff, owner: fighter.def.id });
}

/**
 * One fixed step of the match. `inputs` holds one control object per
 * fighter: { move, jump, crouch, jab, heavy, low, surge, dash } where the
 * attack fields are edge-triggered. Events are appended to `events`.
 */
export function worldStep(world, inputs, events) {
  if (world.hitstop > 0) {
    world.hitstop -= 1;
    return;
  }
  const [a, b] = world.fighters;

  if (world.phase === 'intro') {
    world.phaseT += 1;
    if (world.phaseT >= INTRO_FRAMES) {
      world.phase = 'fight';
      world.phaseT = 0;
      events.push({ kind: 'fight', round: world.round });
    }
    return;
  }
  if (world.phase === 'roundEnd') {
    world.phaseT += 0.5;
    if (world.phaseT >= ROUND_END_FRAMES) {
      const winner = world.fighters.find((f) => f.def.id === world.roundWinnerId);
      if (winner && winner.wins >= ROUNDS_TO_WIN) {
        world.phase = 'matchEnd';
        world.phaseT = 0;
        world.winnerId = winner.def.id;
        events.push({ kind: 'matchEnd', winner: winner.def.id });
      } else {
        world.round += 1;
        startRound(world);
      }
    }
    return;
  }
  if (world.phase === 'matchEnd') {
    world.phaseT += 1;
    return;
  }

  // --- fight phase ---
  world.timerFrames -= 1;
  if (world.timerFrames <= 0) {
    endRoundByTime(world, events);
    return;
  }

  for (let i = 0; i < 2; i += 1) {
    const f = world.fighters[i];
    const foe = world.fighters[1 - i];
    if (f.state === 'idle' || f.state === 'walk' || f.state === 'crouch') {
      f.facing = foe.x >= f.x ? 1 : -1;
    }
  }

  for (let i = 0; i < 2; i += 1) {
    const f = world.fighters[i];
    const inp = inputs[i];
    if (!inp) continue;
    if (inp.surge && f.meter >= SURGE_COST && f.grounded
      && (f.state === 'idle' || f.state === 'walk' || f.state === 'crouch')) {
      if (fighterStartAttack(f, 'surge')) f.meter -= SURGE_COST;
    } else if (inp.low && f.grounded) {
      fighterStartAttack(f, 'low');
    } else if (inp.heavy) {
      fighterStartAttack(f, f.grounded ? 'heavy' : 'airHeavy');
    } else if (inp.jab) {
      fighterStartAttack(f, f.grounded ? 'jab' : 'airJab');
    }
  }

  for (let i = 0; i < 2; i += 1) {
    fighterStep(world.fighters[i], inputs[i] || { move: 0 }, events);
  }

  // Surge projectiles are born the frame the cast reaches its active frame.
  for (const f of world.fighters) {
    if (f.state === 'attack' && f.attackId === 'surge') {
      const move = moveOf(f.def.id, 'surge');
      if (f.attackT === move.startup) spawnSurge(world, f, move, events);
    }
  }

  // Melee collision: each attacker's swing against the other's body.
  for (let i = 0; i < 2; i += 1) {
    const atk = world.fighters[i];
    const def = world.fighters[1 - i];
    if (atk.state !== 'attack' || atk.attackConnected || !atk.attackId) continue;
    const move = moveOf(atk.def.id, atk.attackId);
    if (!move || move.kind !== 'strike') continue;
    const box = fighterAttackBox(atk, move);
    if (!box) continue;
    if (boxesOverlap(box, fighterHurtBox(def))) {
      atk.attackConnected = true;
      resolveHit(world, atk, def, move, events, false);
      if (world.phase !== 'fight') return;
    }
  }

  // Projectiles fly, expire, and collide (blockable, like a slow strike).
  for (let p = world.projectiles.length - 1; p >= 0; p -= 1) {
    const pr = world.projectiles[p];
    pr.x += pr.vx * (1 / 60);
    pr.life -= 1;
    const foe = world.fighters.find((f) => f.def.id !== pr.owner);
    const box = { x: pr.x - pr.w / 2, y: pr.y - pr.h / 2, w: pr.w, h: pr.h };
    let consumed = pr.life <= 0 || pr.x < ARENA.left - 80 || pr.x > ARENA.right + 80;
    if (!consumed && foe && foe.state !== 'ko' && boxesOverlap(box, fighterHurtBox(foe))) {
      resolveHit(world, world.fighters.find((f) => f.def.id === pr.owner), foe, pr.move, events, true);
      consumed = true;
    }
    if (consumed) world.projectiles.splice(p, 1);
    if (world.phase !== 'fight') return;
  }

  // Combo windows tick down; Rage ignites under a quarter of health.
  for (const f of world.fighters) {
    if (f.comboTimer > 0) {
      f.comboTimer -= 1;
      if (f.comboTimer === 0) f.combo = 0;
    }
    if (!f.rage && f.hp > 0 && f.hp <= RAGE_HP) {
      f.rage = true;
      events.push({ kind: 'rage', x: f.x, y: f.y - f.def.height, fighter: f.def.id });
    }
  }

  // Bodies never overlap: push the pair apart when they crowd each other.
  const gap = (a.def.halfWidth + b.def.halfWidth) * 0.85;
  const dx = b.x - a.x;
  if (Math.abs(dx) < gap && a.state !== 'ko' && b.state !== 'ko') {
    const push = (gap - Math.abs(dx)) / 2;
    const dir = dx >= 0 ? 1 : -1;
    a.x = Math.max(ARENA.left, a.x - push * dir);
    b.x = Math.min(ARENA.right, b.x + push * dir);
  }
}

/** Force the match-end screen (used by the KO staged screenshot). */
export function worldForceMatchEnd(world, winnerId) {
  const winner = world.fighters.find((f) => f.def.id === winnerId);
  const loser = world.fighters.find((f) => f.def.id !== winnerId);
  winner.wins = ROUNDS_TO_WIN;
  fighterSetWin(winner);
  fighterSetKo(loser);
  world.phase = 'matchEnd';
  world.phaseT = 0;
  world.winnerId = winnerId;
  world.roundWinnerId = winnerId;
  world.projectiles = [];
}

/** Seconds left on the round timer, rounded up for the HUD. */
export function worldTimeLeft(world) {
  return Math.max(0, Math.ceil(world.timerFrames / 60));
}

// ---------------------------------------------------------------------------
// The CPU brain: a small plan-based opponent. It re-decides every few
// frames, then plays its plan out: approach, retreat, block, jump in, or
// one attack. It blocks when the foe winds up, punishes whiffed swings,
// spends a full meter at once, and keeps its distance when hurt.
// ---------------------------------------------------------------------------

export function worldCpuInput(world, me, foe) {
  const input = { move: 0, jump: false, crouch: false, jab: false, heavy: false, low: false, surge: false, dash: false };
  me.cpuTimer -= 1;
  if (me.cpuTimer <= 0 || !me.cpuPlan) {
    const dist = Math.abs(foe.x - me.x);
    const r = world.rng;
    let plan;
    if (me.meter >= SURGE_COST && dist < 520 && r.chance(0.55)) {
      plan = { act: 'surge', t: 22 };
    } else if (foe.state === 'attack' && foe.attackT < 12 && r.chance(0.5)) {
      plan = { act: 'block', t: 20 };
    } else if (me.hp <= RAGE_HP && r.chance(0.45)) {
      plan = { act: 'retreat', t: 26 };
    } else if (dist > 320) {
      plan = r.chance(0.3) ? { act: 'jumpIn', t: 42 } : { act: 'approach', t: 26 };
    } else if (dist > 185) {
      plan = r.chance(0.35) ? { act: 'heavy', t: 18 } : { act: 'approach', t: 16 };
    } else {
      const roll = r.next();
      if (roll < 0.38) plan = { act: 'jab', t: 14 };
      else if (roll < 0.62) plan = { act: 'heavy', t: 20 };
      else if (roll < 0.8) plan = { act: 'low', t: 16 };
      else if (roll < 0.9) plan = { act: 'block', t: 18 };
      else plan = { act: 'retreat', t: 20 };
    }
    me.cpuPlan = plan;
    me.cpuTimer = plan.t + r.int(4, 14);
    me.cpuEdge = true;
  }

  const toward = foe.x > me.x ? 1 : -1;
  const plan = me.cpuPlan;
  const first = me.cpuEdge;
  me.cpuEdge = false;
  if (plan.act === 'approach') input.move = toward;
  else if (plan.act === 'retreat') input.move = -toward;
  else if (plan.act === 'block') input.move = -toward;
  else if (plan.act === 'jumpIn') {
    input.move = toward;
    if (first) input.jump = true;
    // Once airborne and close, drop the air heavy on the way down.
    if (!me.grounded && Math.abs(foe.x - me.x) < 260) input.heavy = true;
  } else if (plan.act === 'jab' && first) input.jab = true;
  else if (plan.act === 'heavy' && first) input.heavy = true;
  else if (plan.act === 'low' && first) {
    input.crouch = true;
    input.low = true;
  } else if (plan.act === 'surge' && first) input.surge = true;
  return input;
}
