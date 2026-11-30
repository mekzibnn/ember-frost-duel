// Render: detailed fighter art, stage orchestration, projectiles,
// HUD, title and end screens. The fighter art is the v3 leap:
// layered shaded costumes, visible eyes, gripping hands, detailed
// weapons, dynamic poses — no more stick figures.

import { CFG, ROSTER, FIGHTER_DEFS } from './config.js';
import { drawStage } from './stage.js';

const TAU = Math.PI * 2;

export const TITLE_BTNS = {
  vsCpu: { x: 305, y: 268, w: 210, h: 58 },
  training: { x: 535, y: 268, w: 210, h: 58 },
  local: { x: 765, y: 268, w: 210, h: 58 },
  start: { x: 490, y: 622, w: 300, h: 62 },
};
export const END_BTNS = {
  again: { x: 490, y: 560, w: 300, h: 62 },
};
// Character select cards: four across, one per roster fighter.
export const SELECT_CARDS = [
  { x: 64, y: 200, w: 272, h: 380 },
  { x: 368, y: 200, w: 272, h: 380 },
  { x: 672, y: 200, w: 272, h: 380 },
  { x: 976, y: 200, w: 272, h: 380 },
];

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function vgrad(ctx, x, y0, y1, stops) {
  const g = ctx.createLinearGradient(x, y0, x, y1);
  for (const [o, c] of stops) g.addColorStop(o, c);
  return g;
}

function limb(ctx, x1, y1, x2, y2, w, cLight, cDark) {
  // Tapered limb: thick at the joint, narrower toward the far end,
  // with a round joint cap — reads as an arm/leg, not a stick.
  const dx = x2 - x1;
  const dy = y2 - y1;
  const len = Math.hypot(dx, dy) || 1;
  const nx = -dy / len;
  const ny = dx / len;
  const w1 = w / 2;
  const w2 = w * 0.3;
  const g = ctx.createLinearGradient(x1, y1, x2, y2);
  g.addColorStop(0, cLight);
  g.addColorStop(1, cDark);
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.moveTo(x1 + nx * w1, y1 + ny * w1);
  ctx.lineTo(x2 + nx * w2, y2 + ny * w2);
  ctx.lineTo(x2 - nx * w2, y2 - ny * w2);
  ctx.lineTo(x1 - nx * w1, y1 - ny * w1);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.arc(x1, y1, w1, 0, TAU);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(x2, y2, w2, 0, TAU);
  ctx.fill();
}

// Fist with finger ridges: a ball + three knuckle bumps on the grip
// side + a thumb, so the hand reads as gripping, not a dot.
// ang aligns the knuckles with the weapon handle.
function drawFist(ctx, x, y, r, skin, ang) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(ang || 0);
  ctx.fillStyle = skin;
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, TAU);
  ctx.fill();
  // knuckle bumps along the top edge (fingers wrapping the grip)
  for (let i = -1; i <= 1; i += 1) {
    ctx.beginPath();
    ctx.arc(i * r * 0.55, -r * 0.72, r * 0.34, 0, TAU);
    ctx.fill();
  }
  // finger lines across the knuckles
  ctx.strokeStyle = 'rgba(20,4,4,0.55)';
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.moveTo(-r * 0.7, -r * 0.32);
  ctx.lineTo(r * 0.7, -r * 0.32);
  ctx.moveTo(-r * 0.6, -r * 0.02);
  ctx.lineTo(r * 0.6, -r * 0.02);
  ctx.stroke();
  // thumb bump on the side
  ctx.beginPath();
  ctx.arc(r * 0.72, r * 0.38, r * 0.4, 0, TAU);
  ctx.fill();
  ctx.restore();
}

function textOutlined(ctx, txt, x, y, size, fill, outline, align, weight) {
  ctx.font = `${weight || 900} ${size}px system-ui, sans-serif`;
  ctx.textAlign = align || 'center';
  ctx.textBaseline = 'middle';
  ctx.lineWidth = Math.max(3, size / 7);
  ctx.lineJoin = 'round';
  ctx.strokeStyle = outline || '#160a08';
  ctx.strokeText(txt, x, y);
  ctx.fillStyle = fill;
  ctx.fillText(txt, x, y);
}

// --- pose --------------------------------------------------------------
function poseFor(f, t) {
  const p = {
    lean: 0.06, drop: 0, bob: 0,
    legF: { kx: 26, ky: -96, ax: 26, ay: -26 },
    legB: { kx: -30, ky: -96, ax: -30, ay: -26 },
    armF: -0.3, armB: 0.95, weapon: 0.85,
    headTilt: 0, guard: false, swing: 0, tuck: 0,
  };
  const idleBob = Math.sin(t * 0.05 + f.idleSeed * 7) * 2.5;
  if (f.state === 'idle') {
    p.bob = idleBob;
    p.armF = -0.35 + Math.sin(t * 0.05 + f.idleSeed * 7) * 0.05;
  } else if (f.state === 'walk') {
    const s = Math.sin(f.walkPhase);
    p.lean = 0.13;
    p.legF.ax = 20 + s * 26;
    p.legF.kx = 26 + s * 10;
    p.legB.ax = -24 - s * 26;
    p.legB.kx = -30 - s * 10;
    p.bob = Math.abs(Math.cos(f.walkPhase)) * -2;
  } else if (f.state === 'jump') {
    p.tuck = 1;
    p.lean = 0.18;
    p.legF = { kx: 34, ky: -72, ax: 30, ay: -58 };
    p.legB = { kx: -28, ky: -78, ax: -18, ay: -62 };
    p.armF = -1.1;
    p.weapon = -0.9;
  } else if (f.state === 'dash') {
    p.lean = 0.5;
    p.legF = { kx: 44, ky: -92, ax: 52, ay: -26 };
    p.legB = { kx: -46, ky: -92, ax: -50, ay: -26 };
    p.armF = -0.9;
    p.weapon = -0.5;
  } else if (f.state === 'attack' && f.move) {
    const m = f.move;
    const mt = f.moveT;
    const wind = mt < m.startup;
    const act = mt >= m.startup && mt < m.startup + m.active;
    const low = m.kind === 'low';
    const air = m.kind === 'air';
    if (low) {
      p.drop = 52;
      p.lean = 0.34;
      p.legF = { kx: 40, ky: -70, ax: 58, ay: -24 };
      p.legB = { kx: -38, ky: -70, ax: -44, ay: -24 };
      p.armF = 0.35;
      p.weapon = 0.55;
      p.swing = act ? 1 : 0;
    } else if (air) {
      p.tuck = 0.8;
      p.lean = 0.5;
      p.legF = { kx: 34, ky: -72, ax: 30, ay: -58 };
      p.legB = { kx: -28, ky: -78, ax: -18, ay: -62 };
      p.armF = wind ? -1.3 : 0.5;
      p.weapon = wind ? -1.6 : 0.75;
      p.swing = act ? 1 : 0;
    } else {
      if (wind) {
        const k = mt / Math.max(1, m.startup);
        p.lean = 0.06 - 0.24 * k;
        p.armF = -0.35 - 0.85 * k;
        p.weapon = 0.85 - 2.6 * k;
        p.legF.ax = 20 - 8 * k;
        p.legB.ax = -24 - 6 * k;
      } else if (act) {
        p.lean = 0.55;
        p.armF = 0.02;
        p.weapon = 0.08;
        p.legF = { kx: 34, ky: -94, ax: 48, ay: -26 };
        p.legB = { kx: -40, ky: -94, ax: -48, ay: -26 };
        p.swing = 1;
      } else {
        const k = (mt - m.startup - m.active) / Math.max(1, m.recovery);
        p.lean = 0.55 - 0.4 * k;
        p.armF = 0.02 - 0.42 * k;
        p.weapon = 0.08 - 0.78 * k;
      }
    }
  } else if (f.state === 'hit') {
    p.lean = -0.38;
    p.headTilt = -0.2;
    p.armF = -1.4;
    p.armB = 1.4;
    p.weapon = -1.2;
    p.legF.ax = 8;
    p.legB.ax = -38;
  } else if (f.state === 'win') {
    p.lean = -0.12;
    p.armF = -1.9;
    p.weapon = -1.7;
    p.armB = 0.4;
    p.bob = -4;
  }
  if (f.crouch && f.state !== 'attack') {
    p.drop = 56;
    p.lean = 0.32;
    p.legF = { kx: 38, ky: -66, ax: 52, ay: -24 };
    p.legB = { kx: -36, ky: -66, ax: -42, ay: -24 };
    p.armF = -0.15;
    p.weapon = 0.4;
  }
  if (f.blocking && (f.state === 'idle' || f.state === 'walk')) {
    // Planted-hammer guard: both hands grip the handle, hammer head low
    // across the body like a shield (reads as a block at a glance).
    // armF 0.82 / armB 0.25 put both hands ON the shaft (s=72 / s=30).
    p.guard = true;
    p.lean = -0.1;
    p.armF = 0.82;
    p.weapon = 1.25;
    p.armB = 0.25;
  }
  return p;
}

function handPos(shoulder, angle, len) {
  return {
    x: shoulder.x + Math.cos(angle) * len,
    y: shoulder.y + Math.sin(angle) * len,
  };
}

// --- weapons -------------------------------------------------------------
function drawKatana(ctx, hx, hy, ang, len, t) {
  ctx.save();
  ctx.translate(hx, hy);
  ctx.rotate(ang);
  // wrapped handle
  ctx.fillStyle = '#2a1a12';
  rr(ctx, -6, -5, 34, 10, 4);
  ctx.fill();
  ctx.strokeStyle = '#c9a35a';
  ctx.lineWidth = 1.5;
  for (let i = 0; i < 3; i += 1) {
    ctx.beginPath();
    ctx.moveTo(2 + i * 9, -5);
    ctx.lineTo(6 + i * 9, 5);
    ctx.stroke();
  }
  // blade with hamon (wavy bright edge)
  const bladeLen = len;
  const bg = ctx.createLinearGradient(28, 0, 28 + bladeLen, 0);
  bg.addColorStop(0, '#8a93a3');
  bg.addColorStop(0.5, '#d7e2ef');
  bg.addColorStop(1, '#ffffff');
  ctx.fillStyle = bg;
  ctx.beginPath();
  ctx.moveTo(28, -6);
  ctx.lineTo(28 + bladeLen - 14, -4);
  ctx.lineTo(28 + bladeLen, 0);
  ctx.lineTo(28 + bladeLen - 14, 4);
  ctx.lineTo(28, 6);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#fff3c4';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(32, 2.5);
  for (let x = 32; x < 28 + bladeLen - 12; x += 10) {
    ctx.quadraticCurveTo(x + 5, 2.5 + Math.sin(x * 0.4) * 2.2, x + 10, 2.5);
  }
  ctx.stroke();
  ctx.strokeStyle = '#5a5f6b';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(28, -6);
  ctx.lineTo(28 + bladeLen - 14, -4);
  ctx.moveTo(28, 6);
  ctx.lineTo(28 + bladeLen - 14, 4);
  ctx.stroke();
  ctx.restore();
}

