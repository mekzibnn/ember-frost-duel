// Boot and the game loop. Two ways to run: a live match (title screen,
// fixed 1/60-second steps, keyboard + mouse, CPU or a second player), or
// a staged screenshot (`?shot=fight|title|surge|ko&seed=N`) that stages a
// frozen moment, paints it twice and raises `window.__shotReady`.

import { FIELD, SHOT_SEED, STEP } from './config.js';
import { createWorld, resetWorld, startRound, worldStep, worldCpuInput } from './world.js';
import { createRenderer } from './render.js';
import { createInput } from './input.js';
import { createEffects } from './effects.js';
import { createAudio } from './audio.js';
import { stageShot } from './shots.js';

const canvas = document.getElementById('game');
const statusEl = document.getElementById('status');
const params = new URLSearchParams(window.location.search);
const shotName = params.get('shot');
const seed = Number(params.get('seed') || SHOT_SEED);

const renderer = createRenderer(canvas);
const audio = createAudio();
const fx = createEffects();
const world = createWorld(seed);
startRound(world);

let screen = 'title';
let mode = 'cpu';
let time = 0;

function setStatus(text) {
  if (statusEl) statusEl.textContent = text;
}

function startMatch() {
  audio.ensure();
  audio.setMusic(true);
  resetWorld(world);
  screen = 'fight';
  setStatus(mode === 'cpu' ? 'Ember vs Frost — VS CPU' : 'Ember vs Frost — 2P Local');
}

function handleUi(input) {
  if (input.takeUi('mute')) {
    const muted = audio.toggleMute();
    setStatus(muted ? 'Muted — press M to unmute' : 'Sound on');
  }
  if (input.takeUi('modeCpu') && screen === 'title') mode = 'cpu';
  if (input.takeUi('mode2p') && screen === 'title') mode = '2p';
  if (input.takeUi('confirm')) {
    if (screen === 'title' || screen === 'matchEnd') startMatch();
    else if (screen === 'pause') screen = 'fight';
  }
  if (input.takeUi('pause')) {
    if (screen === 'fight') screen = 'pause';
    else if (screen === 'pause') screen = 'fight';
  }
}

function handleClicks(input) {
  for (const click of input.takeClicks()) {
    audio.ensure();
    audio.click();
    for (const btn of renderer.buttons()) {
      if (click.x >= btn.x && click.x <= btn.x + btn.w && click.y >= btn.y && click.y <= btn.y + btn.h) {
        if (btn.id === 'cpu') mode = 'cpu';
        else if (btn.id === '2p') mode = '2p';
        else if (btn.id === 'start' || btn.id === 'again') startMatch();
      }
    }
  }
}

function feedEvents(events) {
  for (const ev of events) {
    const attacker = world.fighters.find((f) => f.def.id === ev.attacker);
    const defender = world.fighters.find((f) => f.def.id === ev.defender);
    if (ev.kind === 'hit') {
      fx.spawnHit(ev.x, ev.y, ev.heavy ? 1.9 : 1.2, attacker ? attacker.def.glow : '#ffb03a', ev.counter, ev.heavy);
      fx.addFloat(ev.x, ev.y - 78, `-${ev.damage}`, '#ffd28a', ev.counter ? 56 : 46);
      if (ev.counter) {
        fx.addFloat(ev.x, ev.y - 140, 'COUNTER!', '#ffe94a', 42);
        audio.counter();
      } else if (ev.heavy) {
        audio.heavy();
      } else {
        audio.jab();
      }
      if (ev.heavy && attacker) {
        fx.spawnTrail(
          attacker.x + attacker.facing * 30, attacker.y - attacker.def.height * 0.5,
          attacker.x + attacker.facing * (attacker.def.halfWidth + 110), attacker.y - attacker.def.height * 0.42,
          attacker.def.glow, 13,
        );
      }
    } else if (ev.kind === 'block') {
      fx.spawnBlock(ev.x, ev.y);
      if (ev.chip) fx.addFloat(ev.x, ev.y - 70, `-${ev.chip}`, '#9fdcff', 30);
      audio.block();
    } else if (ev.kind === 'surge') {
      if (ev.owner === 'ember') audio.surgeFire();
      else audio.surgeIce();
    } else if (ev.kind === 'ko') {
      audio.ko();
      fx.spawnHit(ev.x, ev.y, 2.1, '#ff5a2a', false, true);
    } else if (ev.kind === 'fight') {
      audio.roundStart();
    } else if (ev.kind === 'dash') {
      fx.spawnDust(ev.x, FIELD.groundY, 8);
      audio.dash();
    } else if (ev.kind === 'land') {
      fx.spawnDust(ev.x, FIELD.groundY, 6);
      audio.land(ev.hard);
    } else if (ev.kind === 'jump') {
      audio.jump();
    } else if (ev.kind === 'rage') {
      fx.addFloat(ev.x, ev.y - 40, 'RAGE!', '#ff5a2a', 44);
    }
  }
}

if (shotName) {
  // Staged screenshot: freeze the staged moment, paint it twice so the
  // trailing bars and particles settle, then signal the capturer on the
  // next painted frame — a flag set mid-frame can be screenshotted
  // before the canvas is presented.
  const staged = stageShot(shotName, world, fx, worldStep);
  screen = staged.screen;
  time = staged.time;
  renderer.draw({ world, fx, screen, time, mode: 'cpu' });
  renderer.draw({ world, fx, screen, time, mode: 'cpu' });
  setStatus(`Ember vs Frost — shot ${shotName} staged`);
  requestAnimationFrame(() => {
    window.__shotReady = true;
  });
} else {
  const input = createInput(canvas);
  setStatus('Ember vs Frost — Twin Duel. Press Enter or click START FIGHT.');
  window.addEventListener('keydown', () => audio.ensure());
  window.addEventListener('pointerdown', () => audio.ensure());

  let last = performance.now();
  let acc = 0;
  function frame(now) {
    requestAnimationFrame(frame);
    const dt = Math.min(0.25, (now - last) / 1000);
    last = now;
    acc += dt;
    let steps = 0;
    while (acc >= STEP && steps < 5) {
      acc -= STEP;
      steps += 1;
      time += STEP;
      input.tick();
      handleUi(input);
      handleClicks(input);
      if (screen === 'fight') {
        const inputs = input.snapshot();
        if (mode === 'cpu' && world.phase === 'fight') {
          inputs[1] = worldCpuInput(world, world.fighters[1], world.fighters[0]);
        }
        const events = [];
        worldStep(world, inputs, events);
        feedEvents(events);
        fx.update(STEP);
        if (world.phase === 'matchEnd') screen = 'matchEnd';
      } else {
        fx.update(STEP);
      }
    }
    audio.update();
    renderer.draw({ world, fx, screen, time, mode });
  }
  requestAnimationFrame(frame);
}
