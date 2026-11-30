// Stage: Sunset Shrine, drawn in layers. Pure function of time `t`
// (frame count), so staged screenshots are deterministic.
// Layers: sky -> sun -> clouds -> birds -> far mountains -> near
// mountains -> pagoda/torii/lanterns/sakura -> torches -> floor ->
// foreground grass and rocks. Petals drift in the air.

import { CFG } from './config.js';
import { RNG } from './random.js';

const S = CFG.STAGE;

function cloud(ctx, x, y, s, alpha) {
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.fillStyle = '#e8c8e8';
  ctx.beginPath();
  ctx.arc(x, y, 26 * s, 0, Math.PI * 2);
  ctx.arc(x + 24 * s, y + 4 * s, 20 * s, 0, Math.PI * 2);
  ctx.arc(x - 24 * s, y + 6 * s, 18 * s, 0, Math.PI * 2);
  ctx.arc(x + 6 * s, y - 14 * s, 18 * s, 0, Math.PI * 2);
  ctx.fill();
  // shaded underside
  ctx.globalAlpha = alpha * 0.55;
  ctx.fillStyle = '#8a5a9a';
  ctx.beginPath();
  ctx.ellipse(x, y + 14 * s, 34 * s, 10 * s, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function mountain(ctx, x, y, w, h, color, snow) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(x - w / 2, y);
  ctx.lineTo(x, y - h);
  ctx.lineTo(x + w / 2, y);
  ctx.closePath();
  ctx.fill();
  if (snow) {
    ctx.fillStyle = S.farSnow;
    ctx.beginPath();
    ctx.moveTo(x - w * 0.16, y - h * 0.8);
    ctx.lineTo(x, y - h);
    ctx.lineTo(x + w * 0.16, y - h * 0.8);
    ctx.lineTo(x + w * 0.07, y - h * 0.55);
    ctx.lineTo(x, y - h * 0.62);
    ctx.lineTo(x - w * 0.07, y - h * 0.55);
    ctx.closePath();
    ctx.fill();
  }
}

function torii(ctx, x, y, s) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(s, s);
  ctx.fillStyle = S.torii;
  // pillars
  ctx.fillRect(-34, -120, 12, 120);
  ctx.fillRect(22, -120, 12, 120);
  // top lintel (curved)
  ctx.beginPath();
  ctx.moveTo(-58, -128);
  ctx.quadraticCurveTo(0, -148, 58, -128);
  ctx.lineTo(58, -112);
  ctx.quadraticCurveTo(0, -130, -58, -112);
  ctx.closePath();
  ctx.fill();
  // second lintel
  ctx.fillRect(-46, -96, 92, 10);
  // center plaque
  ctx.fillStyle = '#7a150c';
  ctx.fillRect(-8, -96, 16, 26);
  // stone base
  ctx.fillStyle = '#4a4a52';
  ctx.fillRect(-40, -4, 80, 8);
  ctx.restore();
}

function pagoda(ctx, x, y, s) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(s, s);
  ctx.fillStyle = S.pagoda;
  // body tiers
  ctx.fillRect(-26, -150, 52, 150);
  const tiers = [
    { w: 150, y: -150 },
    { w: 120, y: -105 },
    { w: 92, y: -60 },
  ];
  for (const t of tiers) {
    ctx.beginPath();
    ctx.moveTo(-t.w / 2, t.y);
    ctx.quadraticCurveTo(0, t.y - 16, t.w / 2, t.y);
    ctx.lineTo(t.w / 2 - 8, t.y + 12);
    ctx.lineTo(-t.w / 2 + 8, t.y + 12);
    ctx.closePath();
    ctx.fill();
  }
  // spire
  ctx.fillRect(-3, -196, 6, 48);
  ctx.beginPath();
  ctx.arc(0, -198, 7, 0, Math.PI * 2);
  ctx.fill();
  // lit windows
  ctx.fillStyle = '#ffb347';
  for (let i = 0; i < 3; i += 1) {
    ctx.fillRect(-14 + i * 12, -138 + i * 0, 7, 10);
  }
  ctx.restore();
}

