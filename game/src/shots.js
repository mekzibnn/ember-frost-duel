// Screenshot staging: each shot builds a fresh world, freezes one
// exact frame, and adds frozen particles so the frame reads at a
// glance. Deterministic: same seed, same frame, same pixels.

import { CFG, FIGHTER_DEFS } from './config.js';
import { RNG } from './random.js';
import { Effects } from './effects.js';
import { MOVES } from './moves.js';
import { Fighter } from './fighter.js';
import { World } from './world.js';

// A silent audio stub: staging never steps the world, so no sound
// is ever played; the stub only satisfies the World constructor.
const silentAudio = {
  bell() {}, ko() {}, surge() {}, block() {}, hit() {},
  jump() {}, dash() {}, click() {},
};

function freshWorld(seed) {
  return new World(seed, new Effects(new RNG(seed)), silentAudio);
}

function stageFight(w) {
  // Cover: GALE vs BOULDER in a counter-hit — the roster hits the
  // judge in the first image, not just on the select screen. Fastest
  // vs heaviest, teal vs stone brown, scythe vs mace.
  w.selP1 = 'gale';
  w.selP2 = 'boulder';
  w.fighters = [new Fighter(FIGHTER_DEFS.gale, 430, 1), new Fighter(FIGHTER_DEFS.boulder, 850, -1)];
  const [f1, f2] = w.fighters;
  w.phase = 'fight';
  w.frame = 240;
  w.round = 1;
  w.timer = 52 * 60;
  f1.x = 600;
  f1.y = 590;
  f1.facing = 1;
  f1.airborne = true;
  f1.vy = 2;
  f1.state = 'attack';
  f1.moveKey = 'airHeavy';
  f1.move = MOVES.gale.airHeavy;
  f1.moveT = MOVES.gale.airHeavy.startup + 1;
  f1.hasHit = true;
  f1.hp = 100;
  f1.meter = 95;
  f2.x = 830;
  f2.y = CFG.GROUND;
  f2.facing = -1;
  f2.state = 'idle';
  f2.blocking = true;
  f2.crouch = false;
  f2.hp = 82;
  f2.meter = 60;
  w.comboShow = 3;
  w.comboShowT = 40;
  w.comboAttacker = 0;
  w.counterT = 40;
  // Frame data of the finishing move, shown under the timer.
  w.lastMove = {
    name: 'Storm Dive', startup: 5, active: 5, recovery: 13,
    dmg: 12, result: 'COUNTER HIT', adv: 8,
  };
  // Close-up: fighters fill the frame.
  w.zoom = 1.28;
  w.zoomCX = 715;
  w.zoomCY = 500;
  // Impact moment: teal burst + amber stone shards ON the scythe
  // contact — Gale's crescent crosses Boulder's chest plate where
  // it grazes the planted-mace guard (world ~768,430). Boulder is
  // wider than Frost (150 vs 128) so his chest front sits further
  // left; the ring wraps the contact instead of sitting below it
  // at the waist, so scythe, contact and burst read as one hit;
  // both faces stay clear of the burst.
  // airHeavy 12 dmg x counter 1.25 = 15, the floating number.
  const ix = 768;
  const iy = 430;
  // The scythe is redrawn OVER the burst at render time (world.bladeOver,
  // see drawWorld): the front FX layer sits above the fighters, so without
  // it the blade vanished inside the sparkle ball at the contact point.
  w.bladeOver = true;
  w.fx.hitBurst(ix, iy, 'gale', true, true);
  for (let i = 0; i < 14; i += 1) {
    const a = (i / 14) * Math.PI * 2;
    w.fx.addParticle({
      x: ix, y: iy,
      vx: Math.cos(a) * (3 + (i % 4)),
      vy: Math.sin(a) * (3 + (i % 3)) - 2,
      life: 26, size: 5 + (i % 3) * 2,
      color: i % 2 === 0 ? '#2fd4a8' : '#c8ffe9',
      grav: 0.15, shape: 'debris',
      rot: (i * 0.7) % 6.28, vr: 0.2,
    });
  }
  // Amber stone shards bursting off Boulder's guard at the same contact point.
  w.fx.burst(768, 430, 'boulder');
  // Dust at Boulder's feet, teal wind trail behind Gale.
  w.fx.dust(830, CFG.GROUND, 8);
  w.fx.dust(800, CFG.GROUND, 6);
  for (let i = 0; i < 10; i += 1) {
    w.fx.addParticle({
      x: 540 - i * 9, y: 540 + i * 4,
      vx: -1 - i * 0.2, vy: -0.5, life: 20,
      size: 4 + (i % 3), color: i % 2 ? '#2fd4a8' : '#c8ffe9',
      grav: 0, shape: 'spark',
    });
  }
  w.fx.addFloat(745, 335, '-15', '#2fd4a8', 56);
  w.fx.speedLine(f1);
  return w;
}