function drawHammer(ctx, hx, hy, ang, len, t) {
  ctx.save();
  ctx.translate(hx, hy);
  ctx.rotate(ang);
  // handle
  ctx.fillStyle = '#4a2c14';
  rr(ctx, -8, -6, len - 40, 12, 5);
  ctx.fill();
  ctx.fillStyle = '#6b4a2f';
  ctx.fillRect(len - 52, -6, 12, 12);
  // head
  const hx0 = len - 46;
  const hg = ctx.createLinearGradient(hx0, -34, hx0, 34);
  hg.addColorStop(0, '#d7e2ef');
  hg.addColorStop(0.5, '#8a93a3');
  hg.addColorStop(1, '#3a3f4a');
  ctx.fillStyle = hg;
  rr(ctx, hx0, -32, 62, 64, 10);
  ctx.fill();
  ctx.strokeStyle = '#2a2f38';
  ctx.lineWidth = 2.5;
  ctx.stroke();
  // glowing rune lines on the head
  ctx.strokeStyle = '#8ef2ff';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(hx0 + 14, -20);
  ctx.lineTo(hx0 + 30, 0);
  ctx.lineTo(hx0 + 14, 20);
  ctx.moveTo(hx0 + 34, -20);
  ctx.lineTo(hx0 + 50, 0);
  ctx.lineTo(hx0 + 34, 20);
  ctx.stroke();
  // ice crystals on the head corners
  ctx.fillStyle = '#c8f1ff';
  for (const [cx, cy] of [[hx0 + 4, -34], [hx0 + 58, -34], [hx0 + 4, 34]]) {
    ctx.beginPath();
    ctx.moveTo(cx - 6, cy);
    ctx.lineTo(cx, cy - 12);
    ctx.lineTo(cx + 6, cy);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
}

// Chain-scythe: short wrapped handle, long curved crescent blade,
// three chain links dangling off the pommel.
function drawScythe(ctx, hx, hy, ang, len, t) {
  ctx.save();
  ctx.translate(hx, hy);
  ctx.rotate(ang);
  ctx.fillStyle = '#1a2b22';
  rr(ctx, -6, -5, 34, 10, 4);
  ctx.fill();
  ctx.strokeStyle = '#9fb89a';
  ctx.lineWidth = 1.5;
  for (let i = 0; i < 3; i += 1) {
    ctx.beginPath();
    ctx.moveTo(2 + i * 9, -5);
    ctx.lineTo(6 + i * 9, 5);
    ctx.stroke();
  }
  // crescent blade: two arcs, bright edge on the outside
  const bg = ctx.createLinearGradient(28, -len * 0.4, 28 + len, len * 0.4);
  bg.addColorStop(0, '#9fb89a');
  bg.addColorStop(0.5, '#d7e8d7');
  bg.addColorStop(1, '#ffffff');
  ctx.fillStyle = bg;
  ctx.beginPath();
  ctx.moveTo(28, -4);
  ctx.quadraticCurveTo(28 + len * 0.7, -len * 0.55, 28 + len, -len * 0.28);
  ctx.quadraticCurveTo(28 + len * 0.72, -len * 0.1, 28 + len * 0.42, 2);
  ctx.quadraticCurveTo(28 + len * 0.2, 6, 28, 6);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#d8ffe9';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(30, -2);
  ctx.quadraticCurveTo(28 + len * 0.7, -len * 0.5, 28 + len - 6, -len * 0.26);
  ctx.stroke();
  // chain links off the pommel
  ctx.strokeStyle = '#c9d2de';
  ctx.lineWidth = 2.5;
  for (let i = 0; i < 3; i += 1) {
    ctx.beginPath();
    ctx.arc(-10 - i * 9, 6 + (i % 2) * 4, 4.5, 0, TAU);
    ctx.stroke();
  }
  ctx.restore();
}

// Stone mace: thick haft, huge octagonal stone head, iron spikes,
// glowing amber rune band around the head.
function drawMace(ctx, hx, hy, ang, len, t) {
  ctx.save();
  ctx.translate(hx, hy);
  ctx.rotate(ang);
  ctx.fillStyle = '#2a2018';
  rr(ctx, -8, -7, len - 50, 14, 6);
  ctx.fill();
  ctx.fillStyle = '#6b5a44';
  ctx.fillRect(len - 62, -7, 12, 14);
  // octagonal stone head
  const hx0 = len - 58;
  const hg = ctx.createLinearGradient(hx0, -38, hx0, 38);
  hg.addColorStop(0, '#c8b08a');
  hg.addColorStop(0.5, '#8a6a44');
  hg.addColorStop(1, '#4a3220');
  ctx.fillStyle = hg;
  ctx.beginPath();
  ctx.moveTo(hx0 + 8, -38);
  ctx.lineTo(hx0 + 56, -38);
  ctx.lineTo(hx0 + 70, -18);
  ctx.lineTo(hx0 + 70, 18);
  ctx.lineTo(hx0 + 56, 38);
  ctx.lineTo(hx0 + 8, 38);
  ctx.lineTo(hx0 - 6, 18);
  ctx.lineTo(hx0 - 6, -18);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#241608';
  ctx.lineWidth = 2.5;
  ctx.stroke();
  // iron spikes on the head
  ctx.fillStyle = '#d7e2ef';
  for (const [sx, sy, dx, dy] of [
    [hx0 + 32, -38, 0, -14], [hx0 + 70, 0, 16, 0],
    [hx0 + 32, 38, 0, 14], [hx0 - 6, 0, -14, 0],
  ]) {
    ctx.beginPath();
    ctx.moveTo(sx - 6, sy - 4);
    ctx.lineTo(sx + dx, sy + dy);
    ctx.lineTo(sx + 6, sy + 4);
    ctx.closePath();
    ctx.fill();
  }
  // amber rune band
  ctx.strokeStyle = '#ffb347';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(hx0 + 8, -12);
  ctx.lineTo(hx0 + 56, -12);
  ctx.moveTo(hx0 + 8, 12);
  ctx.lineTo(hx0 + 56, 12);
  ctx.stroke();
  ctx.restore();
}

// --- fighters --------------------------------------------------------------
function drawShadow(ctx, f) {
  const w = f.def.width * (f.airborne ? 0.55 : 0.85);
  const a = f.airborne ? 0.18 : 0.32;
  ctx.save();
  ctx.globalAlpha = a;
  ctx.fillStyle = '#140a18';
  ctx.beginPath();
  ctx.ellipse(f.x, CFG.GROUND + 8, w, 9, 0, 0, TAU);
  ctx.fill();
  ctx.restore();
}

function drawEmber(ctx, f, t, p, alpha) {
  const D = f.def;
  const H = D.height;
  const drop = p.drop;
  const bob = p.bob;
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.translate(f.x, f.y);
  ctx.scale(f.facing, 1);
  ctx.rotate(p.lean * 0.35);
  ctx.translate(0, bob * 0.4);

  // Rage aura behind the body.
  if (f.rage) {
    const fl = 1 + Math.sin(t * 0.4) * 0.15;
    const ag = ctx.createRadialGradient(0, -H * 0.5, 20, 0, -H * 0.5, H * 0.75 * fl);
    ag.addColorStop(0, 'rgba(255, 90, 30, 0.55)');
    ag.addColorStop(1, 'rgba(255, 90, 30, 0)');
    ctx.fillStyle = ag;
    ctx.beginPath();
    ctx.arc(0, -H * 0.5, H * 0.75 * fl, 0, TAU);
    ctx.fill();
  }

  const hipY = -150 + drop;
  const shoY = -268 + drop;
  const headY = -300 + drop;

  // --- back leg (darker) ---
  limb(ctx, -6, hipY, p.legB.kx - 8, p.legB.ky + drop * 0.4, 28, '#5a1408', '#3a0c06');
  limb(ctx, p.legB.kx - 8, p.legB.ky + drop * 0.4, p.legB.ax - 6, p.legB.ay, 24, '#6b1a0c', '#47100a');
  // back boot
  ctx.fillStyle = '#47100a';
  rr(ctx, p.legB.ax - 16, p.legB.ay - 8, 30, 14, 5);
  ctx.fill();

  // trailing sash: a long ribbon streaming behind — the slim, fast silhouette
  const sway = Math.sin(t * 0.22 + f.idleSeed * 5) * 10;
  ctx.strokeStyle = D.sash;
  ctx.lineWidth = 10;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-28, hipY - 8);
  ctx.quadraticCurveTo(-70, hipY - 26 + sway, -104, hipY - 6 + sway);
  ctx.stroke();
  ctx.strokeStyle = '#e8481f';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(-28, hipY - 2);
  ctx.quadraticCurveTo(-64, hipY - 12 + sway, -92, hipY + 8 + sway);
  ctx.stroke();

  // --- robe: layered, shaded ---
  const robeGrad = ctx.createLinearGradient(-46, 0, 46, 0);
  robeGrad.addColorStop(0, D.robe[0]);
  robeGrad.addColorStop(0.45, D.robe[1]);
  robeGrad.addColorStop(0.8, D.robe[2]);
  robeGrad.addColorStop(1, D.robe[3]);
  ctx.fillStyle = robeGrad;
  ctx.beginPath();
  ctx.moveTo(-30, shoY + 6);
  ctx.quadraticCurveTo(-44, shoY + 70, -40, hipY + 22);
  ctx.quadraticCurveTo(0, hipY + 34, 42, hipY + 20);
  ctx.quadraticCurveTo(46, shoY + 60, 30, shoY + 4);
  ctx.quadraticCurveTo(0, shoY - 12, -30, shoY + 6);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(20, 4, 4, 0.55)';
  ctx.lineWidth = 2.5;
  ctx.stroke();
  // inner robe layer (orange glow at the front edge + hem)
  ctx.fillStyle = D.robeInner[1];
  ctx.beginPath();
  ctx.moveTo(18, shoY + 30);
  ctx.quadraticCurveTo(30, shoY + 80, 26, hipY + 18);
  ctx.lineTo(12, hipY + 20);
  ctx.quadraticCurveTo(18, shoY + 70, 8, shoY + 34);
  ctx.closePath();
  ctx.fill();
  // robe hem trim
  ctx.strokeStyle = D.sash;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(-40, hipY + 20);
  ctx.quadraticCurveTo(0, hipY + 34, 42, hipY + 18);
  ctx.stroke();
  // robe folds (vertical shading so the robe reads layered, not a tube)
  ctx.strokeStyle = 'rgba(90, 10, 8, 0.45)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(-14, shoY + 40);
  ctx.quadraticCurveTo(-18, shoY + 90, -12, hipY + 16);
  ctx.moveTo(2, shoY + 44);
  ctx.quadraticCurveTo(0, shoY + 92, 4, hipY + 20);
  ctx.stroke();
  // chest panel: a lighter front panel down the robe — breaks the tube read
  ctx.fillStyle = D.robeInner[2];
  ctx.beginPath();
  ctx.moveTo(2, shoY + 12);
  ctx.quadraticCurveTo(20, shoY + 60, 16, hipY - 16);
  ctx.lineTo(-2, hipY - 16);
  ctx.quadraticCurveTo(-6, shoY + 60, 2, shoY + 12);
  ctx.closePath();
  ctx.fill();
  // chest highlight: front of the robe catches the sun
  ctx.fillStyle = 'rgba(255, 138, 77, 0.25)';
  ctx.beginPath();
  ctx.ellipse(14, shoY + 70, 10, 46, 0.06, 0, TAU);
  ctx.fill();
  // sash belt + knot
  ctx.fillStyle = D.sash;
  ctx.fillRect(-34, hipY - 12, 70, 13);
  ctx.fillStyle = '#e8a81c';
  ctx.beginPath();
  ctx.arc(30, hipY - 5, 8, 0, TAU);
  ctx.fill();
  // shoulder guard (front)
  ctx.fillStyle = vgrad(ctx, 0, shoY - 6, shoY + 26, [[0, '#e8b23a'], [1, '#8a5a10']]);
  ctx.beginPath();
  ctx.ellipse(20, shoY + 8, 22, 13, -0.3, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = 'rgba(20,4,4,0.5)';
  ctx.lineWidth = 2;
  ctx.stroke();
  // katana sheath at the hip
  ctx.save();
  ctx.translate(-24, hipY - 4);
  ctx.rotate(0.5);
  ctx.fillStyle = '#1c0f0a';
  rr(ctx, -8, -5, 74, 10, 4);
  ctx.fill();
  ctx.fillStyle = '#c9a35a';
  ctx.fillRect(60, -5, 8, 10);
  ctx.restore();

  // --- front leg ---
  limb(ctx, 6, hipY, p.legF.kx, p.legF.ky + drop * 0.4, 31, '#8a1d12', '#5a1408');
  limb(ctx, p.legF.kx, p.legF.ky + drop * 0.4, p.legF.ax, p.legF.ay, 27, '#a32414', '#6b1a0c');
  // front boot
  ctx.fillStyle = '#7a2a18';
  rr(ctx, p.legF.ax - 12, p.legF.ay - 9, 34, 15, 5);
  ctx.fill();
  ctx.fillStyle = '#c98a5a';
  ctx.fillRect(p.legF.ax - 12, p.legF.ay - 9, 34, 4);

  // --- back arm (hangs, holds sheath) ---
  const shoB = { x: -8, y: shoY + 12 };
  const handB = handPos(shoB, p.armB, 66);
  limb(ctx, shoB.x, shoB.y, handB.x, handB.y, 24, '#a32414', '#6b1a0c');
  drawFist(ctx, handB.x, handB.y, 9, D.skin[1], p.armB);

  // --- head ---
  const hx = 10;
  const hy = headY;
  // hair: dark cap + topknot
  ctx.fillStyle = D.hair;
  ctx.beginPath();
  ctx.arc(hx, hy, 27, Math.PI * 0.95, Math.PI * 2.05);
  ctx.quadraticCurveTo(hx + 27, hy + 6, hx + 10, hy + 2);
  ctx.quadraticCurveTo(hx - 8, hy + 10, hx - 25, hy + 2);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.arc(hx - 4, hy - 24, 8, 0, TAU);
  ctx.fill();
  // face — jawed head (wide cranium, tapered chin), not a ball
  ctx.fillStyle = D.skin[1];
  ctx.beginPath();
  ctx.moveTo(hx - 21, hy - 8);
  ctx.quadraticCurveTo(hx - 23, hy - 25, hx, hy - 26);
  ctx.quadraticCurveTo(hx + 23, hy - 25, hx + 21, hy - 8);
  ctx.quadraticCurveTo(hx + 18, hy + 14, hx + 6, hy + 24);
  ctx.quadraticCurveTo(hx, hy + 27, hx - 6, hy + 24);
  ctx.quadraticCurveTo(hx - 18, hy + 14, hx - 21, hy - 8);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = 'rgba(255, 224, 176, 0.7)';
  ctx.beginPath();
  ctx.ellipse(hx + 7, hy - 4, 12, 13, 0, 0, TAU);
  ctx.fill();
  // sharp eyes + brows (glow when hit / rage)
  const eyeGlow = f.rage || f.state === 'hit';
  ctx.save();
  ctx.translate(hx, hy);
  ctx.rotate(p.headTilt);
  // eyes with white sclera + dark pupil — readable at thumbnail size
  ctx.fillStyle = '#fff8ea';
  ctx.beginPath();
  ctx.ellipse(9, -3, 6.5, 4.5, 0, 0, TAU);
  ctx.ellipse(-3, -4, 4.5, 3.4, 0, 0, TAU);
  ctx.fill();
  ctx.fillStyle = eyeGlow ? '#ffdf6b' : '#241812';
  ctx.beginPath();
  ctx.arc(10, -3, 2.8, 0, TAU);
  ctx.arc(-2, -4, 2.1, 0, TAU);
  ctx.fill();
  // upper lash line, angled: determined look
  ctx.strokeStyle = '#1c1210';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(2, -8);
  ctx.lineTo(16, -10);
  ctx.stroke();
  if (eyeGlow) {
    ctx.fillStyle = 'rgba(255, 223, 107, 0.45)';
    ctx.beginPath();
    ctx.arc(9, -3, 9, 0, TAU);
    ctx.fill();
  }
  // brows, angled down toward the nose: determined look
  ctx.strokeStyle = '#1c1210';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(2, -11);
  ctx.lineTo(15, -13);
  ctx.moveTo(-8, -12);
  ctx.lineTo(0, -13);
  ctx.stroke();
  // nose hint
  ctx.strokeStyle = 'rgba(120, 60, 30, 0.8)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(20, 2);
  ctx.lineTo(17, 7);
  ctx.stroke();
  // mouth: gasp when hit, smile when winning, firm line otherwise
  ctx.strokeStyle = '#7a2a18';
  ctx.lineWidth = 2.5;
  if (f.state === 'hit') {
    ctx.fillStyle = '#7a2a18';
    ctx.beginPath();
    ctx.ellipse(8, 12, 4, 5.5, 0, 0, TAU);
    ctx.fill();
  } else if (f.state === 'win') {
    ctx.beginPath();
    ctx.arc(8, 8, 8, 0.15 * Math.PI, 0.85 * Math.PI);
    ctx.stroke();
  } else {
    ctx.beginPath();
    ctx.moveTo(3, 12);
    ctx.lineTo(13, 11);
    ctx.stroke();
  }
  ctx.restore();
  // headband + flowing tails
  ctx.fillStyle = D.headband;
  ctx.fillRect(hx - 22, hy - 14, 46, 7);
  const wave = Math.sin(t * 0.18 + f.idleSeed * 5) * 6;
  ctx.strokeStyle = D.bandTail;
  ctx.lineWidth = 5;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(hx - 22, hy - 11);
  ctx.quadraticCurveTo(hx - 48, hy - 18 + wave, hx - 66, hy - 6 + wave);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(hx - 22, hy - 8);
  ctx.quadraticCurveTo(hx - 44, hy - 2 + wave, hx - 58, hy + 8 + wave);
  ctx.stroke();

  // --- front arm + katana ---
  const shoF = { x: 14, y: shoY + 10 };
  const handF = handPos(shoF, p.armF, 78);
  limb(ctx, shoF.x, shoF.y, handF.x, handF.y, 27, '#c21f26', '#7a0e12');
  // gripping fist wrapped around the katana handle
  drawFist(ctx, handF.x, handF.y, 10, D.skin[1], p.weapon);
  drawKatana(ctx, handF.x, handF.y, p.weapon, 150, t);

  // rim light on the sun side
  ctx.strokeStyle = 'rgba(255, 179, 71, 0.55)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(34, shoY + 4);
  ctx.quadraticCurveTo(48, shoY + 70, 42, hipY + 18);
  ctx.stroke();

  ctx.restore();
}

function drawFrost(ctx, f, t, p, alpha) {
  const D = f.def;
  const H = D.height;
  const drop = p.drop;
  const bob = p.bob;
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.translate(f.x, f.y);
  ctx.scale(f.facing, 1);
  ctx.rotate(p.lean * 0.3);
  ctx.translate(0, bob * 0.3);

  // Rage aura (cold blue-white).
  if (f.rage) {
    const fl = 1 + Math.sin(t * 0.4 + 1) * 0.15;
    const ag = ctx.createRadialGradient(0, -H * 0.5, 20, 0, -H * 0.5, H * 0.72 * fl);
    ag.addColorStop(0, 'rgba(140, 230, 255, 0.55)');
    ag.addColorStop(1, 'rgba(140, 230, 255, 0)');
    ctx.fillStyle = ag;
    ctx.beginPath();
    ctx.arc(0, -H * 0.5, H * 0.72 * fl, 0, TAU);
    ctx.fill();
  }

  const hipY = -168 + drop;
  const shoY = -300 + drop;
  const headY = -330 + drop;

  // --- back leg (armored, darker) ---
  limb(ctx, -10, hipY, p.legB.kx - 10, p.legB.ky + drop * 0.4, 42, '#16324a', '#0d1f33');
  limb(ctx, p.legB.kx - 10, p.legB.ky + drop * 0.4, p.legB.ax - 8, p.legB.ay, 38, '#1f4d7a', '#12283f');
  ctx.fillStyle = '#10233a';
  rr(ctx, p.legB.ax - 18, p.legB.ay - 12, 40, 20, 6);
  ctx.fill();

  // --- armor torso: layered plates ---
  const armorGrad = ctx.createLinearGradient(-58, 0, 58, 0);
  armorGrad.addColorStop(0, D.armor[0]);
  armorGrad.addColorStop(0.4, D.armor[1]);
  armorGrad.addColorStop(0.75, D.armor[2]);
  armorGrad.addColorStop(1, D.armor[3]);
  ctx.fillStyle = armorGrad;
  ctx.beginPath();
  ctx.moveTo(-44, shoY + 8);
  ctx.quadraticCurveTo(-60, shoY + 80, -54, hipY + 24);
  ctx.quadraticCurveTo(0, hipY + 40, 56, hipY + 22);
  ctx.quadraticCurveTo(60, shoY + 70, 44, shoY + 6);
  ctx.quadraticCurveTo(0, shoY - 14, -44, shoY + 8);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(8, 18, 32, 0.6)';
  ctx.lineWidth = 3;
  ctx.stroke();
  // chest plate seam + trim
  ctx.strokeStyle = D.armorTrim;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(-40, shoY + 46);
  ctx.quadraticCurveTo(0, shoY + 58, 42, shoY + 44);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(-52, hipY + 22);
  ctx.quadraticCurveTo(0, hipY + 38, 54, hipY + 20);
  ctx.stroke();
  // chest plate outline + sun-side highlight (breaks the tube read)
  ctx.strokeStyle = 'rgba(8, 18, 32, 0.5)';
  ctx.lineWidth = 2.5;
  rr(ctx, -40, shoY + 22, 82, hipY - shoY - 4, 14);
  ctx.stroke();
  ctx.fillStyle = 'rgba(174, 230, 255, 0.22)';
  ctx.beginPath();
  ctx.ellipse(-28, shoY + 80, 12, 62, 0.08, 0, TAU);
  ctx.fill();
  // fur collar
  ctx.fillStyle = D.fur[0];
  for (let i = 0; i < 7; i += 1) {
    const fx = -36 + i * 12;
    ctx.beginPath();
    ctx.arc(fx, shoY + 2 + (i % 2) * 4, 10, 0, TAU);
    ctx.fill();
  }
  ctx.fillStyle = '#ffffff';
  for (let i = 0; i < 5; i += 1) {
    const fx = -28 + i * 14;
    ctx.beginPath();
    ctx.arc(fx, shoY - 2, 7, 0, TAU);
    ctx.fill();
  }
  // pauldrons: big round shoulder plates — the wide, square silhouette
  for (const px of [-34, 36]) {
    const pg = ctx.createLinearGradient(px - 22, shoY - 10, px + 22, shoY + 30);
    pg.addColorStop(0, D.helm[2]);
    pg.addColorStop(0.5, D.helm[1]);
    pg.addColorStop(1, D.helm[0]);
    ctx.fillStyle = pg;
    ctx.beginPath();
    ctx.arc(px, shoY + 10, 24, 0, TAU);
    ctx.fill();
    ctx.strokeStyle = 'rgba(8,18,32,0.6)';
    ctx.lineWidth = 2.5;
    ctx.stroke();
    // spike on top of the pauldron
    ctx.fillStyle = '#e8f4ff';
    ctx.beginPath();
    ctx.moveTo(px - 6, shoY - 12);
    ctx.lineTo(px, shoY - 26);
    ctx.lineTo(px + 6, shoY - 12);
    ctx.closePath();
    ctx.fill();
  }
  // belt
  ctx.fillStyle = '#0d1f33';
  ctx.fillRect(-50, hipY - 10, 104, 15);
  ctx.fillStyle = D.armorTrim;
  ctx.fillRect(8, hipY - 10, 16, 15);

  // --- front leg ---
  limb(ctx, 10, hipY, p.legF.kx, p.legF.ky + drop * 0.4, 45, '#2a5d8f', '#16324a');
  limb(ctx, p.legF.kx, p.legF.ky + drop * 0.4, p.legF.ax, p.legF.ay, 41, '#3f8fd2', '#1f4d7a');
  ctx.fillStyle = '#1e4066';
  rr(ctx, p.legF.ax - 14, p.legF.ay - 12, 44, 20, 6);
  ctx.fill();
  ctx.fillStyle = '#6db3e8';
  ctx.fillRect(p.legF.ax - 14, p.legF.ay - 12, 44, 5);

  // --- back arm (to hammer handle) ---
  const shoB = { x: -16, y: shoY + 16 };
  const handB = handPos(shoB, p.armB, 84);
  limb(ctx, shoB.x, shoB.y, handB.x, handB.y, 36, '#1f4d7a', '#12283f');
  // big glove with finger ridges
  drawFist(ctx, handB.x, handB.y, 14, D.armor[1], p.armB);

  // --- horned helm + face ---
  const hx = 12;
  const hy = headY;
  // horns
  ctx.fillStyle = '#e8f4ff';
  ctx.beginPath();
  ctx.moveTo(hx - 16, hy - 12);
  ctx.quadraticCurveTo(hx - 38, hy - 32, hx - 34, hy - 50);
  ctx.quadraticCurveTo(hx - 18, hy - 32, hx - 8, hy - 16);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(hx + 20, hy - 12);
  ctx.quadraticCurveTo(hx + 40, hy - 30, hx + 36, hy - 48);
  ctx.quadraticCurveTo(hx + 20, hy - 32, hx + 12, hy - 16);
  ctx.closePath();
  ctx.fill();
  // helm dome
  const helmGrad = ctx.createLinearGradient(hx - 26, hy - 30, hx + 26, hy + 10);
  helmGrad.addColorStop(0, D.helm[2]);
  helmGrad.addColorStop(0.5, D.helm[1]);
  helmGrad.addColorStop(1, D.helm[0]);
  ctx.fillStyle = helmGrad;
  ctx.beginPath();
  ctx.arc(hx, hy - 2, 26, Math.PI, 0);
  ctx.lineTo(hx + 26, hy + 8);
  ctx.lineTo(hx - 26, hy + 8);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(8,18,32,0.6)';
  ctx.lineWidth = 2.5;
  ctx.stroke();
  // face (pale, under helm) — wide, square jaw, not a ball
  ctx.fillStyle = D.skin[1];
  ctx.beginPath();
  ctx.moveTo(hx - 15, hy + 2);
  ctx.quadraticCurveTo(hx - 17, hy + 16, hx - 8, hy + 26);
  ctx.quadraticCurveTo(hx + 2, hy + 30, hx + 12, hy + 26);
  ctx.quadraticCurveTo(hx + 19, hy + 16, hx + 17, hy + 2);
  ctx.closePath();
  ctx.fill();
  // glowing blue eyes
  const eyeGlow = f.rage || f.state === 'hit';
  ctx.save();
  ctx.translate(hx + 8, hy + 8);
  ctx.rotate(p.headTilt);
  ctx.fillStyle = '#e8fbff';
  ctx.beginPath();
  ctx.ellipse(2, 0, 7.5, 5, 0, 0, TAU);
  ctx.ellipse(14, 0, 7.5, 5, 0, 0, TAU);
  ctx.fill();
  ctx.fillStyle = eyeGlow ? '#bffbff' : D.eye;
  ctx.beginPath();
  ctx.arc(3, 0, 3.2, 0, TAU);
  ctx.arc(15, 0, 3.2, 0, TAU);
  ctx.fill();
  if (eyeGlow) {
    ctx.fillStyle = 'rgba(127, 231, 255, 0.45)';
    ctx.beginPath();
    ctx.arc(2, 0, 10, 0, TAU);
    ctx.arc(14, 0, 10, 0, TAU);
    ctx.fill();
  }
  ctx.strokeStyle = '#0d1f33';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(-2, -9);
  ctx.lineTo(8, -11);
  ctx.moveTo(10, -11);
  ctx.lineTo(20, -9);
  ctx.stroke();
  ctx.restore();
  // mouth above the frost beard (gasp when hit, grin when winning)
  ctx.save();
  ctx.translate(hx + 2, hy + 10);
  ctx.strokeStyle = '#0d1f33';
  ctx.lineWidth = 2.5;
  if (f.state === 'hit') {
    ctx.fillStyle = '#0d1f33';
    ctx.beginPath();
    ctx.ellipse(6, 5, 4, 5, 0, 0, TAU);
    ctx.fill();
  } else if (f.state === 'win') {
    ctx.beginPath();
    ctx.arc(6, 1, 8, 0.15 * Math.PI, 0.85 * Math.PI);
    ctx.stroke();
  } else {
    ctx.beginPath();
    ctx.moveTo(0, 5);
    ctx.lineTo(12, 4);
    ctx.stroke();
  }
  ctx.restore();
  // beard / chin frost
  ctx.fillStyle = '#dfe9f2';
  ctx.beginPath();
  ctx.moveTo(hx - 12, hy + 18);
  ctx.quadraticCurveTo(hx + 2, hy + 34, hx + 16, hy + 18);
  ctx.quadraticCurveTo(hx + 2, hy + 24, hx - 12, hy + 18);
  ctx.fill();

  // --- front arm + hammer (two-handed grip) ---
  const shoF = { x: 20, y: shoY + 14 };
  const handF = handPos(shoF, p.armF, 86);
  limb(ctx, shoF.x, shoF.y, handF.x, handF.y, 39, '#2a5d8f', '#16324a');
  drawFist(ctx, handF.x, handF.y, 14, D.armor[1], p.armF);
  // hammer: handle from back hand through front hand
  const hAng = p.weapon;
  const hBase = { x: handB.x - Math.cos(hAng) * 30, y: handB.y - Math.sin(hAng) * 30 };
  drawHammer(ctx, hBase.x, hBase.y, hAng, 190, t);

  // rim light on the sun side
  ctx.strokeStyle = 'rgba(174, 230, 255, 0.55)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(46, shoY + 6);
  ctx.quadraticCurveTo(62, shoY + 80, 54, hipY + 20);
  ctx.stroke();

  ctx.restore();
}

function drawGale(ctx, f, t, p, alpha) {
  const D = f.def;
  const H = D.height;
  const drop = p.drop;
  const bob = p.bob;
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.translate(f.x, f.y);
  ctx.scale(f.facing, 1);
  ctx.rotate(p.lean * 0.35);
  ctx.translate(0, bob * 0.4);

  // Rage aura: teal wind swirl behind the body.
  if (f.rage) {
    const fl = 1 + Math.sin(t * 0.4 + 2) * 0.15;
    const ag = ctx.createRadialGradient(0, -H * 0.5, 20, 0, -H * 0.5, H * 0.75 * fl);
    ag.addColorStop(0, 'rgba(47, 212, 168, 0.55)');
    ag.addColorStop(1, 'rgba(47, 212, 168, 0)');
    ctx.fillStyle = ag;
    ctx.beginPath();
    ctx.arc(0, -H * 0.5, H * 0.75 * fl, 0, TAU);
    ctx.fill();
  }

  const hipY = -155 + drop;
  const shoY = -279 + drop;
  const headY = -310 + drop;

  // --- back leg (darker) ---
  limb(ctx, -6, hipY, p.legB.kx - 8, p.legB.ky + drop * 0.4, 24, '#0d2b26', '#082019');
  limb(ctx, p.legB.kx - 8, p.legB.ky + drop * 0.4, p.legB.ax - 6, p.legB.ay, 20, '#14806b', '#0b3d33');
  ctx.fillStyle = '#0d2b26';
  rr(ctx, p.legB.ax - 15, p.legB.ay - 8, 28, 14, 5);
  ctx.fill();

  // --- flowing scarf (behind the body, silhouette cue) ---
  const wave = Math.sin(t * 0.16 + f.idleSeed * 5) * 8;
  ctx.strokeStyle = D.sash;
  ctx.lineWidth = 9;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-18, shoY + 16);
  ctx.quadraticCurveTo(-58, shoY + 30 + wave, -92, shoY + 14 + wave);
  ctx.stroke();
  ctx.strokeStyle = D.bandTail;
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.moveTo(-18, shoY + 26);
  ctx.quadraticCurveTo(-52, shoY + 48 + wave, -78, shoY + 40 + wave);
  ctx.stroke();

  // --- robe: layered, shaded ---
  const robeGrad = ctx.createLinearGradient(-40, 0, 40, 0);
  robeGrad.addColorStop(0, D.robe[0]);
  robeGrad.addColorStop(0.45, D.robe[1]);
  robeGrad.addColorStop(0.8, D.robe[2]);
  robeGrad.addColorStop(1, D.robe[3]);
  ctx.fillStyle = robeGrad;
  ctx.beginPath();
  ctx.moveTo(-26, shoY + 6);
  ctx.quadraticCurveTo(-38, shoY + 70, -34, hipY + 22);
  ctx.quadraticCurveTo(0, hipY + 32, 36, hipY + 20);
  ctx.quadraticCurveTo(40, shoY + 60, 26, shoY + 4);
  ctx.quadraticCurveTo(0, shoY - 12, -26, shoY + 6);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(8, 32, 25, 0.55)';
  ctx.lineWidth = 2.5;
  ctx.stroke();
  // inner robe layer + hem trim
  ctx.fillStyle = D.robeInner[1];
  ctx.beginPath();
  ctx.moveTo(16, shoY + 30);
  ctx.quadraticCurveTo(26, shoY + 80, 22, hipY + 18);
  ctx.lineTo(10, hipY + 20);
  ctx.quadraticCurveTo(16, shoY + 70, 6, shoY + 34);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = D.sash;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(-34, hipY + 20);
  ctx.quadraticCurveTo(0, hipY + 32, 36, hipY + 18);
  ctx.stroke();
  // robe folds
  ctx.strokeStyle = 'rgba(11, 61, 51, 0.5)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(-12, shoY + 40);
  ctx.quadraticCurveTo(-16, shoY + 90, -10, hipY + 16);
  ctx.moveTo(2, shoY + 44);
  ctx.quadraticCurveTo(0, shoY + 92, 4, hipY + 20);
  ctx.stroke();
  // chest highlight
  ctx.fillStyle = 'rgba(127, 242, 200, 0.28)';
  ctx.beginPath();
  ctx.ellipse(12, shoY + 70, 9, 44, 0.06, 0, TAU);
  ctx.fill();
  // sash belt + knot
  ctx.fillStyle = D.sash;
  ctx.fillRect(-30, hipY - 12, 62, 13);
  ctx.fillStyle = '#2fd4a8';
  ctx.beginPath();
  ctx.arc(26, hipY - 5, 7, 0, TAU);
  ctx.fill();

  // --- front leg ---
  limb(ctx, 6, hipY, p.legF.kx, p.legF.ky + drop * 0.4, 27, '#14806b', '#0b3d33');
  limb(ctx, p.legF.kx, p.legF.ky + drop * 0.4, p.legF.ax, p.legF.ay, 23, '#1f9d7d', '#0d5a49');
  ctx.fillStyle = '#0d2b26';
  rr(ctx, p.legF.ax - 11, p.legF.ay - 9, 32, 15, 5);
  ctx.fill();
  ctx.fillStyle = '#7ff2c8';
  ctx.fillRect(p.legF.ax - 11, p.legF.ay - 9, 32, 4);

  // --- back arm (hangs) ---
  const shoB = { x: -8, y: shoY + 12 };
  const handB = handPos(shoB, p.armB, 62);
  limb(ctx, shoB.x, shoB.y, handB.x, handB.y, 21, '#1f9d7d', '#0d5a49');
  drawFist(ctx, handB.x, handB.y, 8, D.skin[1], p.armB);

  // --- head: hood + face ---
  const hx = 10;
  const hy = headY;
  // hood: dark cap sweeping back
  ctx.fillStyle = D.hair;
  ctx.beginPath();
  ctx.arc(hx, hy, 24, Math.PI * 0.95, Math.PI * 2.05);
  ctx.quadraticCurveTo(hx + 24, hy + 6, hx + 10, hy + 2);
  ctx.quadraticCurveTo(hx - 8, hy + 10, hx - 22, hy + 2);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(hx - 20, hy - 6);
  ctx.quadraticCurveTo(hx - 34, hy - 26, hx - 12, hy - 30);
  ctx.quadraticCurveTo(hx - 24, hy - 14, hx - 20, hy - 6);
  ctx.closePath();
  ctx.fill();
  // face
  ctx.fillStyle = D.skin[1];
  ctx.beginPath();
  ctx.arc(hx, hy, 24, 0, TAU);
  ctx.fill();
  ctx.fillStyle = 'rgba(255, 224, 176, 0.7)';
  ctx.beginPath();
  ctx.arc(hx + 7, hy - 4, 13, 0, TAU);
  ctx.fill();
  const eyeGlow = f.rage || f.state === 'hit';
  ctx.save();
  ctx.translate(hx, hy);
  ctx.rotate(p.headTilt);
  // sharp eyes + brows
  ctx.strokeStyle = '#0d2b26';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(2, -4);
  ctx.lineTo(16, -7);
  ctx.stroke();
  ctx.fillStyle = eyeGlow ? '#c8ffe9' : '#0d2b26';
  ctx.beginPath();
  ctx.ellipse(9, -3, 5.5, eyeGlow ? 4 : 3, 0, 0, TAU);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(-3, -4, 3.6, eyeGlow ? 3 : 2.2, 0, 0, TAU);
  ctx.fill();
  if (eyeGlow) {
    ctx.fillStyle = 'rgba(127, 242, 200, 0.45)';
    ctx.beginPath();
    ctx.arc(9, -3, 9, 0, TAU);
    ctx.fill();
  }
  ctx.strokeStyle = '#0d2b26';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(2, -11);
  ctx.lineTo(15, -13);
  ctx.moveTo(-8, -12);
  ctx.lineTo(0, -13);
  ctx.stroke();
  // nose hint
  ctx.strokeStyle = 'rgba(120, 60, 30, 0.8)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(20, 2);
  ctx.lineTo(17, 7);
  ctx.stroke();
  // mouth: gasp when hit, smile when winning, firm line otherwise
  ctx.strokeStyle = '#7a2a18';
  ctx.lineWidth = 2.5;
  if (f.state === 'hit') {
    ctx.fillStyle = '#7a2a18';
    ctx.beginPath();
    ctx.ellipse(8, 12, 4, 5.5, 0, 0, TAU);
    ctx.fill();
  } else if (f.state === 'win') {
    ctx.beginPath();
    ctx.arc(8, 8, 8, 0.15 * Math.PI, 0.85 * Math.PI);
    ctx.stroke();
  } else {
    ctx.beginPath();
    ctx.moveTo(3, 12);
    ctx.lineTo(13, 11);
    ctx.stroke();
  }
  ctx.restore();
  // headband + flowing tails
  ctx.fillStyle = D.headband;
  ctx.fillRect(hx - 22, hy - 14, 46, 7);
  const wave2 = Math.sin(t * 0.18 + f.idleSeed * 5) * 6;
  ctx.strokeStyle = D.bandTail;
  ctx.lineWidth = 5;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(hx - 22, hy - 11);
  ctx.quadraticCurveTo(hx - 48, hy - 18 + wave2, hx - 66, hy - 6 + wave2);
  ctx.stroke();

  // --- front arm + chain-scythe ---
  const shoF = { x: 14, y: shoY + 10 };
  const handF = handPos(shoF, p.armF, 74);
  limb(ctx, shoF.x, shoF.y, handF.x, handF.y, 24, '#1f9d7d', '#0d5a49');
  drawFist(ctx, handF.x, handF.y, 9, D.skin[1], p.weapon);
  drawScythe(ctx, handF.x, handF.y, p.weapon, 140, t);

  // rim light on the wind side
  ctx.strokeStyle = 'rgba(127, 242, 200, 0.55)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(30, shoY + 4);
  ctx.quadraticCurveTo(42, shoY + 70, 36, hipY + 18);
  ctx.stroke();

  ctx.restore();
}

