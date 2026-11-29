// Boot and the fixed-step loop. Owns the screen state machine (title,
// versus intro, fight, round end, match end, pause), wires input + audio +
// world + render together, and runs screenshot mode (?shot=kind&seed=N):
// stage the world, render it twice, set window.__shotReady.

import { Fighter } from './fighter.js';
import { Input } from './input.js';
import { SoundEngine } from './audio.js';
import { World } from './world.js';
import { draw } from './render.js';
import { stageShot } from './shots.js';
import { FIGHTERS, VIEW_H, VIEW_W } from './config.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');

const params = new URLSearchParams(window.location.search);
const shotKind = params.get('shot');
const shotSeed = Number(params.get('seed') || '7');

const sound = new SoundEngine();
const input = new Input(canvas);
input.onFirstInteract = () => {
  sound.ensure();
};

const state = {
  screen: 'title',
  world: new World('cpu', 7),
  mode: 'cpu',
  titleClock: 0,
  titleFighters: [
    new Fighter(FIGHTERS.ember, 170, 1),
    new Fighter(FIGHTERS.frost, 1110, -1),
  ],
  muted: false,
  rects: {},
  pausedFrom: null,
};

state.world.onSound = (name) => sound.play(name);
state.titleFighters[0].state = 'idle';
state.titleFighters[1].state = 'idle';

function setStatus(text) {
  if (statusEl) statusEl.textContent = text;
}

function fitCanvas() {
  const scale = Math.min(window.innerWidth / VIEW_W, window.innerHeight / VIEW_H);
  canvas.style.width = `${Math.floor(VIEW_W * scale)}px`;
  canvas.style.height = `${Math.floor(VIEW_H * scale)}px`;
}
window.addEventListener('resize', fitCanvas);
fitCanvas();

function pointInRect(p, r) {
  return r && p.x >= r.x && p.x <= r.x + r.w && p.y >= r.y && p.y <= r.y + r.h;
}

function startMatch() {
  sound.ensure();
  sound.play('click');
  input.clear();
  state.world = new World(state.mode, (Math.random() * 0x7fffffff) | 0);
  state.world.onSound = (name) => sound.play(name);
  state.world.resetMatch();
  state.screen = 'versus';
  sound.startMusic();
  setStatus('Round 1 — Ember versus Frost. Fight!');
}

function backToTitle() {
  state.world = new World(state.mode, 7);
  state.world.onSound = (name) => sound.play(name);
  state.screen = 'title';
  sound.stopMusic();
  setStatus('Ember vs Frost — Twin Duel. Title screen.');
}

// ---- screenshot mode: stage, render twice, flag ready ----
if (shotKind) {
  const world = stageShot(shotKind, shotSeed);
  state.world = world;
  state.world.onSound = null;
  if (shotKind === 'title') {
    state.screen = 'title';
    setStatus('Ember vs Frost — Twin Duel. Title screen.');
  } else if (world.phase === 'matchEnd') {
    state.screen = 'matchEnd';
    setStatus('Ember wins the match.');
  } else if (world.phase === 'roundEnd') {
    state.screen = 'roundEnd';
    setStatus('Round over.');
  } else {
    state.screen = 'fight';
    setStatus('Fight in progress.');
  }
  draw(ctx, state);
  draw(ctx, state);
  window.__shotReady = true;
} else {
  // ---- normal play: fixed-step loop at 60 Hz ----
  let last = performance.now();
  let acc = 0;
  const STEP = 1000 / 60;
  let frame = 0;

  function step() {
    frame++;
    input.beginFrame(frame);
    const world = state.world;

    if (input.mutePressed) {
      state.muted = !state.muted;
      sound.setMuted(state.muted);
    }

    if (state.screen === 'title') {
      state.titleClock++;
      for (const click of input.takeClicks()) {
        if (pointInRect(click, state.rects.modeCpu)) {
          state.mode = 'cpu';
          sound.ensure();
          sound.play('click');
        } else if (pointInRect(click, state.rects.mode2p)) {
          state.mode = '2p';
          sound.ensure();
          sound.play('click');
        } else if (pointInRect(click, state.rects.start)) {
          startMatch();
        }
      }
      if (input.confirmPressed) startMatch();
    } else if (state.screen === 'pause') {
      if (input.pausePressed || input.confirmPressed) {
        state.screen = state.pausedFrom || 'fight';
        setStatus('Fight resumed.');
      }
      input.takeClicks();
    } else if (state.screen === 'matchEnd') {
      for (const click of input.takeClicks()) {
        if (pointInRect(click, state.rects.again)) startMatch();
      }
      if (input.confirmPressed) startMatch();
    } else {
      // versus / fight / roundEnd: the world drives the screen.
      if (input.pausePressed && world.phase === 'fight') {
        state.pausedFrom = 'fight';
        state.screen = 'pause';
        setStatus('Paused. Press P to resume.');
        input.takeClicks();
      } else {
        let p1in = input.fighterInput(0);
        let p2in = input.fighterInput(1);
        // Shift with no direction = dash toward the opponent.
        if (p1in.dash === 999) p1in = { ...p1in, dash: world.p1.facing };
        if (p2in.dash === 999) p2in = { ...p2in, dash: world.p2.facing };
        world.update(p1in, p2in);
        // The music tightens in the last ten seconds of a round.
        if (world.phase === 'fight') {
          sound.setTempo(world.timerFrames <= 600 ? 0.3 : 0.42);
        }
        if (world.phase === 'intro') state.screen = 'versus';
        else if (world.phase === 'fight') state.screen = 'fight';
        else if (world.phase === 'roundEnd') state.screen = 'roundEnd';
        else if (world.phase === 'matchEnd') {
          state.screen = 'matchEnd';
          setStatus(`${world.fighters[world.matchWinner].name} wins the match!`);
        }
        input.takeClicks();
      }
    }

    draw(ctx, state);
  }

  function loop(now) {
    acc += now - last;
    last = now;
    let n = 0;
    while (acc >= STEP && n < 4) {
      step();
      acc -= STEP;
      n++;
    }
    if (n === 4) acc = 0; // drop backlog after a long stall
    requestAnimationFrame(loop);
  }
  setStatus('Ember vs Frost — Twin Duel. Title screen.');
  requestAnimationFrame(loop);
}