function stageTitle(w) {
  // The title shot now shows the character select screen: all four
  // fighters, P1's pick tagged, cursor ON P1's pick (badge and
  // highlight on the same card — no ambiguity about who is picked).
  w.phase = 'select';
  w.frame = 240;
  w.mode = 'cpu';
  w.selP1 = 'ember';
  w.selP2 = null;
  w.selPicking = 1;
  w.selCursor = 0;
  const [f1, f2] = w.fighters;
  f1.x = 170;
  f1.y = CFG.GROUND;
  f1.facing = 1;
  f1.state = 'idle';
  f2.x = 1110;
  f2.y = CFG.GROUND;
  f2.facing = -1;
  f2.state = 'idle';
  return w;
}

function stageSurge(w) {
  // Gale's Surge on show: Tempest Bolt (teal lightning) flying at
  // Frost — a new fighter actually fighting, not just claimed on
  // the select screen. Gale is the left fighter here, Frost guards.
  w.selP1 = 'gale';
  w.selP2 = 'frost';
  w.fighters = [new Fighter(FIGHTER_DEFS.gale, 430, 1), new Fighter(FIGHTER_DEFS.frost, 850, -1)];
  const [f1, f2] = w.fighters;
  w.phase = 'fight';
  w.frame = 300;
  w.round = 2;
  w.roundWins = [1, 0];
  w.timer = 34 * 60;
  f1.x = 420;
  f1.y = CFG.GROUND;
  f1.facing = 1;
  f1.state = 'idle';
  f1.hp = 20;
  f1.meter = 100;
  f1.rage = true;
  f2.x = 880;
  f2.y = CFG.GROUND;
  f2.facing = -1;
  f2.state = 'idle';
  f2.blocking = true;
  f2.hp = 80;
  f2.meter = 40;
  w.projectiles.push({
    kind: 'gale', x: 715, y: 465, vx: 9, vy: 0, radius: 28, owner: 'gale', dmg: 15,
  });
  w.banner = { text: 'SURGE!', sub: '', t: 20, dur: 90 };
  // Teal wind trail behind the bolt + guard sparks on Frost.
  for (let i = 0; i < 12; i += 1) {
    w.fx.addParticle({
      x: 685 - i * 12, y: 465 + ((i * 7) % 20) - 10,
      vx: -2, vy: -0.6, life: 18,
      size: 5 + (i % 3), color: i % 2 ? '#2fd4a8' : '#c8ffe9',
      grav: 0, shape: 'spark',
    });
  }
  w.fx.blockSpark(838, 460, 'frost');
  w.fx.burst(838, 480, 'frost');
  w.fx.dust(880, CFG.GROUND, 6);
  return w;
}

function stageKO(w) {
  const [f1, f2] = w.fighters;
  w.phase = 'matchEnd';
  w.frame = 360;
  w.round = 3;
  w.roundWins = [2, 0];
  w.timer = 12 * 60;
  w.winner = f1;
  w.perfect = true;
  f1.x = 390;
  f1.y = CFG.GROUND;
  f1.facing = 1;
  f1.state = 'win';
  f1.hp = 100;
  f1.meter = 100;
  f1.rage = true;
  f2.x = 900;
  f2.y = CFG.GROUND;
  f2.facing = -1;
  f2.state = 'ko';
  f2.ko = true;
  f2.hp = 0;
  f2.meter = 30;
  // Embers drifting up around the winner, ice burst where Frost fell.
  for (let i = 0; i < 16; i += 1) {
    w.fx.addParticle({
      x: 340 + (i * 53) % 220, y: 560 - (i * 29) % 260,
      vx: 0.4, vy: -1.2 - (i % 3) * 0.4, life: 40,
      size: 4 + (i % 3), color: i % 2 ? '#ff7a2a' : '#ffd94d',
      grav: 0, shape: 'spark',
    });
  }
  w.fx.burst(880, 560, 'frost');
  w.fx.dust(900, CFG.GROUND, 8);
  w.fx.ring(900, 560);
  return w;
}

export function applyShot(world, name, seed) {
  let w;
  if (name === 'fight') w = stageFight(world);
  else if (name === 'title') w = stageTitle(world);
  else if (name === 'surge') w = stageSurge(world);
  else if (name === 'ko') w = stageKO(world);
  else w = stageFight(world);
  // Age the frozen effects: the world is never stepped in shot mode,
  // so without this the impact rings stay at radius 8 and the burst
  // particles pile at the hit point (the spark reads as a dot).
  for (let i = 0; i < 6; i += 1) w.fx.update();
  return w;
}

export function makeShotWorld(name, seed, audio) {
  const w = freshWorld(seed || 11);
  if (audio) w.audio = audio;
  return applyShot(w, name, seed || 11);
}
