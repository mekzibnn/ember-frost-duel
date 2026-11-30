// Main: boot, game loop, menu input, shot mode.
// The game runs at a fixed 60 fps step. In shot mode (?shot=...)
// the world is staged once, rendered frozen, and window.__shotReady
// is set so a headless browser knows when to capture.

import { CFG, ROSTER } from './config.js';
import { RNG } from './random.js';
import { Effects } from './effects.js';
import { World } from './world.js';
import { Input } from './input.js';
import { AudioEngine } from './audio.js';
import { drawWorld, TITLE_BTNS, END_BTNS, SELECT_CARDS } from './render.js';
import { makeShotWorld } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');

const params = new URLSearchParams(window.location.search);
const shotName = params.get('shot');
const shotSeed = Number(params.get('seed') || 11);

const input = new Input();
input.attach(canvas);
const audio = new AudioEngine();

let world;
let shotMode = false;
let prevSelKeys = new Set(); // edge detection for the select screen

if (shotName) {
  shotMode = true;
  world = makeShotWorld(shotName, shotSeed, audio);
} else {
  world = new World(11, new Effects(new RNG(11)), audio);
  // Title screen: fighters pose at the sides, behind the panel.
  world.fighters[0].x = 170;
  world.fighters[1].x = 1110;
}

let lastT = 0;
let acc = 0;

function step() {
  input.frame += 1;
  // pause / mute toggles
  if (input.pausePressed) {
    input.pausePressed = false;
    if (world.phase === 'fight' || world.phase === 'roundEnd') {
      world.paused = !world.paused;
    }
  }
  if (input.mutePressed) {
    input.mutePressed = false;
    audio.setMuted(!audio.muted);
  }
  // A click during the fight is not a menu click; drop it so it
  // cannot fire a button on the next title/end screen.
  // The select screen consumes its own clicks, so it is excepted.
  if (world.phase !== 'title' && world.phase !== 'matchEnd' && world.phase !== 'select') input.consumeClick();
  if (world.paused) return;

  if (world.phase === 'title') {
    const click = input.consumeClick();
    if (click) {
      audio.ensure();
      audio.click();
      if (input.inRect(click.x, click.y, TITLE_BTNS.vsCpu)) world.mode = 'cpu';
      else if (input.inRect(click.x, click.y, TITLE_BTNS.training)) world.mode = 'training';
      else if (input.inRect(click.x, click.y, TITLE_BTNS.local)) world.mode = '2p';
      else if (input.inRect(click.x, click.y, TITLE_BTNS.start)) {
        world.startSelect();
      }
    }
    if (input.enterPressed) {
      input.enterPressed = false;
      audio.ensure();
      world.startSelect();
    }
    if (input.keys.has('Digit1')) world.mode = 'cpu';
    if (input.keys.has('Digit2')) world.mode = '2p';
    if (input.keys.has('Digit3')) world.mode = 'training';
  } else if (world.phase === 'select') {
    const click = input.consumeClick();
    if (click) {
      audio.ensure();
      audio.click();
      for (let i = 0; i < SELECT_CARDS.length; i += 1) {
        if (input.inRect(click.x, click.y, SELECT_CARDS[i])) {
          world.selCursor = i;
          world.confirmPick(ROSTER[i]);
          break;
        }
      }
    }
    // keyboard: Digit1–4 picks directly, arrows / A-D move the cursor.
    // Edge-triggered (a held key moves the cursor once, not every frame).
    const held = input.keys;
    const edge = (code) => held.has(code) && !prevSelKeys.has(code);
    for (let i = 0; i < ROSTER.length; i += 1) {
      if (edge(`Digit${i + 1}`)) {
        world.selCursor = i;
        world.confirmPick(ROSTER[i]);
      }
    }
    if (edge('ArrowLeft') || edge('KeyA')) {
      world.selCursor = (world.selCursor + ROSTER.length - 1) % ROSTER.length;
    }
    if (edge('ArrowRight') || edge('KeyD')) {
      world.selCursor = (world.selCursor + 1) % ROSTER.length;
    }
    if (input.enterPressed) {
      input.enterPressed = false;
      audio.ensure();
      world.confirmPick(ROSTER[world.selCursor]);
    }
    // back to title (Esc / P)
    if (edge('Escape') || edge('KeyP')) {
      world.phase = 'title';
      world.phaseT = 0;
    }
  } else if (world.phase === 'matchEnd') {
    const click = input.consumeClick();
    if (click && input.inRect(click.x, click.y, END_BTNS.again)) {
      audio.click();
      world.startMatch(world.mode);
    }
    if (input.enterPressed) {
      input.enterPressed = false;
      world.startMatch(world.mode);
    }
  }

  const p1 = input.poll(0);
  const p2 = input.poll(1);
  world.step(p1, p2);
  prevSelKeys = new Set(input.keys);
  audio.update();
}

function frame(now) {
  requestAnimationFrame(frame);
  if (shotMode) {
    // Frozen frame: render the staged world once per rAF so the
    // canvas is definitely painted, then flag readiness.
    drawWorld(ctx, world, world.frame);
    if (!window.__shotReady) window.__shotReady = true;
    return;
  }
  if (!lastT) lastT = now;
  acc += Math.min(100, now - lastT);
  lastT = now;
  while (acc >= 1000 / 60) {
    step();
    acc -= 1000 / 60;
  }
  drawWorld(ctx, world, world.frame);
}

requestAnimationFrame(frame);
