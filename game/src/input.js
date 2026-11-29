// Keyboard and pointer input for two players on one keyboard, plus the
// menu keys. Held keys steer; presses are edge-triggered and buffered for
// a few frames, so a jab tapped a blink before the last swing ends still
// comes out. Dash is a double-tap of a direction, or Shift.

import { INPUT_BUFFER_FRAMES } from './config.js';

const P1_KEYS = {
  left: ['KeyA'], right: ['KeyD'], jump: ['KeyW'], crouch: ['KeyS'],
  jab: ['KeyF'], heavy: ['KeyG'], surge: ['KeyH'], dash: ['ShiftLeft', 'ShiftRight'],
};
const P2_KEYS = {
  left: ['ArrowLeft'], right: ['ArrowRight'], jump: ['ArrowUp'], crouch: ['ArrowDown'],
  jab: ['Comma'], heavy: ['Period'], surge: ['Slash'], dash: [],
};
const UI_KEYS = {
  confirm: ['Enter', 'Space'],
  pause: ['KeyP', 'Escape'],
  mute: ['KeyM'],
  modeCpu: ['Digit1'],
  mode2p: ['Digit2'],
};
const GAME_CODES = new Set([
  ...Object.values(P1_KEYS).flat(), ...Object.values(P2_KEYS).flat(),
  ...Object.values(UI_KEYS).flat(),
]);

export function createInput(canvas) {
  const held = new Set();
  const queue = [];
  const clicks = [];
  let frame = 0;
  const lastTap = { p1: { dir: 0, frame: -99 }, p2: { dir: 0, frame: -99 } };

  // One lookup table, built once, instead of scanning the maps per key.
  const codeMap = new Map();
  for (const [action, codes] of Object.entries(P1_KEYS)) {
    for (const code of codes) codeMap.set(code, { player: 0, action });
  }
  for (const [action, codes] of Object.entries(P2_KEYS)) {
    for (const code of codes) codeMap.set(code, { player: 1, action });
  }
  for (const [action, codes] of Object.entries(UI_KEYS)) {
    for (const code of codes) codeMap.set(code, { player: -1, action });
  }

  function codeOwner(code) {
    return codeMap.get(code) || null;
  }

  window.addEventListener('keydown', (event) => {
    if (!GAME_CODES.has(event.code)) return;
    event.preventDefault();
    if (event.repeat) return;
    held.add(event.code);
    const hit = codeOwner(event.code);
    if (hit) queue.push({ ...hit, frame });
    // Double-tap dash: same direction twice within 16 frames.
    if (hit && (hit.action === 'left' || hit.action === 'right')) {
      const slot = hit.player === 0 ? lastTap.p1 : lastTap.p2;
      const dir = hit.action === 'left' ? -1 : 1;
      if (slot.dir === dir && frame - slot.frame <= 16) {
        queue.push({ player: hit.player, action: 'dash', frame });
        slot.frame = -99;
      } else {
        slot.dir = dir;
        slot.frame = frame;
      }
    }
  });
  window.addEventListener('keyup', (event) => {
    held.delete(event.code);
  });
  window.addEventListener('blur', () => {
    held.clear();
  });
  canvas.addEventListener('pointerdown', (event) => {
    const rect = canvas.getBoundingClientRect();
    clicks.push({
      x: ((event.clientX - rect.left) / rect.width) * 1280,
      y: ((event.clientY - rect.top) / rect.height) * 720,
    });
  });

  function heldAny(codes) {
    return codes.some((c) => held.has(c));
  }

  function takePress(player, action) {
    for (let i = queue.length - 1; i >= 0; i -= 1) {
      const q = queue[i];
      if (q.player === player && q.action === action && frame - q.frame <= INPUT_BUFFER_FRAMES) {
        queue.splice(i, 1);
        return true;
      }
    }
    return false;
  }

  function takeUi(action) {
    for (let i = queue.length - 1; i >= 0; i -= 1) {
      const q = queue[i];
      if (q.player === -1 && q.action === action) {
        queue.splice(i, 1);
        return true;
      }
    }
    return false;
  }

  function playerInput(player) {
    const keys = player === 0 ? P1_KEYS : P2_KEYS;
    const move = (heldAny(keys.right) ? 1 : 0) - (heldAny(keys.left) ? 1 : 0);
    const crouch = heldAny(keys.crouch);
    const jab = takePress(player, 'jab');
    const out = {
      move,
      jump: takePress(player, 'jump'),
      crouch,
      jab,
      heavy: takePress(player, 'heavy'),
      low: false,
      surge: takePress(player, 'surge'),
      dash: takePress(player, 'dash'),
    };
    // Crouch + jab is the low kick; a standing jab stays a jab.
    if (jab && crouch) {
      out.jab = false;
      out.low = true;
    }
    return out;
  }

  return {
    /** Advance the frame clock; call once per fixed step. */
    tick() {
      frame += 1;
      while (queue.length > 0 && frame - queue[0].frame > INPUT_BUFFER_FRAMES + 4) queue.shift();
    },
    snapshot() {
      return [playerInput(0), playerInput(1)];
    },
    takeUi,
    /** Pointer clicks since the last call, in logical 1280x720 coordinates. */
    takeClicks() {
      return clicks.splice(0, clicks.length);
    },
  };
}