function drawBoulder(ctx, f, t, p, alpha) {
  const D = f.def;
  const H = D.height;
  const drop = p.drop;
  const bob = p.bob;
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.translate(f.x, f.y);
  ctx.scale(f.facing, 1);
  ctx.rotate(p.lean * 0.3);
  ctx.translate(0, bob * 0.3);

  // Rage aura (warm amber).
  if (f.rage) {
    const fl = 1 + Math.sin(t * 0.4 + 1) * 0.15;
    const ag = ctx.createRadialGradient(0, -H * 0.5, 20, 0, -H * 0.5, H * 0.72 * fl);
    ag.addColorStop(0, 'rgba(232, 178, 58, 0.5)');
    ag.addColorStop(1, 'rgba(232, 178, 58, 0)');
    ctx.fillStyle = ag;
    ctx.beginPath();
    ctx.arc(0, -H * 0.5, H * 0.72 * fl, 0, TAU);
    ctx.fill();
  }

  const hipY = -165 + drop;
  const shoY = -297 + drop;
  const headY = -330 + drop;

  // --- back leg (thick, dark stone) ---
  limb(ctx, -10, hipY, p.legB.kx - 10, p.legB.ky + drop * 0.4, 40, '#4a3220', '#241608');
  limb(ctx, p.legB.kx - 10, p.legB.ky + drop * 0.4, p.legB.ax - 8, p.legB.ay, 36, '#6b4a2f', '#2a1a10');
  ctx.fillStyle = '#241608';
  rr(ctx, p.legB.ax - 20, p.legB.ay - 10, 42, 18, 6);
  ctx.fill();

  // --- armor torso: very wide stone plate ---
  const armorGrad = ctx.createLinearGradient(-70, 0, 70, 0);
  armorGrad.addColorStop(0, D.armor[0]);
  armorGrad.addColorStop(0.4, D.armor[1]);
  armorGrad.addColorStop(0.75, D.armor[2]);
  armorGrad.addColorStop(1, D.armor[3]);
  ctx.fillStyle = armorGrad;
  ctx.beginPath();
  ctx.moveTo(-58, shoY + 8);
  ctx.quadraticCurveTo(-72, shoY + 80, -64, hipY + 24);
  ctx.quadraticCurveTo(0, hipY + 38, 64, hipY + 24);
  ctx.quadraticCurveTo(72, shoY + 80, 58, shoY + 8);
  ctx.quadraticCurveTo(0, shoY - 14, -58, shoY + 8);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(20, 12, 6, 0.6)';
  ctx.lineWidth = 3;
  ctx.stroke();
  // moss trim + chest plate seams
  ctx.strokeStyle = D.moss[1];
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(-64, hipY + 22);
  ctx.quadraticCurveTo(0, hipY + 36, 64, hipY + 22);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(36, 22, 8, 0.55)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(-24, shoY + 40);
  ctx.quadraticCurveTo(-28, shoY + 100, -20, hipY + 18);
  ctx.moveTo(24, shoY + 40);
  ctx.quadraticCurveTo(28, shoY + 100, 20, hipY + 18);
  ctx.stroke();
  // stone highlight
  ctx.fillStyle = 'rgba(232, 201, 138, 0.25)';
  ctx.beginPath();
  ctx.ellipse(20, shoY + 80, 14, 52, 0.06, 0, TAU);
  ctx.fill();
  // belt + buckle
  ctx.fillStyle = D.armorTrim;
  ctx.fillRect(-56, hipY - 12, 112, 14);
  ctx.fillStyle = '#4a3220';
  ctx.beginPath();
  ctx.arc(0, hipY - 5, 10, 0, TAU);
  ctx.fill();

  // --- huge round pauldrons (silhouette cue) ---
  for (const px of [-52, 52]) {
    const pg = ctx.createRadialGradient(px - 8, shoY - 2, 4, px, shoY + 8, 38);
    pg.addColorStop(0, '#e8c98a');
    pg.addColorStop(0.55, '#8a6a44');
    pg.addColorStop(1, '#4a3220');
    ctx.fillStyle = pg;
    ctx.beginPath();
    ctx.arc(px, shoY + 8, 36, 0, TAU);
    ctx.fill();
    ctx.strokeStyle = 'rgba(20, 12, 6, 0.6)';
    ctx.lineWidth = 2.5;
    ctx.stroke();
    // spike on each pauldron
    ctx.fillStyle = '#d7e2ef';
    ctx.beginPath();
    ctx.moveTo(px - 7, shoY - 24);
    ctx.lineTo(px, shoY - 44);
    ctx.lineTo(px + 7, shoY - 24);
    ctx.closePath();
    ctx.fill();
  }

  // --- front leg (thick) ---
  limb(ctx, 10, hipY, p.legF.kx, p.legF.ky + drop * 0.4, 44, '#6b4a2f', '#2a1a10');
  limb(ctx, p.legF.kx, p.legF.ky + drop * 0.4, p.legF.ax, p.legF.ay, 40, '#8a6a44', '#4a3220');
  ctx.fillStyle = '#241608';
  rr(ctx, p.legF.ax - 16, p.legF.ay - 11, 46, 19, 6);
  ctx.fill();
  ctx.fillStyle = '#e8b23a';
  ctx.fillRect(p.legF.ax - 16, p.legF.ay - 11, 46, 5);

  // --- back arm (thick, hangs) ---
  const shoB = { x: -14, y: shoY + 14 };
  const handB = handPos(shoB, p.armB, 66);
  limb(ctx, shoB.x, shoB.y, handB.x, handB.y, 34, '#6b4a2f', '#2a1a10');
  drawFist(ctx, handB.x, handB.y, 12, D.skin[1], p.armB);

  // --- head: horned stone helm + bearded face ---
  const hx = 10;
  const hy = headY;
  // helm with horns
  ctx.fillStyle = D.helm[1];
  ctx.beginPath();
  ctx.arc(hx, hy, 26, Math.PI * 0.95, Math.PI * 2.05);
  ctx.quadraticCurveTo(hx + 26, hy + 8, hx + 10, hy + 2);
  ctx.quadraticCurveTo(hx - 8, hy + 12, hx - 24, hy + 2);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#d7e2ef';
  for (const s of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(hx + s * 20, hy - 14);
    ctx.quadraticCurveTo(hx + s * 34, hy - 34, hx + s * 30, hy - 46);
    ctx.quadraticCurveTo(hx + s * 22, hy - 30, hx + s * 14, hy - 20);
    ctx.closePath();
    ctx.fill();
  }
  // face
  ctx.fillStyle = D.skin[1];
  ctx.beginPath();
  ctx.arc(hx, hy, 26, 0, TAU);
  ctx.fill();
  ctx.fillStyle = 'rgba(216, 176, 120, 0.7)';
  ctx.beginPath();
  ctx.arc(hx + 7, hy - 4, 14, 0, TAU);
  ctx.fill();
  const eyeGlow = f.rage || f.state === 'hit';
  ctx.save();
  ctx.translate(hx, hy);
  ctx.rotate(p.headTilt);
  // heavy brow + gold eyes
  ctx.strokeStyle = '#241608';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(0, -13);
  ctx.lineTo(16, -15);
  ctx.moveTo(-10, -14);
  ctx.lineTo(0, -15);
  ctx.stroke();
  ctx.fillStyle = eyeGlow ? '#ffe9a8' : '#241608';
  ctx.beginPath();
  ctx.ellipse(9, -4, 6, eyeGlow ? 4.5 : 3.2, 0, 0, TAU);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(-4, -5, 4, eyeGlow ? 3.4 : 2.4, 0, 0, TAU);
  ctx.fill();
  if (eyeGlow) {
    ctx.fillStyle = 'rgba(255, 233, 168, 0.45)';
    ctx.beginPath();
    ctx.arc(9, -4, 10, 0, TAU);
    ctx.fill();
  }
  // nose hint
  ctx.strokeStyle = 'rgba(120, 70, 30, 0.8)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(21, 2);
  ctx.lineTo(18, 8);
  ctx.stroke();
  // beard (mouth above it when winning / gasp when hit)
  ctx.fillStyle = D.skin[0];
  ctx.beginPath();
  ctx.moveTo(-8, 12);
  ctx.quadraticCurveTo(8, 10, 20, 12);
  ctx.quadraticCurveTo(16, 30, 6, 30);
  ctx.quadraticCurveTo(-4, 28, -8, 12);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#4a3220';
  ctx.lineWidth = 2.5;
  if (f.state === 'hit') {
    ctx.fillStyle = '#4a3220';
    ctx.beginPath();
    ctx.ellipse(8, 8, 4, 5, 0, 0, TAU);
    ctx.fill();
  } else if (f.state === 'win') {
    ctx.beginPath();
    ctx.arc(8, 4, 8, 0.15 * Math.PI, 0.85 * Math.PI);
    ctx.stroke();
  } else {
    ctx.beginPath();
    ctx.moveTo(3, 8);
    ctx.lineTo(13, 7);
    ctx.stroke();
  }
  ctx.restore();

  // --- front arm + stone mace ---
  const shoF = { x: 16, y: shoY + 12 };
  const handF = handPos(shoF, p.armF, 80);
  limb(ctx, shoF.x, shoF.y, handF.x, handF.y, 38, '#8a6a44', '#4a3220');
  drawFist(ctx, handF.x, handF.y, 13, D.skin[1], p.weapon);
  drawMace(ctx, handF.x, handF.y, p.weapon, 170, t);

  // rim light on the sun side
  ctx.strokeStyle = 'rgba(232, 178, 58, 0.55)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(58, shoY + 4);
  ctx.quadraticCurveTo(72, shoY + 80, 64, hipY + 20);
  ctx.stroke();

  ctx.restore();
}

