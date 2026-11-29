// Input: keyboard for both players, input buffering, double-tap dash and
// mouse clicks. Everything is read through event.code (layout-proof), and
// nothing here knows about fighters — it only reports what was pressed, and
// main.js turns that into per-fighter objects.

import { DOUBLE_TAP_FRAMES, INPUT_BUFFER_FRAMES } from './config.js';

// event.code per player. P1 is Ember (left hand), P2 is Frost (right hand).
const P1_KEYS = {
  left: 'KeyA',
  right: 'KeyD',
  jump: 'KeyW',
  crouch: 'KeyS',
  jab: 'KeyF',
  heavy: 'KeyG',
  surge: 'KeyH',
  dash: 'ShiftLeft',
};

const P2_KEYS = {
  left: 'ArrowLeft',
  right: 'ArrowRight',
  jump: 'ArrowUp',
  crouch: 'ArrowDown',
  jab: 'Comma',
  heavy: 'Period',
  surge: 'Slash',
  dash: 'ShiftRight',
};

// Keys the page must never scroll or trigger browser UI for.
const CAPTURED = new Set([
  'ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Space',
  'Comma', 'Period', 'Slash', 'KeyA', 'KeyD', 'KeyW', 'KeyS',
]);

export class Input {
  constructor(canvas) {
    this.canvas = canvas;
    this.keys = new Set();
    this.pressed = []; // { code, frame } — consumed once, expires fast
    this.clicks = []; // { x, y } in logical 1280x720 coordinates
    this.frame = 0;
    this.lastTap = new Map(); // code -> frame of last keydown
    this.dashTap = { p1: 0, p2: 0 }; // -1 | 0 | 1, set on double-tap
    this.onFirstInteract = null; // called once, to unlock audio

    window.addEventListener('keydown', (e) => this.onKeyDown(e));
    window.addEventListener('keyup', (e) => this.keys.delete(e.code));
    window.addEventListener('blur', () => this.keys.clear());
    canvas.addEventListener('mousedown', (e) => this.onMouse(e));
    canvas.addEventListener('touchstart', (e) => this.onTouch(e), { passive: false });
  }

  onKeyDown(e) {
    if (CAPTURED.has(e.code)) e.preventDefault();
    if (e.repeat) return;
    this.keys.add(e.code);
    this.pressed.push({ code: e.code, frame: this.frame });
    if (this.onFirstInteract) {
      const f = this.onFirstInteract;
      this.onFirstInteract = null;
      f();
    }
    // Double-tap a direction = dash that way.
    const now = this.frame;
    const last = this.lastTap.get(e.code);
    if (last !== undefined && now - last <= DOUBLE_TAP_FRAMES) {
      if (e.code === P1_KEYS.left) this.dashTap.p1 = -1;
      else if (e.code === P1_KEYS.right) this.dashTap.p1 = 1;
      else if (e.code === P2_KEYS.left) this.dashTap.p2 = -1;
      else if (e.code === P2_KEYS.right) this.dashTap.p2 = 1;
      this.lastTap.delete(e.code);
    } else {
      this.lastTap.set(e.code, now);
    }
  }

  onMouse(e) {
    const p = this.toLogical(e.clientX, e.clientY);
    this.clicks.push(p);
    if (this.onFirstInteract) {
      const f = this.onFirstInteract;
      this.onFirstInteract = null;
      f();
    }
  }

  onTouch(e) {
    e.preventDefault();
    const t = e.changedTouches[0];
    const p = this.toLogical(t.clientX, t.clientY);
    this.clicks.push(p);
    if (this.onFirstInteract) {
      const f = this.onFirstInteract;
      this.onFirstInteract = null;
      f();
    }
  }

  toLogical(clientX, clientY) {
    const r = this.canvas.getBoundingClientRect();
    return {
      x: ((clientX - r.left) / r.width) * 1280,
      y: ((clientY - r.top) / r.height) * 720,
    };
  }

  beginFrame(frame) {
    this.frame = frame;
    // Expire stale buffered presses.
    this.pressed = this.pressed.filter((p) => frame - p.frame <= INPUT_BUFFER_FRAMES);
  }

  // Was `code` pressed within the buffer window? Consumes it.
  consumePressed(code) {
    const i = this.pressed.findIndex((p) => p.code === code);
    if (i === -1) return false;
    this.pressed.splice(i, 1);
    return true;
  }

  held(code) {
    return this.keys.has(code);
  }

  // One fighter's input for this frame. `player` is 0 (P1) or 1 (P2).
  // move is screen-space: -1 left, 0 still, 1 right. attack is the buffered
  // strike ('jab' | 'heavy' | 'surge') or null. dash is -1 | 0 | 1.
  fighterInput(player) {
    const k = player === 0 ? P1_KEYS : P2_KEYS;
    let move = 0;
    if (this.held(k.left)) move -= 1;
    if (this.held(k.right)) move += 1;
    let attack = null;
    if (this.consumePressed(k.jab)) attack = 'jab';
    else if (this.consumePressed(k.heavy)) attack = 'heavy';
    else if (this.consumePressed(k.surge)) attack = 'surge';
    let dash = 0;
    const tap = player === 0 ? this.dashTap.p1 : this.dashTap.p2;
    if (tap !== 0) {
      dash = tap;
      if (player === 0) this.dashTap.p1 = 0;
      else this.dashTap.p2 = 0;
    } else if (this.consumePressed(k.dash)) {
      dash = move !== 0 ? move : 0;
      // Shift with no direction dashes toward the opponent; main.js fills
      // that in from facing, so report it as a forward dash request.
      if (dash === 0) dash = 999;
    }
    return {
      move,
      jump: this.consumePressed(k.jump),
      crouch: this.held(k.crouch),
      attack,
      dash,
    };
  }

  // Drain all clicks queued since the last call.
  takeClicks() {
    const out = this.clicks;
    this.clicks = [];
    return out;
  }

  // Drop every buffered press and click: call on a screen change so a
  // button mashed on the title screen cannot fire a jab on frame one of
  // the fight.
  clear() {
    this.pressed = [];
    this.clicks = [];
    this.dashTap = { p1: 0, p2: 0 };
  }

  // Global keys main.js polls every frame.
  get pausePressed() {
    return this.consumePressed('KeyP') || this.consumePressed('Escape');
  }

  get confirmPressed() {
    return this.consumePressed('Enter') || this.consumePressed('Space');
  }

  get mutePressed() {
    return this.consumePressed('KeyM');
  }
}
