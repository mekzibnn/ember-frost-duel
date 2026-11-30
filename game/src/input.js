// Input: keyboard for both players, buffered action presses, mouse
// clicks for menu buttons, pause and mute. The world polls this each
// frame; presses are buffered for CFG.BUFFER_FRAMES so tight inputs
// still land.

import { CFG } from './config.js';

const P1_KEYS = {
  left: 'KeyA', right: 'KeyD', jump: 'KeyW', crouch: 'KeyS',
  jab: 'KeyF', heavy: 'KeyG', surge: 'KeyH', dash: 'ShiftLeft',
};
const P2_KEYS = {
  left: 'ArrowLeft', right: 'ArrowRight', jump: 'ArrowUp', crouch: 'ArrowDown',
  jab: 'Comma', heavy: 'Period', surge: 'Slash', dash: 'ShiftRight',
};

export class Input {
  constructor() {
    this.keys = new Set();
    this.buf1 = [];
    this.buf2 = [];
    this.frame = 0;
    this.click = null; // {x, y} of the latest unconsumed click
    this.mouse = { x: 0, y: 0 };
    this.pausePressed = false;
    this.mutePressed = false;
    this.enterPressed = false;
    this.anyPressed = false;
  }

  attach(canvas) {
    window.addEventListener('keydown', (e) => {
      if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Space'].includes(e.code)) {
        e.preventDefault();
      }
      if (!e.repeat) {
        this.keys.add(e.code);
        this.anyPressed = true;
        this.pushBuffer(this.buf1, P1_KEYS, e.code);
        this.pushBuffer(this.buf2, P2_KEYS, e.code);
        if (e.code === 'KeyP' || e.code === 'Escape') this.pausePressed = true;
        if (e.code === 'KeyM') this.mutePressed = true;
        if (e.code === 'Enter') this.enterPressed = true;
      }
    });
    window.addEventListener('keyup', (e) => {
      this.keys.delete(e.code);
    });
    canvas.addEventListener('mousemove', (e) => {
      const r = canvas.getBoundingClientRect();
      this.mouse.x = ((e.clientX - r.left) / r.width) * CFG.W;
      this.mouse.y = ((e.clientY - r.top) / r.height) * CFG.H;
    });
    canvas.addEventListener('click', (e) => {
      const r = canvas.getBoundingClientRect();
      this.click = {
        x: ((e.clientX - r.left) / r.width) * CFG.W,
        y: ((e.clientY - r.top) / r.height) * CFG.H,
      };
      this.anyPressed = true;
    });
    window.addEventListener('blur', () => this.keys.clear());
  }

  pushBuffer(buf, map, code) {
    for (const [action, key] of Object.entries(map)) {
      if (key === code) {
        // Double-tap left/right queues a dash.
        if ((action === 'left' || action === 'right') && buf.length > 0) {
          const last = buf[buf.length - 1];
          if (last.action === action && this.frame - last.frame <= 14) {
            buf.push({ action: 'dash', frame: this.frame });
          }
        }
        buf.push({ action, frame: this.frame });
      }
    }
  }

  // Held state for one player (0 = P1, 1 = P2).
  held(player, action) {
    const map = player === 0 ? P1_KEYS : P2_KEYS;
    return this.keys.has(map[action]);
  }

  // Consume buffered presses for one player this frame.
  poll(player) {
    const buf = player === 0 ? this.buf1 : this.buf2;
    const out = {
      left: this.held(player, 'left'),
      right: this.held(player, 'right'),
      jump: false,
      crouch: this.held(player, 'crouch'),
      jab: false,
      heavy: false,
      surge: false,
      dash: false,
    };
    const keep = [];
    for (const b of buf) {
      if (this.frame - b.frame > CFG.BUFFER_FRAMES) continue;
      if (b.action === 'jump') out.jump = true;
      else if (b.action === 'jab') out.jab = true;
      else if (b.action === 'heavy') out.heavy = true;
      else if (b.action === 'surge') out.surge = true;
      else if (b.action === 'dash') out.dash = true;
      else keep.push(b);
    }
    if (player === 0) this.buf1 = keep;
    else this.buf2 = keep;
    return out;
  }

  consumeClick() {
    const c = this.click;
    this.click = null;
    return c;
  }

  inRect(x, y, r) {
    return x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h;
  }
}