function stoneLantern(ctx, x, y, s, flame) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(s, s);
  ctx.fillStyle = S.lantern;
  ctx.fillRect(-16, -6, 32, 8); // base
  ctx.fillRect(-6, -52, 12, 46); // pillar
  ctx.fillRect(-20, -66, 40, 12); // firebox
  ctx.beginPath();
  ctx.moveTo(-24, -66);
  ctx.lineTo(0, -84);
  ctx.lineTo(24, -66);
  ctx.closePath();
  ctx.fill();
  ctx.fillRect(-4, -92, 8, 10); // top
  // flame glow inside firebox
  if (flame) {
    ctx.fillStyle = '#ffcf5e';
    ctx.beginPath();
    ctx.ellipse(0, -60, 5, 7, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function sakuraTree(ctx, x, y, s, t) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(s, s);
  // trunk
  ctx.strokeStyle = '#4a2c22';
  ctx.lineWidth = 14;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.quadraticCurveTo(6, -70, -8, -140);
  ctx.stroke();
  ctx.lineWidth = 8;
  ctx.beginPath();
  ctx.moveTo(-4, -90);
  ctx.quadraticCurveTo(-40, -120, -64, -150);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(-2, -100);
  ctx.quadraticCurveTo(34, -130, 56, -158);
  ctx.stroke();
  // canopy: clustered pink blobs with darker undersides
  const blobs = [
    [-58, -168, 42], [0, -196, 52], [58, -172, 44],
    [-28, -140, 38], [30, -142, 40], [-6, -168, 46],
  ];
  for (const [bx, by, br] of blobs) {
    ctx.fillStyle = '#e87ab0';
    ctx.beginPath();
    ctx.arc(bx, by + 8, br, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = S.sakura;
    ctx.beginPath();
    ctx.arc(bx, by, br, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffd7ea';
    ctx.beginPath();
    ctx.arc(bx - br * 0.25, by - br * 0.3, br * 0.45, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function torch(ctx, x, y, t, s) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(s || 1, s || 1);
  ctx.fillStyle = '#3a2413';
  ctx.fillRect(-5, -70, 10, 70);
  ctx.fillStyle = '#6b4a2f';
  ctx.fillRect(-9, -78, 18, 12);
  // flame: flickering teardrop
  const fl = 1 + Math.sin(t * 0.35 + x) * 0.14 + Math.sin(t * 0.9 + x * 2) * 0.07;
  const grad = ctx.createRadialGradient(0, -92, 2, 0, -92, 34);
  grad.addColorStop(0, 'rgba(255, 220, 120, 0.9)');
  grad.addColorStop(0.5, 'rgba(255, 140, 50, 0.55)');
  grad.addColorStop(1, 'rgba(255, 90, 20, 0)');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(0, -92, 34, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ff8a2a';
  ctx.beginPath();
  ctx.moveTo(0, -118 * fl);
  ctx.quadraticCurveTo(12, -96, 6, -78);
  ctx.quadraticCurveTo(0, -72, -6, -78);
  ctx.quadraticCurveTo(-12, -96, 0, -118 * fl);
  ctx.fill();
  ctx.fillStyle = '#ffe9a8';
  ctx.beginPath();
  ctx.moveTo(0, -108 * fl);
  ctx.quadraticCurveTo(7, -92, 3, -80);
  ctx.quadraticCurveTo(0, -76, -3, -80);
  ctx.quadraticCurveTo(-7, -92, 0, -108 * fl);
  ctx.fill();
  ctx.restore();
}

export function drawStage(ctx, t) {
  const W = CFG.W;
  const H = CFG.H;
  const G = CFG.GROUND;

  // --- sky ---
  const sky = ctx.createLinearGradient(0, 0, 0, G);
  sky.addColorStop(0, S.skyTop);
  sky.addColorStop(0.45, S.skyMid);
  sky.addColorStop(0.85, S.skyLow);
  sky.addColorStop(1, '#ff9a4d');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, W, G + 4);

  // --- sun + god rays ---
  const sunX = 640;
  const sunY = 330;
  const glow = ctx.createRadialGradient(sunX, sunY, 10, sunX, sunY, 260);
  glow.addColorStop(0, 'rgba(255, 243, 176, 0.95)');
  glow.addColorStop(0.35, 'rgba(255, 154, 60, 0.55)');
  glow.addColorStop(1, 'rgba(255, 154, 60, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(sunX - 260, sunY - 260, 520, 520);
  ctx.save();
  ctx.translate(sunX, sunY);
  ctx.rotate(Math.sin(t * 0.01) * 0.03);
  ctx.fillStyle = 'rgba(255, 220, 140, 0.09)';
  for (let i = 0; i < 9; i += 1) {
    const a = (i / 9) * Math.PI * 2;
    ctx.save();
    ctx.rotate(a);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(300, -16);
    ctx.lineTo(300, 16);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }
  ctx.restore();
  ctx.fillStyle = S.sunCore;
  ctx.beginPath();
  ctx.arc(sunX, sunY, 62, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#fffbe0';
  ctx.beginPath();
  ctx.arc(sunX, sunY, 46, 0, Math.PI * 2);
  ctx.fill();

  // --- clouds (puffy, drifting slowly) ---
  const clouds = [
    { x: 150, y: 92, s: 1.15, v: 0.06 },
    { x: 480, y: 150, s: 0.9, v: 0.045 },
    { x: 830, y: 96, s: 1.3, v: 0.07 },
    { x: 1120, y: 170, s: 0.85, v: 0.05 },
    { x: 660, y: 60, s: 0.7, v: 0.055 },
  ];
  for (const c of clouds) {
    const cx = ((c.x + t * c.v) % (W + 260)) - 130;
    cloud(ctx, cx, c.y, c.s, 0.5);
  }

  // --- birds ---
  ctx.strokeStyle = '#2a1030';
  ctx.lineWidth = 2.5;
  ctx.lineCap = 'round';
  for (let i = 0; i < 5; i += 1) {
    const bx = ((i * 317 + t * (0.5 + i * 0.08)) % (W + 120)) - 60;
    const by = 84 + i * 34 + Math.sin(t * 0.05 + i * 2.2) * 9;
    const flap = Math.sin(t * 0.3 + i * 1.7) * 5;
    ctx.beginPath();
    ctx.moveTo(bx - 11, by - flap);
    ctx.quadraticCurveTo(bx, by + 4, bx, by);
    ctx.quadraticCurveTo(bx, by + 4, bx + 11, by - flap);
    ctx.stroke();
  }

  // --- far mountains (snow-capped) ---
  mountain(ctx, 210, G - 58, 560, 210, S.farMountain, true);
  mountain(ctx, 640, G - 58, 640, 220, S.farMountain, true);
  mountain(ctx, 1080, G - 58, 560, 200, S.farMountain, true);
  // --- near mountains ---
  mountain(ctx, 60, G - 40, 420, 150, S.nearMountain, false);
  mountain(ctx, 430, G - 40, 480, 180, S.nearMountain, false);
  mountain(ctx, 900, G - 40, 520, 170, S.nearMountain, false);
  mountain(ctx, 1240, G - 40, 420, 150, S.nearMountain, false);

  // --- shrine pieces ---
  torii(ctx, 108, G - 40, 0.95);
  pagoda(ctx, 1150, G - 40, 0.9);
  stoneLantern(ctx, 330, G - 40, 1, true);
  stoneLantern(ctx, 960, G - 40, 1, true);
  sakuraTree(ctx, 210, G - 40, 0.9, t);
  sakuraTree(ctx, 1090, G - 40, 0.7, t);

  // --- torches ---
  torch(ctx, 62, G - 40, t, 1.05);
  torch(ctx, 1218, G - 40, t + 40, 1.05);

  // --- wooden floor ---
  const floor = ctx.createLinearGradient(0, G, 0, H);
  floor.addColorStop(0, S.floorBase);
  floor.addColorStop(1, S.floorDark);
  ctx.fillStyle = floor;
  ctx.fillRect(0, G, W, H - G);
  ctx.strokeStyle = S.floorLine;
  ctx.lineWidth = 2;
  for (let i = 0; i < 5; i += 1) {
    const y = G + 12 + i * 22;
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(W, y);
    ctx.stroke();
  }
  // plank seams + grain
  const rng = new RNG(99);
  ctx.strokeStyle = 'rgba(58, 36, 19, 0.7)';
  ctx.lineWidth = 2;
  for (let i = 0; i < 14; i += 1) {
    const x = rng.range(0, W);
    const y = G + rng.range(4, H - G - 4);
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + rng.range(40, 120), y);
    ctx.stroke();
  }
  ctx.fillStyle = 'rgba(255, 180, 90, 0.12)';
  ctx.fillRect(0, G, W, 5);

  // --- foreground grass + rocks ---
  ctx.fillStyle = S.grass;
  for (const [gx, gw, gh] of [[30, 90, 26], [180, 70, 18], [1060, 80, 20], [1210, 70, 24]]) {
    ctx.beginPath();
    ctx.moveTo(gx, H);
    ctx.quadraticCurveTo(gx + gw / 2, H - gh, gx + gw, H);
    ctx.closePath();
    ctx.fill();
  }
  ctx.fillStyle = S.rock;
  ctx.beginPath();
  ctx.ellipse(96, H - 4, 34, 12, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(1180, H - 3, 28, 10, 0, 0, Math.PI * 2);
  ctx.fill();

  // --- drifting sakura petals (behind fighters) ---
  for (let i = 0; i < 22; i += 1) {
    const fall = (t * (0.55 + RNG.hash(i, 0) * 0.5) + RNG.hash(i, 1) * 700) % 760;
    const sway = Math.sin(t * 0.03 + i * 1.3) * 26;
    const px = (RNG.hash(i, 2) * 1280 + sway + 1280) % 1280;
    const py = fall - 40;
    ctx.save();
    ctx.translate(px, py);
    ctx.rotate(Math.sin(t * 0.05 + i) * 0.8);
    ctx.globalAlpha = 0.85;
    ctx.fillStyle = S.petal;
    ctx.beginPath();
    ctx.ellipse(0, 0, 6, 4, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // --- fireflies / drifting embers ---
  for (let i = 0; i < 12; i += 1) {
    const fx = RNG.hash(i, 3) * 1280;
    const fy = 420 + RNG.hash(i, 4) * 160 + Math.sin(t * 0.06 + i * 2.4) * 14;
    const a = 0.35 + 0.35 * Math.sin(t * 0.12 + i * 1.9);
    ctx.save();
    ctx.globalAlpha = Math.max(0.08, a);
    ctx.fillStyle = '#ffd27a';
    ctx.beginPath();
    ctx.arc(fx, fy, 2.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}
