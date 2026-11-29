// Render: every pixel of the game. Stage (sunset shrine), procedural
// fighters, HUD, particles, sparks, projectiles and all screens. It reads
// the world and the screen state and draws them; it never changes game
// state, except for stashing the button rectangles main.js hit-tests.

import { GROUND_Y, HUD, STAGE, VIEW_H, VIEW_W, VISUAL_SCALE } from './config.js';

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function limb(ctx, x0, y0, x1, y1, w, color) {
  ctx.strokeStyle = color;
  ctx.lineWidth = w;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x0, y0);
  ctx.lineTo(x1, y1);
  ctx.stroke();
}

function text(ctx, s, x, y, size, color, align = 'center', weight = 800, font = 'system-ui', stroke = true) {
  ctx.font = `${weight} ${size}px ${font}, sans-serif`;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  if (stroke) {
    ctx.lineWidth = Math.max(3, size / 8);
    ctx.strokeStyle = 'rgba(20, 8, 24, 0.85)';
    ctx.strokeText(s, x, y);
  }
  ctx.fillStyle = color;
  ctx.fillText(s, x, y);
}

// ---------------------------------------------------------------- stage

function drawStage(ctx, world, clock) {
  // Sunset sky.
  const sky = ctx.createLinearGradient(0, 0, 0, GROUND_Y);
  sky.addColorStop(0, STAGE.skyTop);
  sky.addColorStop(0.45, STAGE.skyMid);
  sky.addColorStop(1, STAGE.skyLow);
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, VIEW_W, GROUND_Y + 4);

  // Low sun with a soft halo.
  const glow = ctx.createRadialGradient(640, 470, 20, 640, 470, 260);
  glow.addColorStop(0, STAGE.sunGlow);
  glow.addColorStop(1, 'rgba(255, 190, 90, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(340, 170, 600, 600);
  ctx.fillStyle = STAGE.sun;
  ctx.beginPath();
  ctx.arc(640, 470, 86, 0, Math.PI * 2);
  ctx.fill();

  // Far mountains, then nearer hills.
  ctx.fillStyle = STAGE.mountainFar;
  ctx.beginPath();
  ctx.moveTo(0, GROUND_Y);
  ctx.lineTo(0, 470);
  ctx.lineTo(180, 380);
  ctx.lineTo(340, 468);
  ctx.lineTo(520, 400);
  ctx.lineTo(700, 480);
  ctx.lineTo(900, 390);
  ctx.lineTo(1080, 470);
  ctx.lineTo(1280, 410);
  ctx.lineTo(1280, GROUND_Y);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = STAGE.mountainNear;
  ctx.beginPath();
  ctx.moveTo(0, GROUND_Y);
  ctx.lineTo(0, 520);
  ctx.lineTo(220, 470);
  ctx.lineTo(430, 530);
  ctx.lineTo(640, 478);
  ctx.lineTo(860, 535);
  ctx.lineTo(1060, 480);
  ctx.lineTo(1280, 530);
  ctx.lineTo(1280, GROUND_Y);
  ctx.closePath();
  ctx.fill();

  // Shrine silhouette: a torii-style gate left, a roofed hall right.
  ctx.fillStyle = STAGE.shrine;
  ctx.fillRect(118, 452, 12, 84);
  ctx.fillRect(196, 452, 12, 84);
  ctx.fillRect(104, 440, 118, 12);
  ctx.fillRect(112, 470, 102, 8);
  ctx.beginPath();
  ctx.moveTo(1020, 536);
  ctx.lineTo(1060, 470);
  ctx.lineTo(1180, 470);
  ctx.lineTo(1220, 536);
  ctx.closePath();
  ctx.fill();
  ctx.fillRect(1040, 536, 160, 8);
  ctx.fillRect(1062, 544, 14, 40);
  ctx.fillRect(1164, 544, 14, 40);

  // Wooden arena floor: planks with gaps and a front edge.
  const floor = ctx.createLinearGradient(0, GROUND_Y, 0, VIEW_H);
  floor.addColorStop(0, STAGE.floorTop);
  floor.addColorStop(1, STAGE.floorDark);
  ctx.fillStyle = floor;
  ctx.fillRect(0, GROUND_Y, VIEW_W, VIEW_H - GROUND_Y);
  ctx.strokeStyle = STAGE.floorLine;
  ctx.lineWidth = 3;
  for (let x = 40; x < VIEW_W; x += 86) {
    ctx.beginPath();
    ctx.moveTo(x, GROUND_Y);
    ctx.lineTo(x - 26, VIEW_H);
    ctx.stroke();
  }
  ctx.beginPath();
  ctx.moveTo(0, GROUND_Y + 52);
  ctx.lineTo(VIEW_W, GROUND_Y + 52);
  ctx.stroke();
  ctx.fillStyle = 'rgba(255, 200, 120, 0.16)';
  ctx.fillRect(0, GROUND_Y, VIEW_W, 5);

  drawTorch(ctx, 96, GROUND_Y - 4, clock, 0);
  drawTorch(ctx, 1184, GROUND_Y - 4, clock, 2.1);

  // Drifting fire embers.
  for (const e of world.embers) {
    ctx.globalAlpha = e.a * (0.7 + 0.3 * Math.sin(clock * 0.06 + e.x));
    ctx.fillStyle = '#ffb347';
    ctx.beginPath();
    ctx.arc(e.x, e.y, e.s, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawTorch(ctx, x, baseY, clock, phase) {
  ctx.fillStyle = '#3a2413';
  ctx.fillRect(x - 5, baseY - 58, 10, 58);
  ctx.fillStyle = '#6b4423';
  ctx.fillRect(x - 9, baseY - 64, 18, 10);
  const flick = Math.sin(clock * 0.35 + phase) * 3 + Math.sin(clock * 0.9 + phase * 2) * 2;
  const flame = ctx.createRadialGradient(x, baseY - 78, 2, x, baseY - 78, 26);
  flame.addColorStop(0, 'rgba(255, 240, 180, 0.9)');
  flame.addColorStop(0.5, 'rgba(255, 160, 60, 0.55)');
  flame.addColorStop(1, 'rgba(255, 120, 40, 0)');
  ctx.fillStyle = flame;
  ctx.beginPath();
  ctx.arc(x, baseY - 78, 26, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = STAGE.torchFlame;
  ctx.beginPath();
  ctx.moveTo(x - 9, baseY - 64);
  ctx.quadraticCurveTo(x - 12 + flick, baseY - 92, x + flick * 0.5, baseY - 100);
  ctx.quadraticCurveTo(x + 12 + flick, baseY - 92, x + 9, baseY - 64);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = STAGE.torchCore;
  ctx.beginPath();
  ctx.moveTo(x - 4, baseY - 64);
  ctx.quadraticCurveTo(x - 5, baseY - 82, x, baseY - 88);
  ctx.quadraticCurveTo(x + 5, baseY - 82, x + 4, baseY - 64);
  ctx.closePath();
  ctx.fill();
}

// ---------------------------------------------------------------- fighters

function drawFighter(ctx, f, clock) {
  const c = f.colors;
  const h = f.height;
  // Drawn larger than the logic boxes: fighters must read at a glance
  // on a small contact sheet, while the hitboxes stay exactly as tuned.
  const s = (h / 148) * VISUAL_SCALE;
  const bob = f.state === 'idle' ? Math.sin(clock * 0.09 + f.x * 0.01) * 2.5 : 0;
  const crouchK = f.state === 'crouch' || f.crouchBlocking ? 0.62 : 1;

  // Ground shadow.
  ctx.fillStyle = 'rgba(20, 8, 16, 0.35)';
  ctx.beginPath();
  ctx.ellipse(f.x, GROUND_Y + 8, 46 * s, 9, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.save();
  ctx.translate(f.x, GROUND_Y - f.y + bob * 0.4);
  if (f.state === 'ko') {
    // Lying flat on the ground, head away from the winner.
    ctx.rotate(-f.facing * Math.PI * 0.5 * 0.96);
    ctx.translate(0, 6);
  } else if (f.state === 'hit') {
    ctx.rotate(-f.facing * 0.16);
  } else if (f.state === 'blockstun' || f.blocking) {
    ctx.rotate(-f.facing * 0.06);
  } else if (f.state === 'attack' && f.attackKey === 'heavy') {
    const mv = f.t;
    ctx.rotate(f.facing * (mv < 14 ? -0.1 : 0.12));
  }
  ctx.scale(f.facing, 1);
  ctx.scale(1, crouchK);

  const hitFlash = f.state === 'hit' && f.t < 5 && f.t % 2 === 0;
  if (hitFlash) ctx.globalAlpha = 0.55;

  const legSwing = f.state === 'walk' ? Math.sin(f.walkPhase) * 14 * s : 0;
  const hipY = -72 * s;
  const shoulderY = -128 * s;
  const headY = -146 * s;

  // Legs.
  if (f.state === 'crouch' || f.crouchBlocking) {
    limb(ctx, -6 * s, hipY, -22 * s, -8, 11 * s, c.dark);
    limb(ctx, 6 * s, hipY, 20 * s, -8, 11 * s, c.dark);
  } else if (f.state === 'jump') {
    limb(ctx, -6 * s, hipY, -16 * s, -26 * s, 11 * s, c.dark);
    limb(ctx, 6 * s, hipY, 18 * s, -30 * s, 11 * s, c.dark);
  } else {
    limb(ctx, -6 * s, hipY, -10 * s + legSwing * 0.4, -4, 11 * s, c.dark);
    limb(ctx, 6 * s, hipY, 12 * s - legSwing * 0.4, -4, 11 * s, c.dark);
  }

  // Robe / armor torso.
  const bulk = f.id === 'frost' ? 1.5 : 1;
  ctx.fillStyle = c.robe;
  ctx.beginPath();
  ctx.moveTo(-17 * s * bulk, shoulderY + 6 * s);
  ctx.quadraticCurveTo(-24 * s * bulk, hipY - 10 * s, -20 * s * bulk, hipY + 4 * s);
  ctx.lineTo(20 * s * bulk, hipY + 4 * s);
  ctx.quadraticCurveTo(24 * s * bulk, hipY - 10 * s, 17 * s * bulk, shoulderY + 6 * s);
  ctx.closePath();
  ctx.fill();
  // Chest sash / belt.
  ctx.fillStyle = c.bright;
  ctx.fillRect(-17 * s * bulk, -104 * s, 34 * s * bulk, 6 * s);
  ctx.fillStyle = c.dark;
  ctx.fillRect(-14 * s * bulk, -74 * s, 28 * s * bulk, 7 * s);

  if (f.id === 'frost') {
    // Shoulder pads and fur trim.
    ctx.fillStyle = c.dark;
    ctx.beginPath();
    ctx.arc(-20 * s, shoulderY + 4 * s, 13 * s, 0, Math.PI * 2);
    ctx.arc(20 * s, shoulderY + 4 * s, 13 * s, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = c.bright;
    ctx.beginPath();
    ctx.moveTo(-26 * s, shoulderY + 12 * s);
    ctx.lineTo(-18 * s, shoulderY + 22 * s);
    ctx.lineTo(-10 * s, shoulderY + 12 * s);
    ctx.lineTo(-2 * s, shoulderY + 22 * s);
    ctx.lineTo(6 * s, shoulderY + 12 * s);
    ctx.lineTo(14 * s, shoulderY + 22 * s);
    ctx.lineTo(26 * s, shoulderY + 12 * s);
    ctx.lineTo(26 * s, shoulderY + 4 * s);
    ctx.lineTo(-26 * s, shoulderY + 4 * s);
    ctx.closePath();
    ctx.fill();
  }

  // Head.
  ctx.fillStyle = c.skin;
  ctx.beginPath();
  ctx.arc(2 * s, headY, 13 * s, 0, Math.PI * 2);
  ctx.fill();
  if (f.id === 'ember') {
    // Dark hair with a topknot and a bright headband.
    ctx.fillStyle = c.hair;
    ctx.beginPath();
    ctx.arc(0, headY - 3 * s, 13.5 * s, Math.PI * 0.95, Math.PI * 2.05);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(2 * s, headY - 14 * s, 5 * s, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = c.bright;
    ctx.fillRect(-11 * s, headY - 8 * s, 27 * s, 4 * s);
    // Scarf flowing behind.
    ctx.strokeStyle = c.main;
    ctx.lineWidth = 7 * s;
    ctx.beginPath();
    ctx.moveTo(-8 * s, headY + 8 * s);
    ctx.quadraticCurveTo(-30 * s, headY + 14 * s + Math.sin(clock * 0.12) * 4, -44 * s, headY + 6 * s);
    ctx.stroke();
  } else {
    // Horned helmet.
    ctx.fillStyle = c.dark;
    ctx.beginPath();
    ctx.arc(2 * s, headY - 2 * s, 14 * s, Math.PI, 0);
    ctx.fill();
    ctx.strokeStyle = '#e8f6ff';
    ctx.lineWidth = 5 * s;
    ctx.beginPath();
    ctx.moveTo(-10 * s, headY - 8 * s);
    ctx.quadraticCurveTo(-24 * s, headY - 22 * s, -30 * s, headY - 12 * s);
    ctx.moveTo(14 * s, headY - 8 * s);
    ctx.quadraticCurveTo(28 * s, headY - 22 * s, 34 * s, headY - 12 * s);
    ctx.stroke();
  }
  // Glowing eyes, always facing the opponent.
  ctx.fillStyle = f.id === 'ember' ? '#ffd76a' : '#7fe3ff';
  ctx.beginPath();
  ctx.arc(8 * s, headY - 1 * s, 2.6 * s, 0, Math.PI * 2);
  ctx.arc(13 * s, headY - 1 * s, 2 * s, 0, Math.PI * 2);
  ctx.fill();

  drawArmsAndWeapon(ctx, f, c, s, shoulderY, clock);

  // Block shield: a bright arc in front of the body.
  if (f.blocking || f.state === 'blockstun') {
    const g = ctx.createLinearGradient(18 * s, 0, 68 * s, 0);
    g.addColorStop(0, 'rgba(140, 210, 255, 0.9)');
    g.addColorStop(0.55, 'rgba(120, 200, 255, 0.45)');
    g.addColorStop(1, 'rgba(120, 200, 255, 0.18)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(20 * s, -138 * s);
    ctx.quadraticCurveTo(70 * s, -70 * s, 20 * s, -6);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(215, 242, 255, 1)';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(20 * s, -138 * s);
    ctx.quadraticCurveTo(70 * s, -70 * s, 20 * s, -6);
    ctx.stroke();
  }

  ctx.restore();
  ctx.globalAlpha = 1;
}

function drawArmsAndWeapon(ctx, f, c, s, shoulderY, clock) {
  const atk = f.state === 'attack' ? f.attackKey : null;
  const t = f.t;
  // Front arm: from shoulder toward the weapon hand.
  let handX = 22 * s;
  let handY = shoulderY + 26 * s;
  // Resting pose: the blade/hammer sits forward at chest height, not
  // looming over the rival's head.
  let weaponAngle = -0.15;
  if (atk === 'jab') {
    const ext = t < 4 ? t / 4 : t < 7 ? 1 : 1 - (t - 7) / 7;
    handX = (22 + 44 * ext) * s;
    handY = (shoulderY + 26 - 6 * ext) * s;
    weaponAngle = -1.45 + 0.15 * (1 - ext);
  } else if (atk === 'heavy') {
    if (t < 18) {
      handX = 6 * s;
      handY = (shoulderY - 34) * s;
      weaponAngle = -2.4;
    } else {
      const p = Math.min(1, (t - 18) / 4);
      handX = (30 + 30 * p) * s;
      handY = (shoulderY + 10 + 30 * p) * s;
      weaponAngle = -2.4 + 2.2 * p;
    }
  } else if (atk === 'low') {
    handX = 18 * s;
    handY = shoulderY + 40 * s;
    weaponAngle = -0.9;
  } else if (atk === 'surge') {
    const ext = t < 10 ? t / 10 : 1 - Math.max(0, t - 10) / 16;
    handX = (22 + 30 * ext) * s;
    handY = (shoulderY + 18 - 10 * ext) * s;
    weaponAngle = -1.5;
  } else if (f.state === 'win') {
    handX = 14 * s;
    handY = (shoulderY - 44 - Math.sin(clock * 0.15) * 4) * s;
    weaponAngle = -2.9;
  }
  // Back arm, tucked.
  limb(ctx, -8 * s, shoulderY + 8 * s, -18 * s, shoulderY + 34 * s, 9 * s, c.dark);
  // Front arm.
  limb(ctx, 8 * s, shoulderY + 6 * s, handX, handY, 10 * s, c.main);

  // The weapon, drawn from the hand.
  ctx.save();
  ctx.translate(handX, handY);
  ctx.rotate(weaponAngle);
  if (f.id === 'ember') {
    // Long thin katana.
    ctx.strokeStyle = c.blade;
    ctx.lineWidth = 4 * s;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(58 * s, 0);
    ctx.stroke();
    ctx.strokeStyle = c.dark;
    ctx.lineWidth = 6 * s;
    ctx.beginPath();
    ctx.moveTo(-12 * s, 0);
    ctx.lineTo(0, 0);
    ctx.stroke();
    ctx.fillStyle = c.bright;
    ctx.fillRect(-3 * s, -5 * s, 4 * s, 10 * s);
  } else {
    // War hammer: long haft, heavy head.
    ctx.strokeStyle = '#5a3a22';
    ctx.lineWidth = 7 * s;
    ctx.beginPath();
    ctx.moveTo(-14 * s, 0);
    ctx.lineTo(52 * s, 0);
    ctx.stroke();
    ctx.fillStyle = c.bright;
    ctx.fillRect(44 * s, -20 * s, 26 * s, 40 * s);
    ctx.fillStyle = c.dark;
    ctx.fillRect(40 * s, -24 * s, 34 * s, 8 * s);
    ctx.fillRect(40 * s, 16 * s, 34 * s, 8 * s);
  }
  ctx.restore();

  // Low kick: the front leg extends instead of the arm.
  if (atk === 'low') {
    const ext = t < 8 ? t / 8 : t < 11 ? 1 : 1 - (t - 11) / 12;
    limb(ctx, 6 * s, -72 * s, (14 + 52 * ext) * s, -16 * s, 12 * s, c.dark);
  }
}

// ---------------------------------------------------------------- HUD

function drawHUD(ctx, world, state) {
  const [a, b] = world.fighters;
  // Smooth the displayed HP so the bar drains instead of jumping. Starts
  // at the fighters' real HP, so a staged screenshot shows the staged bars.
  if (!world.hudHp) world.hudHp = [world.fighters[0].hp, world.fighters[1].hp];
  for (let i = 0; i < 2; i++) {
    const target = world.fighters[i].hp;
    if (world.hudHp[i] > target) world.hudHp[i] = Math.max(target, world.hudHp[i] - 1.2);
    else world.hudHp[i] = target;
  }

  // Health bars.
  bar(ctx, HUD.barX, HUD.barY, HUD.barW, HUD.barH, world.hudHp[0], a.colors, true);
  bar(ctx, VIEW_W - HUD.barX - HUD.barW, HUD.barY, HUD.barW, HUD.barH, world.hudHp[1], b.colors, false);

  text(ctx, a.name, HUD.barX + 6, HUD.nameY - 12, 24, a.colors.bright, 'left');
  text(ctx, b.name, VIEW_W - HUD.barX - 6, HUD.nameY - 12, 24, b.colors.bright, 'right');

  // Round pips under each name.
  for (let i = 0; i < 2; i++) {
    const cx = i === 0 ? HUD.barX + 16 + i * 26 : VIEW_W - HUD.barX - 16 - i * 26;
    ctx.beginPath();
    ctx.arc(cx, HUD.barY + HUD.barH + 14, 8, 0, Math.PI * 2);
    ctx.fillStyle = world.fighters[i].wins > i ? '#ffd76a' : 'rgba(255,255,255,0.25)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(20,8,24,0.8)';
    ctx.lineWidth = 2;
    ctx.stroke();
  }

  // Surge meters under the health bars.
  meter(ctx, HUD.barX, HUD.meterY, HUD.barW, a.meter, a.colors);
  meter(ctx, VIEW_W - HUD.barX - HUD.barW, HUD.meterY, HUD.barW, b.meter, b.colors);
  if (a.meter >= 100) text(ctx, 'SURGE READY — H', HUD.barX + HUD.barW / 2, HUD.meterY + 26, 15, '#ffe9a8');
  if (b.meter >= 100) text(ctx, 'SURGE READY — /', VIEW_W - HUD.barX - HUD.barW / 2, HUD.meterY + 26, 15, '#d8f4ff');

  // Timer in the middle — but NOT on the match-end screen, where the
  // frozen round timer and round label would be stale ("59" / "ROUND 1"
  // under an "EMBER WINS / Rounds 2 — 0" banner). Health bars, names,
  // round pips and Surge meters above stay visible; only the timer and
  // the round label are swapped for a "MATCH END" tag.
  if (world.phase === 'matchEnd') {
    text(ctx, 'MATCH END', VIEW_W / 2, HUD.barY + HUD.barH + 34, 18, '#ffe9c4');
  } else {
    const secs = Math.max(0, Math.ceil(world.timerFrames / 60));
    ctx.fillStyle = 'rgba(20, 8, 24, 0.85)';
    ctx.beginPath();
    ctx.arc(VIEW_W / 2, HUD.barY + 16, HUD.timerR, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = secs <= 10 ? '#ff5a1f' : '#ffe9c4';
    ctx.lineWidth = 4;
    ctx.stroke();
    text(ctx, String(secs), VIEW_W / 2, HUD.barY + 18, 36, secs <= 10 ? '#ff8a5c' : '#ffffff');

    // Round label under the timer.
    text(ctx, `ROUND ${world.round}`, VIEW_W / 2, HUD.barY + HUD.barH + 34, 16, '#ffe9c4');
  }
}

function bar(ctx, x, y, w, h, hp, colors, leftSide) {
  ctx.fillStyle = 'rgba(20, 8, 24, 0.8)';
  rr(ctx, x - 3, y - 3, w + 6, h + 6, 8);
  ctx.fill();
  ctx.fillStyle = '#3a1520';
  rr(ctx, x, y, w, h, 6);
  ctx.fill();
  const frac = Math.max(0, hp / 100);
  if (frac > 0) {
    const g = ctx.createLinearGradient(x, y, x + w, y);
    g.addColorStop(0, colors.bright);
    g.addColorStop(1, colors.main);
    ctx.fillStyle = g;
    const fw = Math.max(4, w * frac);
    if (leftSide) {
      rr(ctx, x, y, fw, h, 6);
      ctx.fill();
    } else {
      rr(ctx, x + w - fw, y, fw, h, 6);
      ctx.fill();
    }
  }
  // Low HP flashes the frame.
  if (hp <= 25 && Math.floor(performance.now() / 300) % 2 === 0) {
    ctx.strokeStyle = 'rgba(255, 90, 60, 0.9)';
    ctx.lineWidth = 3;
    rr(ctx, x - 3, y - 3, w + 6, h + 6, 8);
    ctx.stroke();
  }
}

function meter(ctx, x, y, w, value, colors) {
  ctx.fillStyle = 'rgba(20, 8, 24, 0.8)';
  rr(ctx, x, y, w, HUD.meterH, 5);
  ctx.fill();
  const frac = Math.max(0, value / 100);
  if (frac > 0) {
    ctx.fillStyle = value >= 100 ? '#ffe95e' : '#f5b81e';
    if (value >= 100) {
      ctx.shadowColor = '#ffe95e';
      ctx.shadowBlur = 12;
    }
    rr(ctx, x + 2, y + 2, Math.max(4, (w - 4) * frac), HUD.meterH - 4, 4);
    ctx.fill();
    ctx.shadowBlur = 0;
  }
}

// ---------------------------------------------------------------- effects

function drawEffects(ctx, world) {
  // Afterimages first (under the fighters).
  for (const a of world.afterimages) {
    ctx.globalAlpha = (a.life / a.maxLife) * 0.35;
    ctx.fillStyle = a.id === 'ember' ? '#ff5a1f' : '#37b6ff';
    ctx.beginPath();
    ctx.ellipse(a.x, GROUND_Y + 8, 40, 8, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  // Projectiles.
  for (const pr of world.projectiles) {
    const px = pr.x;
    const py = GROUND_Y + pr.y;
    if (pr.kind === 'fireball') {
      const g = ctx.createRadialGradient(px, py, 2, px, py, pr.radius + 14);
      g.addColorStop(0, '#fff3c4');
      g.addColorStop(0.45, '#ff9a3d');
      g.addColorStop(1, 'rgba(255, 60, 10, 0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(px, py, pr.radius + 14, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffcf5e';
      ctx.beginPath();
      ctx.arc(px, py, pr.radius * 0.62, 0, Math.PI * 2);
      ctx.fill();
    } else {
      // Ice wave: a row of frozen spikes racing along the ground.
      ctx.fillStyle = '#aee9ff';
      for (let i = 0; i < 5; i++) {
        const sx = px - i * 16 * Math.sign(pr.vx);
        const sh = 26 + ((i * 13) % 22);
        ctx.beginPath();
        ctx.moveTo(sx - 10, GROUND_Y);
        ctx.lineTo(sx, GROUND_Y - sh);
        ctx.lineTo(sx + 10, GROUND_Y);
        ctx.closePath();
        ctx.fill();
      }
      ctx.fillStyle = '#e8f6ff';
      ctx.beginPath();
      ctx.arc(px, GROUND_Y - 18, 12, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  // Sparks and floating damage numbers are drawn in draw(), after the
  // fighters, so hits read on top of the bodies — not here.
}

// ---------------------------------------------------------------- screens

function drawTitle(ctx, state) {
  const world = state.world;
  const clock = state.titleClock;
  drawStage(ctx, world, clock);
  // Title fighters posing on the arena floor.
  const [e, f] = state.titleFighters;
  e.t = clock;
  f.t = clock;
  drawFighter(ctx, e, clock);
  drawFighter(ctx, f, clock);

  // Darken the top for the title text.
  const shade = ctx.createLinearGradient(0, 0, 0, 300);
  shade.addColorStop(0, 'rgba(20, 8, 24, 0.55)');
  shade.addColorStop(1, 'rgba(20, 8, 24, 0)');
  ctx.fillStyle = shade;
  ctx.fillRect(0, 0, VIEW_W, 300);

  text(ctx, 'EMBER vs FROST', VIEW_W / 2, 92, 84, '#ffb347');
  text(ctx, '— TWIN DUEL —', VIEW_W / 2, 152, 30, '#ffe9c4');
  text(ctx, 'Best of 3 — first to 2 rounds', VIEW_W / 2, 196, 22, '#ffffff');

  // Mode pills.
  const rects = {};
  const pillY = 232;
  rects.modeCpu = { x: 440, y: pillY, w: 180, h: 46 };
  rects.mode2p = { x: 660, y: pillY, w: 180, h: 46 };
  for (const [key, label] of [['modeCpu', 'VS CPU'], ['mode2p', '2P LOCAL']]) {
    const r = rects[key];
    const sel = (key === 'modeCpu') === (state.mode === 'cpu');
    ctx.fillStyle = sel ? '#ffb347' : 'rgba(20, 8, 24, 0.7)';
    rr(ctx, r.x, r.y, r.w, r.h, 12);
    ctx.fill();
    ctx.strokeStyle = sel ? '#ffe9c4' : 'rgba(255,255,255,0.4)';
    ctx.lineWidth = 2;
    rr(ctx, r.x, r.y, r.w, r.h, 12);
    ctx.stroke();
    // Dark text on the light pill gets no dark outline (it turns muddy).
    text(ctx, label, r.x + r.w / 2, r.y + r.h / 2 + 1, 22, sel ? '#2b1210' : '#ffffff', 'center', 800, 'system-ui', false);
  }

  // Controls, two columns. Fighters pose at the far sides (x 170 / 1110)
  // so no text ever crosses their bodies.
  const cy = 316;
  text(ctx, 'P1 — EMBER', 380, cy, 24, '#ffb347', 'left');
  text(ctx, 'P2 — FROST', 800, cy, 24, '#7fe3ff', 'left');
  const p1 = ['A / D — Move', 'W — Jump', 'S — Crouch / low block', 'F — Jab', 'G — Heavy', 'H — Surge (full meter)', 'Shift / double-tap — Dash'];
  const p2 = ['← / → — Move', '↑ — Jump', '↓ — Crouch / low block', ', — Jab', '. — Heavy', '/ — Surge (full meter)', 'double-tap ←/→ — Dash'];
  p1.forEach((line, i) => text(ctx, line, 380, cy + 34 + i * 26, 19, '#ffffff', 'left', 600));
  p2.forEach((line, i) => text(ctx, line, 800, cy + 34 + i * 26, 19, '#ffffff', 'left', 600));
  text(ctx, 'Hold AWAY from your rival to block — crouch to block low kicks', VIEW_W / 2, cy + 34 + 7 * 26 + 8, 19, '#ffe9a8');
  text(ctx, 'P / Esc — Pause      M — Mute', VIEW_W / 2, cy + 34 + 8 * 26 + 8, 18, '#cfc4d8');

  // Start button.
  rects.start = { x: 490, y: 592, w: 300, h: 62 };
  const pulse = 1 + Math.sin(clock * 0.08) * 0.02;
  ctx.save();
  ctx.translate(640, 623);
  ctx.scale(pulse, pulse);
  ctx.translate(-640, -623);
  ctx.fillStyle = '#ff5a1f';
  rr(ctx, rects.start.x, rects.start.y, rects.start.w, rects.start.h, 14);
  ctx.fill();
  ctx.strokeStyle = '#ffe9c4';
  ctx.lineWidth = 3;
  rr(ctx, rects.start.x, rects.start.y, rects.start.w, rects.start.h, 14);
  ctx.stroke();
  text(ctx, 'START FIGHT', 640, 624, 30, '#ffffff');
  ctx.restore();
  text(ctx, 'or press Enter', VIEW_W / 2, 668, 17, '#cfc4d8');

  state.rects = rects;
}

function drawVersus(ctx, world) {
  const total = world.phaseT;
  if (total < 75) {
    text(ctx, `ROUND ${world.round}`, VIEW_W / 2, 300, 72, '#ffe9c4');
    text(ctx, `${world.p1.name}  vs  ${world.p2.name}`, VIEW_W / 2, 380, 30, '#ffffff');
  } else {
    const pop = 1 + Math.max(0, 0.25 - (total - 75) * 0.02);
    ctx.save();
    ctx.translate(VIEW_W / 2, 320);
    ctx.scale(pop, pop);
    text(ctx, 'FIGHT!', 0, 0, 110, '#ff5a1f');
    ctx.restore();
  }
}

function drawRoundEnd(ctx, world) {
  if (world.roundEndKind === 'ko') {
    const pop = 1 + Math.max(0, 0.18 - world.phaseT * 0.004);
    ctx.save();
    ctx.translate(VIEW_W / 2, 280);
    ctx.scale(pop, pop);
    text(ctx, 'K.O.', 0, 0, 130, '#ff3b1f');
    ctx.restore();
  } else {
    text(ctx, 'TIME UP', VIEW_W / 2, 280, 96, '#ffe9c4');
  }
  if (world.roundWinner === 'draw') {
    text(ctx, 'Draw — the round is fought again', VIEW_W / 2, 380, 28, '#ffffff');
  } else if (world.roundWinner !== null) {
    const w = world.fighters[world.roundWinner];
    text(ctx, `${w.name} takes the round`, VIEW_W / 2, 380, 32, w.colors.bright);
    text(ctx, `${world.p1.wins} — ${world.p2.wins}`, VIEW_W / 2, 430, 30, '#ffffff');
  }
}

function drawMatchEnd(ctx, state) {
  const world = state.world;
  const w = world.fighters[world.matchWinner];
  text(ctx, `${w.name} WINS`, VIEW_W / 2, 210, 96, w.colors.bright);
  text(ctx, `Rounds  ${world.p1.wins} — ${world.p2.wins}`, VIEW_W / 2, 290, 32, '#ffffff');
  text(ctx, 'Press Enter to fight again', VIEW_W / 2, 340, 24, '#ffe9c4');
  const rects = {};
  rects.again = { x: 490, y: 400, w: 300, h: 62 };
  ctx.fillStyle = '#ff5a1f';
  rr(ctx, rects.again.x, rects.again.y, rects.again.w, rects.again.h, 14);
  ctx.fill();
  ctx.strokeStyle = '#ffe9c4';
  ctx.lineWidth = 3;
  rr(ctx, rects.again.x, rects.again.y, rects.again.w, rects.again.h, 14);
  ctx.stroke();
  text(ctx, 'FIGHT AGAIN', 640, 432, 28, '#ffffff');
  state.rects = { ...state.rects, ...rects };
}

function drawPause(ctx) {
  ctx.fillStyle = 'rgba(16, 6, 20, 0.72)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  text(ctx, 'PAUSED', VIEW_W / 2, 280, 72, '#ffe9c4');
  text(ctx, 'P1: A/D move · W jump · S crouch · F jab · G heavy · H surge', VIEW_W / 2, 360, 22, '#ffffff');
  text(ctx, 'P2: Arrows move · , jab · . heavy · / surge', VIEW_W / 2, 394, 22, '#ffffff');
  text(ctx, 'Press P or Esc to resume', VIEW_W / 2, 440, 22, '#ffe9c4');
}

// ---------------------------------------------------------------- main draw

export function draw(ctx, state) {
  const world = state.world;
  const clock = state.screen === 'title' ? state.titleClock : world.frame;
  ctx.save();
  if (world.shake > 0.4) {
    ctx.translate((Math.random() * 2 - 1) * world.shake, (Math.random() * 2 - 1) * world.shake);
  }
  drawStage(ctx, world, clock);
  if (state.screen === 'title') {
    drawTitle(ctx, state);
    ctx.restore();
    return;
  }
  drawEffects(ctx, world);
  for (const f of world.fighters) drawFighter(ctx, f, clock);
  // Sparks drawn after fighters so hits read on top of bodies. A 'flash'
  // particle is the bright starburst at the exact point of impact.
  for (const p of world.particles) {
    const a = Math.max(0, p.life / p.maxLife);
    if (p.kind === 'flash') {
      ctx.globalAlpha = a;
      const r = p.size * (1.6 - a * 0.6);
      ctx.strokeStyle = '#fff3c4';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(p.x - r, p.y);
      ctx.lineTo(p.x + r, p.y);
      ctx.moveTo(p.x, p.y - r);
      ctx.lineTo(p.x, p.y + r);
      ctx.stroke();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(p.x, p.y, r * 0.32, 0, Math.PI * 2);
      ctx.fill();
      continue;
    }
    ctx.globalAlpha = a;
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  for (const f of world.floaters) {
    ctx.globalAlpha = Math.max(0, f.life / f.maxLife);
    text(ctx, f.text, f.x, f.y, 26, f.color);
  }
  ctx.globalAlpha = 1;
  drawHUD(ctx, world, state);
  if (state.screen === 'versus' || world.phase === 'intro') drawVersus(ctx, world);
  else if (state.screen === 'roundEnd' || world.phase === 'roundEnd') drawRoundEnd(ctx, world);
  else if (state.screen === 'matchEnd' || world.phase === 'matchEnd') drawMatchEnd(ctx, state);
  else if (state.screen === 'pause') drawPause(ctx);
  ctx.restore();
}