function drawKO(ctx, f, t) {
  // Lying on the back, weapon dropped beside, stars circling the head.
  ctx.save();
  ctx.translate(f.x, CFG.GROUND - 16);
  ctx.scale(f.facing, 1);
  ctx.rotate(-0.12);
  ctx.globalAlpha = 0.95;
  if (f.id === 'ember') {
    ctx.fillStyle = '#c21f26';
    rr(ctx, -150, -34, 190, 52, 20);
    ctx.fill();
    ctx.fillStyle = '#f6c48d';
    ctx.beginPath();
    ctx.arc(52, -10, 22, 0, TAU);
    ctx.fill();
    ctx.fillStyle = '#1c1210';
    ctx.beginPath();
    ctx.arc(52, -16, 22, Math.PI, 0);
    ctx.fill();
    limb(ctx, -140, -8, -100, 6, 25, '#5a1408', '#3a0c06');
    limb(ctx, -140, -8, -96, -14, 25, '#5a1408', '#3a0c06');
  } else if (f.id === 'gale') {
    ctx.fillStyle = '#14806b';
    rr(ctx, -150, -34, 190, 52, 20);
    ctx.fill();
    ctx.fillStyle = '#e8b078';
    ctx.beginPath();
    ctx.arc(52, -10, 22, 0, TAU);
    ctx.fill();
    ctx.fillStyle = '#0d2b26';
    ctx.beginPath();
    ctx.arc(52, -16, 22, Math.PI, 0);
    ctx.fill();
    limb(ctx, -140, -8, -100, 6, 22, '#0b3d33', '#082019');
    limb(ctx, -140, -8, -96, -14, 22, '#0b3d33', '#082019');
  } else if (f.id === 'boulder') {
    ctx.fillStyle = '#6b4a2f';
    rr(ctx, -180, -46, 230, 68, 24);
    ctx.fill();
    ctx.fillStyle = '#b08a5e';
    ctx.beginPath();
    ctx.arc(62, -14, 24, 0, TAU);
    ctx.fill();
    ctx.fillStyle = '#4a3220';
    ctx.beginPath();
    ctx.arc(62, -20, 24, Math.PI, 0);
    ctx.fill();
    limb(ctx, -170, -10, -120, 8, 38, '#2a1a10', '#1a0f08');
    limb(ctx, -170, -10, -114, -18, 38, '#2a1a10', '#1a0f08');
  } else {
    ctx.fillStyle = '#1f4d7a';
    rr(ctx, -170, -44, 220, 66, 24);
    ctx.fill();
    ctx.fillStyle = '#c4d9e8';
    ctx.beginPath();
    ctx.arc(62, -14, 24, 0, TAU);
    ctx.fill();
    ctx.fillStyle = '#2a5d8f';
    ctx.beginPath();
    ctx.arc(62, -20, 24, Math.PI, 0);
    ctx.fill();
    limb(ctx, -160, -10, -116, 8, 36, '#12283f', '#0d1f33');
    limb(ctx, -160, -10, -110, -18, 36, '#12283f', '#0d1f33');
  }
  // circling stars
  ctx.fillStyle = '#ffd94d';
  for (let i = 0; i < 3; i += 1) {
    const a = t * 0.08 + (i * TAU) / 3;
    const sx = 52 + Math.cos(a) * 34;
    const sy = -44 + Math.sin(a) * 10;
    ctx.save();
    ctx.translate(sx, sy);
    ctx.rotate(a);
    ctx.beginPath();
    for (let k = 0; k < 5; k += 1) {
      const aa = (k * TAU) / 5 - Math.PI / 2;
      ctx.lineTo(Math.cos(aa) * 7, Math.sin(aa) * 7);
      const ab = aa + TAU / 10;
      ctx.lineTo(Math.cos(ab) * 3, Math.sin(ab) * 3);
    }
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }
  ctx.restore();
  // dropped weapon on the ground
  ctx.save();
  ctx.translate(f.x + f.facing * 130, CFG.GROUND - 6);
  ctx.rotate(f.facing * 0.5);
  if (f.id === 'ember') drawKatana(ctx, 0, 0, 0, 130, t);
  else if (f.id === 'frost') drawHammer(ctx, 0, 0, 0, 150, t);
  else if (f.id === 'gale') drawScythe(ctx, 0, 0, 0, 140, t);
  else drawMace(ctx, 0, 0, 0, 170, t);
  ctx.restore();
}

