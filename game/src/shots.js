// Deterministic staged screenshots: from a fresh seeded world, a small
// scripted autopilot plays a fixed number of steps, the effects from the
// events it produces are dressed up, and the frame is frozen exactly
// where the brief wants it — a heavy connecting, a Surge detonating on a
// guard, a KO, or the title screen. `stepWorld` is worldStep, handed in
// so this file stays free of the match rules themselves.

import { FIELD } from './config.js';
import { worldForceMatchEnd } from './world.js';

function neutral() {
  return { move: 0, jump: false, crouch: false, jab: false, heavy: false, low: false, surge: false, dash: false };
}

/** Translate world events into visible effects at the moment they happen. */
function feedEvents(fx, world, events) {
  for (const ev of events) {
    const attacker = world.fighters.find((f) => f.def.id === ev.attacker);
    if (ev.kind === 'hit') {
      fx.spawnHit(ev.x, ev.y, ev.heavy ? 1.3 : 1.1, attacker ? attacker.def.glow : '#ffb03a', ev.counter, ev.heavy);
      fx.addFloat(ev.x, ev.y - 78, `-${ev.damage}`, '#ffd28a', ev.counter ? 56 : 46);
      if (ev.counter) fx.addFloat(ev.x, ev.y - 200, 'COUNTER!', '#ffe94a', 42);
      if (ev.heavy && attacker) {
        fx.spawnTrail(
          attacker.x + attacker.facing * 30, attacker.y - attacker.def.height * 0.5,
          attacker.x + attacker.facing * (attacker.def.halfWidth + 110), attacker.y - attacker.def.height * 0.42,
          attacker.def.glow, 18,
        );
      }
    } else if (ev.kind === 'block') {
      fx.spawnBlock(ev.x, ev.y);
      if (ev.chip) fx.addFloat(ev.x, ev.y - 70, `-${ev.chip}`, '#9fdcff', 30);
    } else if (ev.kind === 'dash' || ev.kind === 'land') {
      // The KO shot stages its own burst after repositioning the pair,
      // so a 'ko' event here adds nothing.
      fx.spawnDust(ev.x, FIELD.groundY, ev.kind === 'dash' ? 8 : 6);
    }
  }
}

export function stageShot(name, world, fx, stepWorld) {
  const [ember, frost] = world.fighters;
  const events = [];

  // Drive the world with a per-frame input function until `stopWhen` says
  // the frozen moment has arrived (or the frame budget runs out).
  function drive(maxFrames, inputFn, stopWhen) {
    for (let frame = 0; frame < maxFrames; frame += 1) {
      events.length = 0;
      stepWorld(world, inputFn(frame), events);
      feedEvents(fx, world, events);
      if (stopWhen && stopWhen(frame, events)) return frame;
    }
    return -1;
  }

  if (name === 'title') {
    return { screen: 'title', time: 2.2 };
  }

  if (name === 'fight') {
    // Close range, round 1, three seconds in: Ember jumps in and drops
    // a Falling Cleave (air heavy) on Frost, who already ate two jabs
    // (combo 2, 62 HP left) and is winding up a heavy of his own.
    // Ember's blow lands first, mid-startup, so the frozen frame is an
    // airborne COUNTER! heavy — feet off the floor, both silhouettes
    // fully clear of the spark at the contact point.
    world.phase = 'fight';
    world.phaseT = 0;
    world.timerFrames = 57 * 60;
    world.round = 1;
    ember.x = 510;
    frost.x = 760;
    ember.hp = 100;
    frost.hp = 62;
    ember.combo = 2;
    ember.comboTimer = 50;
    ember.meter = 34;
    frost.meter = 41;
    drive(90, (frame) => {
      const p1 = neutral();
      if (frame === 0) { p1.jump = true; p1.move = 1; }
      else if (frame < 4) { p1.move = 1; }
      else if (frame === 4) { p1.heavy = true; }
      const p2 = neutral();
      if (frame === 0) p2.heavy = true;
      return [p1, p2];
    }, (_frame, evs) => evs.some((e) => e.kind === 'hit' && e.move === 'airHeavy'));
    return { screen: 'fight', time: 3.0 };
  }

  if (name === 'surge') {
    // Ember casts at full meter; the fireball crosses the arena and is
    // frozen a blink before it detonates on Frost's raised guard, so the
    // ball itself is still in the frame when the burst goes off.
    world.phase = 'fight';
    world.phaseT = 0;
    world.timerFrames = 55 * 60;
    world.round = 1;
    ember.x = 520;
    frost.x = 860;
    // Ember is deep in Rage (20 HP): aura, RAGE tag and edge pulse all
    // show while he throws the Surge, so the shot proves the system.
    ember.hp = 20;
    frost.hp = 88;
    ember.meter = 100;
    frost.meter = 22;
    drive(160, (frame) => {
      const p1 = neutral();
      if (frame === 0) p1.surge = true;
      const p2 = neutral();
      p2.move = 1; // Frost holds away: a standing block.
      return [p1, p2];
    }, () => {
      const pr = world.projectiles[0];
      return !!pr && pr.x + pr.w / 2 >= frost.x - frost.def.halfWidth - 70;
    });
    // No impact burst: the ball is still mid-flight, so it stays the
    // single biggest light in the frame while Frost raises his guard.
    const pr = world.projectiles[0];
    const ballX = pr ? pr.x : ember.x + 180;
    const ballY = pr ? pr.y : FIELD.groundY - 215;
    fx.addFloat(ballX, ballY - 150, 'SURGE!', '#ffd28a', 52);
    return { screen: 'fight', time: 3.0 };
  }

  if (name === 'ko') {
    // Round 2, Frost on 10 HP: one more Ember heavy ends the match.
    // After the fall the pair is pulled apart for the match-end screen,
    // so the winner stands clear of the button and the burst.
    world.phase = 'fight';
    world.phaseT = 0;
    world.timerFrames = 40 * 60;
    world.round = 2;
    ember.wins = 1;
    frost.wins = 0;
    ember.x = 560;
    frost.x = 700;
    ember.hp = 100;
    frost.hp = 10;
    ember.meter = 58;
    frost.meter = 30;
    drive(90, (frame) => {
      const p1 = neutral();
      if (frame === 0) p1.heavy = true;
      return [p1, neutral()];
    }, (_frame, evs) => evs.some((e) => e.kind === 'ko'));
    worldForceMatchEnd(world, 'ember');
    ember.x = 430;
    // A fallen body stretches about 500 px to the right of its origin,
    // so Frost parks at 720: head well inside the right edge.
    frost.x = 720;
    fx.spawnHit(frost.x + 250, FIELD.groundY - 100, 1.4, '#ff5a2a', false, true);
    fx.spawnDust(frost.x + 150, FIELD.groundY, 14);
    return { screen: 'matchEnd', time: 4.0 };
  }

  return { screen: 'title', time: 0 };
}
