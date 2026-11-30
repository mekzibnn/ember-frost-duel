// Render: detailed fighter art, stage orchestration, projectiles,
// HUD, title and end screens. The fighter art is the v3 leap:
// layered shaded costumes, visible eyes, gripping hands, detailed
// weapons, dynamic poses — no more stick figures.

import { CFG } from './config.js';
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
  else drawHammer(ctx, 0, 0, 0, 150, t);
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
    grad.addColorStop(0, f.id === 'ember' ? '#fff3c4' : '#c8f1ff');
    grad.addColorStop(1, f.id === 'ember' ? '#ff7a2a' : '#5fb8f2');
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
  else drawFrost(ctx, f, t, p, alpha === undefined ? 1 : alpha);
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
  drawBar(ctx, 40, barY, barW, barH, f1.hp / f1.maxHp, trailHp.get('ember'), '#ff2a1e', '#ffb347', false);
  drawBar(ctx, 720, barY, barW, barH, f2.hp / f2.maxHp, trailHp.get('frost'), '#1d6fb8', '#8ef2ff', true);
  // names + round pips
  textOutlined(ctx, 'EMBER', 42, 16, 26, '#ffb347', '#160a08', 'left');
  textOutlined(ctx, 'FROST', 1238, 16, 26, '#8ef2ff', '#160a08', 'right');
  for (let i = 0; i < 2; i += 1) {
    star(ctx, 150 + i * 26, 16, 9, f1.wins > i);
    star(ctx, 1130 - i * 26, 16, 9, f2.wins > i);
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
    textOutlined(ctx, 'RAGE', 1238, 116, 20, '#7fd4ff', '#160a08', 'right');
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
    if (f.id === 'ember') {
      mg.addColorStop(0, '#ff7a2a');
      mg.addColorStop(1, '#ffd94d');
    } else {
      mg.addColorStop(0, '#5fb8f2');
      mg.addColorStop(1, '#c8f1ff');
    }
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
  textOutlined(ctx, 'SURGE', 42, mY + 24, 12, '#ffd94d', '#160a08', 'left');
  textOutlined(ctx, 'SURGE', 1238, mY + 24, 12, '#8ef2ff', '#160a08', 'right');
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
  textOutlined(ctx, 'START FIGHT', r.x + r.w / 2, r.y + r.h / 2 + 1, 30, '#ffffff', '#160a08');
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
    const fake = {
      id: g.kind, def: g.kind === 'ember' ? CFG.EMBER : CFG.FROST,
      x: g.x, y: g.y, facing: g.facing, state: g.state,
      moveKey: g.moveKey, moveT: g.moveT, crouch: g.crouch,
      airborne: g.airborne, rage: false, flash: 0, idleSeed: 0,
      walkPhase: 0, height: g.kind === 'ember' ? 298 : 342,
      width: g.kind === 'ember' ? 92 : 128,
    };
    drawFighter(ctx, fake, t, 0.25 * (1 - g.t / g.dur));
  });
  // fighters
  for (const f of world.fighters) drawFighter(ctx, f, t);
  // projectiles fly between the fighters
  for (const p of world.projectiles) {
    if (p.kind === 'ember') drawFireball(ctx, p, t);
    else drawIceWave(ctx, p, t);
  }
  // impact rings, particles, floating numbers
  fx.drawFront(ctx);
  // Cover only: redraw Ember's katana OVER the impact burst. The front
  // FX layer above is drawn on top of the fighters, so in the cover the
  // burst swallowed the blade at the contact point and the slash read as
  // a confetti ball. The re-draw uses the exact same pose and transform
  // as drawEmber, so the blade lands pixel-identical — just on top of
  // the burst, crossing Frost's chest. Live play is untouched (the flag
  // is only set by the cover staging in shots.js).
  if (world.bladeOver) {
    const f1 = world.fighters[0];
    const p = poseFor(f1, t);
    ctx.save();
    ctx.translate(f1.x, f1.y);
    ctx.scale(f1.facing, 1);
    ctx.rotate(p.lean * 0.35);
    ctx.translate(0, p.bob * 0.4);
    const shoY = -268 + p.drop;
    const handF = handPos({ x: 14, y: shoY + 10 }, p.armF, 78);
    drawKatana(ctx, handF.x, handF.y, p.weapon, 150, t);
    ctx.restore();
  }
  ctx.restore();

  if (world.phase === 'title') {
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