export function drawFighter(ctx, f, t, alpha) {
  drawShadow(ctx, f);
  if (f.state === 'ko' || f.ko) {
    drawKO(ctx, f, t);
    return;
  }
  const p = poseFor(f, t);
  // swing arc during an active attack
  if (p.swing && f.move) {
    ctx.save();
    ctx.translate(f.x, f.y - f.height * 0.55);
    ctx.scale(f.facing, 1);
    ctx.globalAlpha = 0.75;
    const grad = ctx.createLinearGradient(0, -70, 0, 70);
    grad.addColorStop(0, f.def.swing[0]);
    grad.addColorStop(1, f.def.swing[1]);
    ctx.strokeStyle = grad;
    ctx.lineWidth = 26;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(0, 0, f.move.reach * 0.72, -1.1, 0.9);
    ctx.stroke();
    ctx.globalAlpha = 0.9;
    ctx.lineWidth = 6;
    ctx.strokeStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(0, 0, f.move.reach * 0.72, -0.9, 0.7);
    ctx.stroke();
    ctx.restore();
  }
  if (f.id === 'ember') drawEmber(ctx, f, t, p, alpha === undefined ? 1 : alpha);
  else if (f.id === 'frost') drawFrost(ctx, f, t, p, alpha === undefined ? 1 : alpha);
  else if (f.id === 'gale') drawGale(ctx, f, t, p, alpha === undefined ? 1 : alpha);
  else drawBoulder(ctx, f, t, p, alpha === undefined ? 1 : alpha);
  // hit flash: white silhouette glow
  if (f.flash > 0) {
    ctx.save();
    ctx.globalAlpha = 0.35;
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.ellipse(f.x, f.y - f.height * 0.5, f.width * 0.7, f.height * 0.55, 0, 0, TAU);
    ctx.fill();
    ctx.restore();
  }
}

// --- projectiles -----------------------------------------------------------
// Deterministic 0..1 hash from an integer seed — no RNG state, so the
// frozen shot frame (and live play) reproduces exactly.
function flameHash(n) {
  const s = Math.sin(n * 12.9898 + 78.233) * 43758.5453;
  return s - Math.floor(s);
}

// One jagged flame layer: a closed polygon sampled tail -> nose along
// the top edge and back along the bottom. Each edge point is spiked
// by a hash plus a time flicker, so the silhouette is uneven and
// licks instead of reading as a smooth lens. seed offsets the spikes
// per layer so the layers never share an edge.
function flameBody(ctx, p, t, dir, len, wid, seed) {
  const N = 10;
  const tailX = p.x - dir * len;
  const total = len + p.radius * 1.05;
  const top = [];
  const bot = [];
  for (let i = 0; i <= N; i += 1) {
    const u = i / N;
    const x = tailX + dir * total * u;
    const base = Math.sin(Math.PI * Math.pow(u, 0.7));
    let h = wid * (0.25 + 0.75 * base) * (0.25 + 0.75 * u);
    if (u > 0.85) h *= (1 - u) / 0.15;
    const flick = Math.sin(t * 0.9 + i * 1.7 + seed) * 0.16;
    const spikeT = (flameHash(i * 3 + seed) - 0.5) * 0.6;
    const spikeB = (flameHash(i * 5 + seed + 31) - 0.5) * 0.6;
    top.push([x, p.y - h * (1 + spikeT + flick)]);
    bot.push([x, p.y + h * (1 + spikeB - flick)]);
  }
  ctx.beginPath();
  ctx.moveTo(tailX, p.y);
  for (const [x, y] of top) ctx.lineTo(x, y);
  for (let i = N; i >= 0; i -= 1) ctx.lineTo(bot[i][0], bot[i][1]);
  ctx.closePath();
  ctx.fill();
}

// A small flame tongue licking off the body: a kinked spike with a
// flickering tip, never a smooth triangle.
function flameTongue(ctx, x, y, h, w, t, seed, col) {
  const lean = Math.sin(t * 0.8 + seed) * w * 0.6;
  const j1 = (flameHash(seed + 7) - 0.5) * w * 0.7;
  const j2 = (flameHash(seed + 13) - 0.5) * w * 0.7;
  ctx.fillStyle = col;
  ctx.beginPath();
  ctx.moveTo(x - w, y);
  ctx.lineTo(x - w * 0.3 + j1, y - h * 0.55);
  ctx.lineTo(x + lean, y - h);
  ctx.lineTo(x + w * 0.4 + j2, y - h * 0.5);
  ctx.lineTo(x + w, y);
  ctx.closePath();
  ctx.fill();
}

function drawFireball(ctx, p, t) {
  const r = p.radius;
  // smoke trail
  for (let i = 1; i <= 5; i += 1) {
    const k = i / 5;
    ctx.save();
    ctx.globalAlpha = 0.25 * (1 - k);
    ctx.fillStyle = '#5a4a42';
    ctx.beginPath();
    ctx.arc(p.x - Math.sign(p.vx) * i * 26, p.y - i * 3, r * 0.5 * (1 - k * 0.5), 0, TAU);
    ctx.fill();
    ctx.restore();
  }
  const glow = ctx.createRadialGradient(p.x, p.y, 4, p.x, p.y, r * 2.6);
  glow.addColorStop(0, 'rgba(255, 250, 200, 0.95)');
  glow.addColorStop(0.35, 'rgba(255, 150, 50, 0.65)');
  glow.addColorStop(1, 'rgba(255, 60, 20, 0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(p.x, p.y, r * 2.6, 0, TAU);
  ctx.fill();
  // Turbulent flame: outer red, middle orange, inner yellow. Each
  // layer is a jagged, spiked silhouette — uneven edges, a forked
  // tail and tongues licking off the body — so it reads as fire
  // catching air, not a smooth lens.
  const dir = Math.sign(p.vx) || 1;
  const layers = [
    { len: r * 2.3, wid: r * 1.05, col: '#e8321e', seed: 3 },
    { len: r * 1.8, wid: r * 0.8, col: '#ff7a2a', seed: 17 },
    { len: r * 1.25, wid: r * 0.55, col: '#ffd94d', seed: 29 },
  ];
  layers.forEach((L) => {
    ctx.fillStyle = L.col;
    flameBody(ctx, p, t, dir, L.len, L.wid, L.seed);
  });
  // forked tail: two thin tongues streaming back off the tail tip
  flameTongue(ctx, p.x - dir * r * 2.1, p.y - r * 0.15, r * 0.55, r * 0.22, t, 41, '#ff7a2a');
  flameTongue(ctx, p.x - dir * r * 2.25, p.y + r * 0.2, r * 0.45, r * 0.18, t, 53, '#e8321e');
  // tongues licking off the top and bottom of the body
  flameTongue(ctx, p.x - dir * r * 0.6, p.y - r * 0.75, r * 0.7, r * 0.26, t, 61, '#ff7a2a');
  flameTongue(ctx, p.x + dir * r * 0.3, p.y - r * 0.55, r * 0.55, r * 0.2, t, 71, '#ffd94d');
  flameTongue(ctx, p.x - dir * r * 0.2, p.y + r * 0.7, r * 0.6, r * 0.22, t, 83, '#ff7a2a');
  // white-hot core: a jagged blob, not a smooth disc
  ctx.fillStyle = '#fffbe0';
  ctx.beginPath();
  for (let i = 0; i <= 8; i += 1) {
    const a = (i / 8) * TAU;
    const rr2 = r * 0.5 * (0.68 + 0.42 * flameHash(i * 7 + 97)) * (1 + Math.sin(t * 1.1 + i * 2.3) * 0.08);
    const cx = p.x + Math.cos(a) * rr2;
    const cy = p.y + Math.sin(a) * rr2;
    if (i === 0) ctx.moveTo(cx, cy);
    else ctx.lineTo(cx, cy);
  }
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(p.x, p.y, r * 0.22, 0, TAU);
  ctx.fill();
  // embers streaming off the flame: ten flying sparks, some rising,
  // drawn as 4-point stars so they read as burning cinders, not dots
  for (let i = 0; i < 10; i += 1) {
    const k = i / 10;
    const ex = p.x - dir * (r * 1.2 + k * r * 2.6) + Math.sin(t * 0.4 + i * 1.9) * 8;
    const ey = p.y + Math.sin(t * 0.6 + i * 2.7) * r * 1.0 - k * 22;
    const es = (6 - k * 3) * (0.8 + flameHash(i * 11 + 5) * 0.5);
    ctx.save();
    ctx.globalAlpha = 0.95 * (1 - k * 0.55);
    ctx.fillStyle = i % 2 ? '#ffb347' : '#ff5a3c';
    ctx.beginPath();
    ctx.arc(ex, ey, es * 0.55, 0, TAU);
    ctx.fill();
    ctx.strokeStyle = ctx.fillStyle;
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(ex - es, ey);
    ctx.lineTo(ex + es, ey);
    ctx.moveTo(ex, ey - es);
    ctx.lineTo(ex, ey + es);
    ctx.stroke();
    ctx.restore();
  }
}

function drawIceWave(ctx, p, t) {
  const r = p.radius;
  const glow = ctx.createRadialGradient(p.x, p.y, 4, p.x, p.y, r * 2);
  glow.addColorStop(0, 'rgba(220, 245, 255, 0.9)');
  glow.addColorStop(0.5, 'rgba(95, 184, 242, 0.5)');
  glow.addColorStop(1, 'rgba(29, 111, 184, 0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(p.x, p.y, r * 2, 0, TAU);
  ctx.fill();
  // sharp ice crystals
  ctx.fillStyle = '#c8f1ff';
  for (let i = 0; i < 6; i += 1) {
    const a = (i / 6) * TAU + t * 0.05;
    const len = r * (0.7 + 0.35 * Math.sin(t * 0.3 + i * 1.7));
    ctx.beginPath();
    ctx.moveTo(p.x + Math.cos(a - 0.22) * r * 0.6, p.y + Math.sin(a - 0.22) * r * 0.6);
    ctx.lineTo(p.x + Math.cos(a) * (r + len), p.y + Math.sin(a) * (r + len));
    ctx.lineTo(p.x + Math.cos(a + 0.22) * r * 0.6, p.y + Math.sin(a + 0.22) * r * 0.6);
    ctx.closePath();
    ctx.fill();
  }
  ctx.fillStyle = '#e8f4ff';
  ctx.beginPath();
  ctx.arc(p.x, p.y, r * 0.75, 0, TAU);
  ctx.fill();
}

// Tempest Bolt (Gale): a crackling teal lightning gust — jagged bolt
// paths inside a wind glow, streaming wind lines behind it.
function drawGust(ctx, p, t) {
  const r = p.radius;
  const dir = Math.sign(p.vx) || 1;
  const glow = ctx.createRadialGradient(p.x, p.y, 4, p.x, p.y, r * 2.2);
  glow.addColorStop(0, 'rgba(220, 255, 240, 0.9)');
  glow.addColorStop(0.5, 'rgba(47, 212, 168, 0.5)');
  glow.addColorStop(1, 'rgba(14, 143, 107, 0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(p.x, p.y, r * 2.2, 0, TAU);
  ctx.fill();
  // jagged bolt: three zigzag paths across the gust
  for (let b = 0; b < 3; b += 1) {
    const y0 = p.y + (b - 1) * r * 0.45;
    ctx.strokeStyle = b === 1 ? '#ffffff' : '#7ff2c8';
    ctx.lineWidth = b === 1 ? 4 : 2.5;
    ctx.lineJoin = 'round';
    ctx.beginPath();
    let x = p.x - dir * r * 1.4;
    let y = y0;
    ctx.moveTo(x, y);
    for (let i = 1; i <= 5; i += 1) {
      x += dir * r * 0.55;
      y = y0 + Math.sin(t * 0.9 + i * 2.1 + b * 1.7) * r * 0.5;
      ctx.lineTo(x, y);
    }
    ctx.stroke();
  }
  // wind lines streaming back
  ctx.strokeStyle = 'rgba(200, 255, 233, 0.7)';
  ctx.lineWidth = 2;
  for (let i = 0; i < 3; i += 1) {
    const y = p.y + (i - 1) * r * 0.7;
    ctx.beginPath();
    ctx.moveTo(p.x - dir * r * 1.6, y);
    ctx.lineTo(p.x - dir * r * (2.6 + i * 0.5), y + Math.sin(t * 0.5 + i) * 6);
    ctx.stroke();
  }
}

// Boulder Roll (Boulder): a cluster of rolling stones — big cracked
// boulder up front, smaller stones trailing, dust kicking up.
function drawRockWave(ctx, p, t) {
  const r = p.radius;
  const dir = Math.sign(p.vx) || 1;
  const glow = ctx.createRadialGradient(p.x, p.y, 4, p.x, p.y, r * 1.8);
  glow.addColorStop(0, 'rgba(255, 233, 168, 0.55)');
  glow.addColorStop(0.5, 'rgba(201, 138, 58, 0.35)');
  glow.addColorStop(1, 'rgba(107, 74, 47, 0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(p.x, p.y, r * 1.8, 0, TAU);
  ctx.fill();
  // trailing stones
  for (let i = 2; i >= 1; i -= 1) {
    const sx = p.x - dir * i * r * 0.9;
    const sr = r * (0.55 - i * 0.12);
    ctx.fillStyle = '#8a6a44';
    ctx.beginPath();
    ctx.arc(sx, p.y + r * 0.25, sr, 0, TAU);
    ctx.fill();
    ctx.strokeStyle = '#4a3220';
    ctx.lineWidth = 2;
    ctx.stroke();
  }
  // main boulder: cracked stone ball, rotating with travel
  const rot = t * 0.25 * dir;
  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.rotate(rot);
  const bg = ctx.createRadialGradient(-r * 0.3, -r * 0.3, 4, 0, 0, r);
  bg.addColorStop(0, '#e8c98a');
  bg.addColorStop(0.6, '#a87c4a');
  bg.addColorStop(1, '#6b4a2f');
  ctx.fillStyle = bg;
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.95, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = '#4a3220';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(-r * 0.6, -r * 0.2);
  ctx.lineTo(-r * 0.1, r * 0.1);
  ctx.lineTo(r * 0.4, -r * 0.3);
  ctx.moveTo(-r * 0.1, r * 0.1);
  ctx.lineTo(0, r * 0.6);
  ctx.stroke();
  // amber rune dot
  ctx.fillStyle = '#ffb347';
  ctx.beginPath();
  ctx.arc(r * 0.1, -r * 0.35, r * 0.16, 0, TAU);
  ctx.fill();
  ctx.restore();
  // dust kicked up behind
  ctx.fillStyle = 'rgba(201, 163, 122, 0.6)';
  for (let i = 0; i < 4; i += 1) {
    ctx.beginPath();
    ctx.arc(p.x - dir * (r * 1.4 + i * 14), p.y + r * 0.7 - i * 3, 5 + i * 2, 0, TAU);
    ctx.fill();
  }
}

// --- HUD -------------------------------------------------------------------
function drawBar(ctx, x, y, w, h, frac, trailFrac, fillA, fillB, alignRight) {
  ctx.save();
  ctx.fillStyle = '#160a12';
  rr(ctx, x, y, w, h, 6);
  ctx.fill();
  ctx.strokeStyle = '#f5e9d0';
  ctx.lineWidth = 2.5;
  ctx.stroke();
  // trailing damage (white, lags behind)
  const tw = Math.max(0, w * trailFrac);
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  if (alignRight) rr(ctx, x + w - tw, y + 3, tw, h - 6, 4);
  else rr(ctx, x, y + 3, tw, h - 6, 4);
  ctx.fill();
  // current hp
  const cw = Math.max(0, w * frac);
  const g = ctx.createLinearGradient(x, y, x + w, y);
  if (alignRight) {
    g.addColorStop(0, fillB);
    g.addColorStop(1, fillA);
    rr(ctx, x + w - cw, y + 3, cw, h - 6, 4);
  } else {
    g.addColorStop(0, fillA);
    g.addColorStop(1, fillB);
    rr(ctx, x, y + 3, cw, h - 6, 4);
  }
  ctx.fillStyle = g;
  ctx.fill();
  // segments
  ctx.strokeStyle = 'rgba(22,10,18,0.55)';
  ctx.lineWidth = 2;
  for (let i = 1; i < 5; i += 1) {
    const sx = x + (w / 5) * i;
    ctx.beginPath();
    ctx.moveTo(sx, y + 2);
    ctx.lineTo(sx, y + h - 2);
    ctx.stroke();
  }
  ctx.restore();
}

function star(ctx, x, y, r, filled) {
  ctx.save();
  ctx.translate(x, y);
  ctx.beginPath();
  for (let k = 0; k < 5; k += 1) {
    const a = (k * TAU) / 5 - Math.PI / 2;
    ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    const ab = a + TAU / 10;
    ctx.lineTo(Math.cos(ab) * r * 0.45, Math.sin(ab) * r * 0.45);
  }
  ctx.closePath();
  ctx.fillStyle = filled ? '#ffd94d' : 'rgba(245,233,208,0.25)';
  ctx.fill();
  ctx.strokeStyle = '#160a08';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.restore();
}

// trailing-hp memory so the white bar lags behind real damage
const trailHp = new Map();

export function drawHUD(ctx, world) {
  const [f1, f2] = world.fighters;
  const barW = 520;
  const barY = 30;
  const barH = 32;
  for (const f of [f1, f2]) {
    const key = f.id;
    const shown = trailHp.get(key);
    const target = f.hp / f.maxHp;
    const next = shown === undefined ? target : shown + (target - shown) * 0.06;
    trailHp.set(key, next);
  }
  // HP bars
  drawBar(ctx, 40, barY, barW, barH, f1.hp / f1.maxHp, trailHp.get(f1.id), f1.def.bar[0], f1.def.bar[1], false);
  drawBar(ctx, 720, barY, barW, barH, f2.hp / f2.maxHp, trailHp.get(f2.id), f2.def.bar[0], f2.def.bar[1], true);
  // names + round pips — pips sit clear of each name, measured per name
  // so a long name (BOULDER) never collides with its pips (the old
  // fixed positions put a pip ON the B of BOULDER on the cover).
  ctx.font = '900 26px system-ui, sans-serif';
  const nameW1 = ctx.measureText(f1.name).width;
  const nameW2 = ctx.measureText(f2.name).width;
  textOutlined(ctx, f1.name, 42, 16, 26, f1.def.nameColor, '#160a08', 'left');
  textOutlined(ctx, f2.name, 1238, 16, 26, f2.def.nameColor, '#160a08', 'right');
  for (let i = 0; i < 2; i += 1) {
    star(ctx, 42 + nameW1 + 20 + i * 26, 16, 9, f1.wins > i);
    star(ctx, 1238 - nameW2 - 20 - i * 26, 16, 9, f2.wins > i);
  }
  // RAGE labels
  if (f1.rage) {
    const pulse = 0.7 + Math.sin(world.frame * 0.2) * 0.3;
    ctx.save();
    ctx.globalAlpha = pulse;
    textOutlined(ctx, 'RAGE', 42, 116, 20, '#ff5a3c', '#160a08', 'left');
    ctx.restore();
  }
  if (f2.rage) {
    const pulse = 0.7 + Math.sin(world.frame * 0.2) * 0.3;
    ctx.save();
    ctx.globalAlpha = pulse;
    textOutlined(ctx, 'RAGE', 1238, 116, 20, f2.def.nameColor, '#160a08', 'right');
    ctx.restore();
  }
  // timer
  ctx.save();
  ctx.fillStyle = '#160a12';
  ctx.beginPath();
  ctx.arc(640, 46, 40, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = '#f5e9d0';
  ctx.lineWidth = 3;
  ctx.stroke();
  textOutlined(ctx, String(Math.max(0, Math.ceil(world.timer / 60))), 640, 48, 32, '#ffffff', '#160a08');
  ctx.restore();
  textOutlined(ctx, `ROUND ${world.round}`, 640, 100, 16, '#f5e9d0', '#160a08');
  // Live frame data of P1's last move — visible in every fight shot,
  // not just training: the system's depth, shown as numbers.
  if (world.lastMove && world.phase === 'fight') {
    const lm = world.lastMove;
    const res = lm.result === 'WHIFF'
      ? 'WHIFF'
      : `${lm.result} ${lm.adv >= 0 ? '+' : ''}${lm.adv}f`;
    const line = `${lm.name} — ${lm.startup}f / ${lm.active}f / ${lm.recovery}f  •  ${lm.dmg} dmg  •  ${res}`;
    ctx.save();
    ctx.font = '700 15px system-ui, sans-serif';
    const tw = ctx.measureText(line).width;
    ctx.fillStyle = 'rgba(22,10,18,0.85)';
    rr(ctx, 640 - tw / 2 - 14, 112, tw + 28, 26, 8);
    ctx.fill();
    ctx.strokeStyle = '#ffd94d';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    textOutlined(ctx, line, 640, 125, 15, '#ffd94d', '#160a08');
    ctx.restore();
  }
  // Training mode: tag + live frame-data panel for P1's last move.
  if (world.mode === 'training') {
    textOutlined(ctx, 'TRAINING', 640, 122, 18, '#8ef2ff', '#160a08');
    const lm = world.lastMove;
    const line = lm
      ? (lm.result === 'WHIFF'
        ? `${lm.name} — ${lm.startup}f / ${lm.active}f / ${lm.recovery}f  •  ${lm.dmg} dmg  •  WHIFF`
        : `${lm.name} — ${lm.startup}f / ${lm.active}f / ${lm.recovery}f  •  ${lm.dmg} dmg  •  ${lm.result} ${lm.adv >= 0 ? '+' : ''}${lm.adv}f`)
      : 'Throw a move — frame data shows here';
    ctx.save();
    ctx.fillStyle = 'rgba(22,10,18,0.85)';
    rr(ctx, 40, 648, 600, 40, 10);
    ctx.fill();
    ctx.strokeStyle = '#f5e9d0';
    ctx.lineWidth = 2;
    ctx.stroke();
    textOutlined(ctx, line, 340, 669, 18, '#ffd94d', '#160a08');
    ctx.restore();
  }
  // Surge meters
  const mY = barY + barH + 8;
  const mH = 11;
  for (const [f, x, alignRight] of [[f1, 40, false], [f2, 720, true]]) {
    const frac = f.meter / CFG.MAX_METER;
    ctx.save();
    ctx.fillStyle = 'rgba(22,10,18,0.8)';
    rr(ctx, x, mY, barW, mH, 5);
    ctx.fill();
    const mw = barW * frac;
    const mg = ctx.createLinearGradient(x, 0, x + barW, 0);
    mg.addColorStop(0, f.def.meter[0]);
    mg.addColorStop(1, f.def.meter[1]);
    ctx.fillStyle = mg;
    if (mw > 0) {
      if (alignRight) rr(ctx, x + barW - mw, mY + 1, mw, mH - 2, 4);
      else rr(ctx, x, mY + 1, mw, mH - 2, 4);
      ctx.fill();
    }
    if (frac >= 1) {
      ctx.globalAlpha = 0.6 + Math.sin(world.frame * 0.25) * 0.4;
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2;
      rr(ctx, x - 2, mY - 2, barW + 4, mH + 4, 6);
      ctx.stroke();
      ctx.globalAlpha = 1;
    }
    ctx.restore();
  }
  textOutlined(ctx, 'SURGE', 42, mY + 24, 12, f1.def.nameColor, '#160a08', 'left');
  textOutlined(ctx, 'SURGE', 1238, mY + 24, 12, f2.def.nameColor, '#160a08', 'right');
  // Combo counter
  if (world.comboShowT > 0 && world.comboShow >= 2) {
    const att = world.comboAttacker === 0 ? f1 : f2;
    const cx = world.comboAttacker === 0 ? 300 : 980;
    const scale = 1 + Math.sin(world.comboShowT * 0.3) * 0.06;
    ctx.save();
    ctx.translate(cx, 128);
    ctx.scale(scale, scale);
    textOutlined(ctx, `HITS x${world.comboShow}`, 0, 0, 34, '#ffd94d', '#160a08');
    ctx.restore();
  }
  // COUNTER! banner
  if (world.counterT > 0) {
    const k = 1 - world.counterT / 55;
    const scale = k < 0.15 ? 1.3 - k : 1;
    ctx.save();
    ctx.translate(640, 168);
    ctx.scale(scale, scale);
    ctx.globalAlpha = world.counterT < 12 ? world.counterT / 12 : 1;
    textOutlined(ctx, 'COUNTER!', 0, 0, 56, '#ffd94d', '#160a08');
    ctx.restore();
  }
  // Round / KO banner
  if (world.banner) {
    const b = world.banner;
    const k = b.t / b.dur;
    const a = k < 0.1 ? k / 0.1 : k > 0.8 ? (1 - k) / 0.2 : 1;
    ctx.save();
    ctx.globalAlpha = Math.max(0, Math.min(1, a));
    const big = b.text.includes('K.O.') ? 92 : 64;
    textOutlined(ctx, b.text, 640, 300, big, b.text.includes('K.O.') ? '#ff5a3c' : '#ffd94d', '#160a08');
    if (b.sub) textOutlined(ctx, b.sub, 640, 352, 34, '#ffffff', '#160a08');
    ctx.restore();
  }
  if (world.phase === 'fight' && world.timeUp) {
    textOutlined(ctx, 'TIME UP', 640, 300, 72, '#ffffff', '#160a08');
  }
}

// --- screens ---------------------------------------------------------------
// --- character select -----------------------------------------------------
// Four portrait cards, one per roster fighter. A fake idle fighter is
// drawn inside each portrait window; the picking side's card is tagged
// P1/P2, taken picks show a CPU tag, and the cursor card is outlined.
export function drawSelect(ctx, world) {
  const t = world.frame;

  // Dim the stage (drawn underneath by drawWorld) instead of hiding
  // it: the select screen sits in the sunset shrine, not on flat
  // black, so the sheet reads as one world.
  ctx.fillStyle = 'rgba(15, 9, 8, 0.82)';
  ctx.fillRect(0, 0, 1280, 720);

  // header: game title, then the pick prompt
  textOutlined(ctx, 'EMBER vs FROST — TWIN DUEL', 640, 26, 22, '#ffb347', '#160a08', 'center');
  textOutlined(ctx, 'CHOOSE YOUR FIGHTER', 640, 62, 40, '#ffd94d', '#160a08', 'center');
  const picking = world.selPicking === 1 ? 'PLAYER 1 — CHOOSE' : 'PLAYER 2 — CHOOSE';
  ctx.font = 'bold 22px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillStyle = '#f2e6d0';
  ctx.fillText(picking, 640, 104);

  // sub-line
  ctx.font = 'bold 14px system-ui, sans-serif';
  ctx.fillStyle = '#b8a888';
  ctx.fillText('Arrow keys / A D to move  •  Enter to confirm  •  click a card', 640, 134);

  const fakeBase = {
    y: 0, facing: 1, state: 'idle', moveKey: null, moveT: 0, crouch: false,
    airborne: false, rage: false, flash: 0, walkPhase: 0,
  };
  for (let i = 0; i < ROSTER.length; i += 1) {
    const id = ROSTER[i];
    const def = FIGHTER_DEFS[id];
    const c = SELECT_CARDS[i];
    const isCursor = i === world.selCursor;
    const isP1 = world.selP1 === id;
    const isP2 = world.selP2 === id;
    const isTaken = isP1 || isP2;

    // card body
    ctx.fillStyle = isCursor ? '#3a2418' : '#241a16';
    ctx.strokeStyle = isCursor ? def.nameColor : '#4a3a2e';
    ctx.lineWidth = isCursor ? 5 : 2.5;
    rr(ctx, c.x, c.y, c.w, c.h, 12);
    ctx.fill();
    ctx.stroke();

    // portrait window
    const pw = c.w - 24;
    const px = c.x + 12;
    const py = c.y + 12;
    const ph = 208;
    const pg = ctx.createLinearGradient(0, py, 0, py + ph);
    pg.addColorStop(0, '#3a2a20');
    pg.addColorStop(1, '#17100d');
    ctx.fillStyle = pg;
    rr(ctx, px, py, pw, ph, 8);
    ctx.fill();
    // portrait: scaled idle fighter. Scale 0.5 with the anchor nudged
    // left keeps the tallest fighter (Boulder + horns, 376 units) and
    // the longest weapon fully inside the 248x208 window.
    const scale = 0.5;
    const fake = {
      ...fakeBase,
      id,
      def,
      x: 0,
      y: 0,
      height: def.height,
      width: def.width,
      idleSeed: { ember: 0, frost: 2.1, gale: 1.2, boulder: 3.0 }[id] || 1.7,
    };
    ctx.save();
    ctx.beginPath();
    ctx.rect(px, py, pw, ph);
    ctx.clip();
    ctx.translate(px + pw / 2 - 14, py + ph - 6);
    ctx.scale(scale, scale);
    drawFighter(ctx, fake, t);
    ctx.restore();
    ctx.strokeStyle = '#4a3a2e';
    ctx.lineWidth = 2;
    rr(ctx, px, py, pw, ph, 8);
    ctx.stroke();

    // name / weapon / tagline
    textOutlined(ctx, def.name, c.x + c.w / 2, c.y + 252, 26, def.nameColor, '#160a08', 'center');
    ctx.font = 'bold 15px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#f2e6d0';
    ctx.fillText(def.weapon, c.x + c.w / 2, c.y + 280);
    ctx.font = '13px system-ui, sans-serif';
    ctx.fillStyle = '#b8a888';
    ctx.fillText(def.tagline, c.x + c.w / 2, c.y + 302);

    // stat bars SPD / PWR / RNG (1–5)
    const stats = [['SPD', def.stats.spd], ['PWR', def.stats.pwr], ['RNG', def.stats.rng]];
    for (let s = 0; s < stats.length; s += 1) {
      const [label, val] = stats[s];
      const sy = c.y + 322 + s * 18;
      ctx.font = 'bold 11px system-ui, sans-serif';
      ctx.textAlign = 'left';
      ctx.fillStyle = '#b8a888';
      ctx.fillText(label, c.x + 16, sy);
      ctx.fillStyle = '#3a2a20';
      ctx.fillRect(c.x + 56, sy - 9, 190, 9);
      ctx.fillStyle = def.nameColor;
      ctx.fillRect(c.x + 56, sy - 9, 190 * (val / 5), 9);
    }

    // tags
    if (isP1) {
      ctx.fillStyle = def.nameColor;
      rr(ctx, c.x + 10, c.y + 12, 44, 26, 6);
      ctx.fill();
      ctx.fillStyle = '#160a08';
      ctx.font = 'bold 15px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('P1', c.x + 32, c.y + 31);
    }
    if (isP2) {
      ctx.fillStyle = def.nameColor;
      rr(ctx, c.x + c.w - 54, c.y + 12, 44, 26, 6);
      ctx.fill();
      ctx.fillStyle = '#160a08';
      ctx.font = 'bold 15px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(world.mode === 'cpu' ? 'CPU' : 'P2', c.x + c.w - 32, c.y + 31);
    }
    if (isTaken) {
      ctx.fillStyle = 'rgba(16, 10, 8, 0.35)';
      rr(ctx, px, py, pw, ph, 8);
      ctx.fill();
    }
  }

  // mode row: the three modes stay visible on the select screen, so
  // the contact sheet still shows VS CPU / TRAINING / 2P LOCAL and
  // the training frame-data line (the v4.3 title's depth line).
  const modes = [
    ['cpu', 'VS CPU'],
    ['training', 'TRAINING'],
    ['2p', '2P LOCAL'],
  ];
  const pillW = 150;
  const pillH = 30;
  const pillGap = 12;
  const pillY = 590;
  const trainText = 'TRAINING: live frame data';
  const pillsW = modes.length * pillW + (modes.length - 1) * pillGap;
  let px = (1280 - pillsW - 16 - 200) / 2;
  for (const [key, label] of modes) {
    const active = world.mode === key;
    ctx.save();
    ctx.fillStyle = active ? '#ffc233' : 'rgba(22, 10, 18, 0.85)';
    rr(ctx, px, pillY, pillW, pillH, 9);
    ctx.fill();
    ctx.strokeStyle = active ? '#fff3c4' : '#f5e9d0';
    ctx.lineWidth = 2;
    ctx.stroke();
    textOutlined(ctx, label, px + pillW / 2, pillY + pillH / 2 + 1, 16, active ? '#160a08' : '#f5e9d0', active ? '#ffc233' : '#160a08');
    ctx.restore();
    px += pillW + pillGap;
  }
  ctx.font = 'bold 15px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillStyle = '#e8d5f2';
  ctx.fillText(trainText, px + 4, pillY + pillH / 2 + 1);

  // footer: controls summary
  ctx.font = 'bold 17px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillStyle = '#f2e6d0';
  ctx.fillText('P1: A/D move  •  W jump  •  S crouch  •  F jab  •  G heavy  •  H Surge', 640, 642);
  ctx.fillText('P2: Arrows  •  , jab  •  . heavy  •  / Surge  •  P pause  •  M mute', 640, 670);
}

export function drawTitle(ctx, world, t) {
  const [f1, f2] = world.fighters;
  // fighters posing at the sides
  drawFighter(ctx, f1, t);
  drawFighter(ctx, f2, t);
  ctx.save();
  ctx.fillStyle = 'rgba(22, 8, 24, 0.32)';
  ctx.fillRect(0, 0, CFG.W, CFG.H);
  ctx.restore();

  textOutlined(ctx, 'EMBER vs FROST', 640, 108, 92, '#ffb347', '#160a08');
  textOutlined(ctx, '— TWIN DUEL —', 640, 168, 30, '#f5e9d0', '#160a08');
  textOutlined(ctx, 'Best of 3 — first to 2 rounds', 640, 206, 22, '#ffd94d', '#160a08');

  // mode buttons
  const sel = world.mode;
  for (const [key, r, label, active] of [
    ['vsCpu', TITLE_BTNS.vsCpu, 'VS CPU', sel === 'cpu'],
    ['training', TITLE_BTNS.training, 'TRAINING', sel === 'training'],
    ['local', TITLE_BTNS.local, '2P LOCAL', sel === '2p'],
  ]) {
    ctx.save();
    ctx.fillStyle = active ? '#ffc233' : 'rgba(22,10,18,0.85)';
    rr(ctx, r.x, r.y, r.w, r.h, 12);
    ctx.fill();
    ctx.strokeStyle = active ? '#fff3c4' : '#f5e9d0';
    ctx.lineWidth = 3;
    ctx.stroke();
    textOutlined(ctx, label, r.x + r.w / 2, r.y + r.h / 2 + 1, 28, active ? '#160a08' : '#f5e9d0', active ? '#ffc233' : '#160a08');
    ctx.restore();
  }

  // controls, two columns
  const rows1 = [
    ['A / D', 'Move'], ['W', 'Jump'], ['S', 'Crouch / low block'],
    ['F', 'Jab'], ['G', 'Heavy'], ['H', 'Surge (full meter)'],
    ['Shift / double-tap', 'Dash'],
  ];
  const rows2 = [
    ['← / →', 'Move'], ['↑', 'Jump'], ['↓', 'Crouch / low block'],
    [',', 'Jab'], ['.', 'Heavy'], ['/', 'Surge (full meter)'],
    ['double-tap ← / →', 'Dash'],
  ];
  ctx.font = '700 21px system-ui, sans-serif';
  ctx.textBaseline = 'middle';
  rows1.forEach(([k, a], i) => {
    const y = 372 + i * 30;
    ctx.textAlign = 'right';
    ctx.fillStyle = '#ffd94d';
    ctx.fillText(k, 470, y);
    ctx.textAlign = 'left';
    ctx.fillStyle = '#f5e9d0';
    ctx.fillText('— ' + a, 482, y);
  });
  rows2.forEach(([k, a], i) => {
    const y = 372 + i * 30;
    ctx.textAlign = 'right';
    ctx.fillStyle = '#8ef2ff';
    ctx.fillText(k, 800, y);
    ctx.textAlign = 'left';
    ctx.fillStyle = '#f5e9d0';
    ctx.fillText('— ' + a, 812, y);
  });
  textOutlined(ctx, 'P1 — EMBER', 380, 340, 24, '#ffb347', '#160a08', 'left');
  textOutlined(ctx, 'P2 — FROST', 900, 340, 24, '#8ef2ff', '#160a08', 'left');
  textOutlined(ctx, 'Hold AWAY from your rival to block — crouch to block low kicks', 640, 588, 20, '#ffd94d', '#160a08');
  textOutlined(ctx, 'Air attacks: jump + jab / heavy  •  Counter-hits +25%  •  Rage below 25% HP  •  Chip damage on block  •  TRAINING: live frame data', 640, 614, 15, '#e8d5f2', '#160a08');

  // start button
  const r = TITLE_BTNS.start;
  ctx.save();
  ctx.fillStyle = '#ff5a2a';
  rr(ctx, r.x, r.y, r.w, r.h, 14);
  ctx.fill();
  ctx.strokeStyle = '#ffe9a8';
  ctx.lineWidth = 3;
  ctx.stroke();
  textOutlined(ctx, 'SELECT FIGHTER', r.x + r.w / 2, r.y + r.h / 2 + 1, 30, '#ffffff', '#160a08');
  ctx.restore();
}

export function drawEnd(ctx, world, t) {
  // Dark backing pill so MATCH END stays readable over drifting clouds.
  ctx.save();
  ctx.fillStyle = 'rgba(22,10,18,0.85)';
  rr(ctx, 520, 94, 240, 40, 12);
  ctx.fill();
  ctx.strokeStyle = '#f5e9d0';
  ctx.lineWidth = 2;
  ctx.stroke();
  textOutlined(ctx, 'MATCH END', 640, 114, 26, '#f5e9d0', '#160a08');
  ctx.restore();
  const w = world.winner;
  const wName = w ? w.name : 'EMBER';
  textOutlined(ctx, `${wName} WINS`, 640, 195, 96, '#ffb347', '#160a08');
  // score plate
  ctx.save();
  ctx.fillStyle = 'rgba(22,10,18,0.88)';
  rr(ctx, 480, 258, 320, 58, 12);
  ctx.fill();
  ctx.strokeStyle = '#f5e9d0';
  ctx.lineWidth = 2;
  ctx.stroke();
  textOutlined(ctx, `Rounds ${world.roundWins[0]} — ${world.roundWins[1]}`, 640, 288, 30, '#ffffff', '#160a08');
  ctx.restore();
  if (world.perfect) {
    textOutlined(ctx, 'PERFECT!', 640, 340, 30, '#ffd94d', '#160a08');
    textOutlined(ctx, 'Press Enter to fight again', 640, 372, 20, '#f5e9d0', '#160a08');
  } else {
    textOutlined(ctx, 'Press Enter to fight again', 640, 372, 20, '#f5e9d0', '#160a08');
  }
  const r = END_BTNS.again;
  ctx.save();
  ctx.fillStyle = '#ff5a2a';
  rr(ctx, r.x, r.y, r.w, r.h, 14);
  ctx.fill();
  ctx.strokeStyle = '#ffe9a8';
  ctx.lineWidth = 3;
  ctx.stroke();
  textOutlined(ctx, 'FIGHT AGAIN', r.x + r.w / 2, r.y + r.h / 2 + 1, 28, '#ffffff', '#160a08');
  ctx.restore();
}

// --- orchestration -----------------------------------------------------------
export function drawWorld(ctx, world, t) {
  const fx = world.fx;
  const off = fx.shakeOffset();
  ctx.save();
  ctx.translate(off.x, off.y);
  // Close-up zoom for the cover shot: fighters fill the frame.
  // HUD is drawn outside this transform, so it stays screen-sized.
  if (world.zoom) {
    const z = world.zoom;
    const cx = world.zoomCX || 715;
    const cy = world.zoomCY || 500;
    ctx.translate(cx, cy);
    ctx.scale(z, z);
    ctx.translate(-cx, -cy);
  }
  drawStage(ctx, t);
  // speed lines + dash ghosts, under the fighters
  fx.drawBack(ctx, (g) => {
    const ghostDef = FIGHTER_DEFS[g.kind] || CFG.EMBER;
    const fake = {
      id: g.kind, def: ghostDef,
      x: g.x, y: g.y, facing: g.facing, state: g.state,
      moveKey: g.moveKey, moveT: g.moveT, crouch: g.crouch,
      airborne: g.airborne, rage: false, flash: 0,
      idleSeed: { ember: 0, frost: 2.1, gale: 1.2, boulder: 3.0 }[g.kind] || 1.7,
      walkPhase: 0, height: ghostDef.height,
      width: ghostDef.width,
    };
    drawFighter(ctx, fake, t, 0.25 * (1 - g.t / g.dur));
  });
  // fighters
  for (const f of world.fighters) drawFighter(ctx, f, t);
  // projectiles fly between the fighters (kind is the owner's fighter id)
  for (const p of world.projectiles) {
    if (p.kind === 'ember') drawFireball(ctx, p, t);
    else if (p.kind === 'frost') drawIceWave(ctx, p, t);
    else if (p.kind === 'gale') drawGust(ctx, p, t);
    else drawRockWave(ctx, p, t);
  }
  // impact rings, particles, floating numbers
  fx.drawFront(ctx);
  // Cover only: redraw the attacker's weapon OVER the impact burst.
  // The front FX layer above is drawn on top of the fighters, so in
  // the cover the burst swallowed the blade at the contact point and
  // the slash read as a confetti ball. The re-draw uses the exact
  // same pose and transform as the fighter's own draw function, so
  // the weapon lands pixel-identical — just on top of the burst,
  // crossing the defender's chest. Live play is untouched (the flag
  // is only set by the cover staging in shots.js). The weapon and
  // shoulder geometry dispatch on the attacker's id: Gale's scythe
  // (shoY -279, arm 74, blade 140, same as drawGale) vs Ember's
  // katana (shoY -268, arm 78, blade 150, same as drawEmber).
  if (world.bladeOver) {
    const f1 = world.fighters[0];
    const p = poseFor(f1, t);
    ctx.save();
    ctx.translate(f1.x, f1.y);
    ctx.scale(f1.facing, 1);
    ctx.rotate(p.lean * 0.35);
    ctx.translate(0, p.bob * 0.4);
    if (f1.id === 'gale') {
      const shoY = -279 + p.drop;
      const handF = handPos({ x: 14, y: shoY + 10 }, p.armF, 74);
      drawScythe(ctx, handF.x, handF.y, p.weapon, 140, t);
    } else {
      const shoY = -268 + p.drop;
      const handF = handPos({ x: 14, y: shoY + 10 }, p.armF, 78);
      drawKatana(ctx, handF.x, handF.y, p.weapon, 150, t);
    }
    ctx.restore();
  }
  ctx.restore();

  if (world.phase === 'select') {
    drawSelect(ctx, world);
  } else if (world.phase === 'title') {
    drawTitle(ctx, world, t);
  } else {
    drawHUD(ctx, world);
    if (world.phase === 'matchEnd') drawEnd(ctx, world, t);
    if (world.paused) {
      ctx.save();
      ctx.fillStyle = 'rgba(10,4,12,0.6)';
      ctx.fillRect(0, 0, CFG.W, CFG.H);
      textOutlined(ctx, 'PAUSED', 640, 320, 64, '#ffffff', '#160a08');
      textOutlined(ctx, 'P / Esc to resume', 640, 380, 22, '#f5e9d0', '#160a08');
      ctx.restore();
    }
  }
}
