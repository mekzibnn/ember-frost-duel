// Everything the eye sees: the sunset stage, both fighters in every pose
// (with rim light so they pop off the dark background), projectiles, the
// HUD, banners and the title / pause / match-end screens. The renderer
// never changes the rules — it only paints the world it is handed.

import { FIELD, FIGHTERS, FONT, PALETTE } from './config.js';
import { createFighter } from './fighter.js';
import { moveOf } from './moves.js';

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function limb(ctx, x1, y1, x2, y2, w, color) {
  ctx.strokeStyle = color;
  ctx.lineWidth = w;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.stroke();
}

function text(ctx, str, x, y, size, color, weight, align, ol) {
  ctx.font = `${weight || 800} ${size}px ${FONT}`;
  ctx.textAlign = align || 'center';
  ctx.textBaseline = 'middle';
  ctx.lineWidth = ol === undefined ? Math.max(3, size / 6) : ol;
  ctx.lineJoin = 'round';
  ctx.strokeStyle = '#160a18';
  ctx.strokeText(str, x, y);
  ctx.fillStyle = color;
  ctx.fillText(str, x, y);
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  const displayHp = { ember: 100, frost: 100 };
  const titlePair = [
    createFighter(FIGHTERS.ember, 1),
    createFighter(FIGHTERS.frost, -1),
  ];
  titlePair[0].x = 130;
  titlePair[1].x = 1220;
  let buttons = [];

  function drawStage(time) {
    const sky = ctx.createLinearGradient(0, 0, 0, FIELD.groundY);
    sky.addColorStop(0, PALETTE.skyTop);
    sky.addColorStop(0.45, PALETTE.skyMid);
    sky.addColorStop(0.78, PALETTE.skyLow);
    sky.addColorStop(1, PALETTE.horizon);
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, FIELD.width, FIELD.groundY + 4);

    // Low sun with slow rays.
    const sunX = 640;
    const sunY = 468;
    for (let i = 0; i < 12; i += 1) {
      const a = (i / 12) * Math.PI * 2 + time * 0.05;
      ctx.strokeStyle = 'rgba(255, 190, 90, 0.16)';
      ctx.lineWidth = 7;
      ctx.beginPath();
      ctx.moveTo(sunX + Math.cos(a) * 96, sunY + Math.sin(a) * 96);
      ctx.lineTo(sunX + Math.cos(a) * 150, sunY + Math.sin(a) * 150);
      ctx.stroke();
    }
    const sun = ctx.createRadialGradient(sunX, sunY, 8, sunX, sunY, 96);
    sun.addColorStop(0, PALETTE.sunCore);
    sun.addColorStop(0.7, PALETTE.sunEdge);
    sun.addColorStop(1, 'rgba(255, 120, 40, 0)');
    ctx.fillStyle = sun;
    ctx.beginPath();
    ctx.arc(sunX, sunY, 96, 0, Math.PI * 2);
    ctx.fill();

    // Slow clouds and distant birds fill the upper sky, so the top half
    // of a fight frame is never just empty gradient.
    ctx.save();
    ctx.fillStyle = 'rgba(255, 214, 190, 0.11)';
    const cloudY = [112, 178, 142, 228, 96];
    const cloudS = [1.25, 0.8, 1.0, 0.9, 0.62];
    for (let i = 0; i < 5; i += 1) {
      const cx = ((i * 290 + 140 + time * 7) % 1420) - 70;
      const cy = cloudY[i];
      const s = cloudS[i];
      ctx.beginPath();
      ctx.ellipse(cx, cy, 86 * s, 16 * s, 0, 0, Math.PI * 2);
      ctx.ellipse(cx + 52 * s, cy + 6 * s, 62 * s, 13 * s, 0, 0, Math.PI * 2);
      ctx.ellipse(cx - 56 * s, cy + 7 * s, 54 * s, 12 * s, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.strokeStyle = 'rgba(46, 18, 46, 0.55)';
    ctx.lineWidth = 2.5;
    ctx.lineCap = 'round';
    for (let i = 0; i < 5; i += 1) {
      const bx = ((i * 270 + 300 + time * 11) % 1360) - 40;
      const by = 128 + i * 30 + Math.sin(time * 1.4 + i * 2) * 5;
      ctx.beginPath();
      ctx.moveTo(bx - 9, by - 5);
      ctx.lineTo(bx, by);
      ctx.lineTo(bx + 9, by - 5);
      ctx.stroke();
    }
    ctx.restore();

    // Far and near mountain ridges, dark so the fighters pop.
    ctx.fillStyle = PALETTE.mountainFar;
    ctx.beginPath();
    ctx.moveTo(0, 560);
    ctx.lineTo(150, 430);
    ctx.lineTo(330, 540);
    ctx.lineTo(520, 385);
    ctx.lineTo(720, 545);
    ctx.lineTo(920, 395);
    ctx.lineTo(1100, 540);
    ctx.lineTo(1280, 450);
    ctx.lineTo(1280, 604);
    ctx.lineTo(0, 604);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = PALETTE.mountainNear;
    ctx.beginPath();
    ctx.moveTo(0, 604);
    ctx.lineTo(0, 560);
    ctx.lineTo(220, 500);
    ctx.lineTo(430, 575);
    ctx.lineTo(640, 488);
    ctx.lineTo(860, 580);
    ctx.lineTo(1060, 505);
    ctx.lineTo(1280, 570);
    ctx.lineTo(1280, 604);
    ctx.closePath();
    ctx.fill();

    // Torii gate, left; shrine roof, right — dark silhouettes.
    ctx.fillStyle = PALETTE.silhouette;
    ctx.fillRect(72, 470, 14, 110);
    ctx.fillRect(158, 470, 14, 110);
    ctx.fillRect(58, 452, 128, 14);
    ctx.fillRect(72, 486, 100, 10);
    ctx.beginPath();
    ctx.moveTo(1060, 540);
    ctx.lineTo(1140, 478);
    ctx.lineTo(1220, 540);
    ctx.closePath();
    ctx.fill();
    ctx.fillRect(1048, 540, 184, 12);
    ctx.fillRect(1078, 552, 124, 52);

    // Wooden arena floor.
    ctx.fillStyle = PALETTE.floor;
    ctx.fillRect(0, FIELD.groundY, FIELD.width, 120);
    ctx.fillStyle = PALETTE.floorDark;
    ctx.fillRect(0, FIELD.groundY, FIELD.width, 8);
    ctx.strokeStyle = PALETTE.floorLine;
    ctx.lineWidth = 3;
    for (let x = 40; x < FIELD.width; x += 118) {
      ctx.beginPath();
      ctx.moveTo(x, FIELD.groundY + 8);
      ctx.lineTo(x - 26, FIELD.height);
      ctx.stroke();
    }
    for (let y = FIELD.groundY + 34; y < FIELD.height; y += 34) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(FIELD.width, y);
      ctx.stroke();
    }

    drawTorch(112, time);
    drawTorch(1168, time);

    // Foreground grass tufts and stones along the bottom edge.
    ctx.fillStyle = '#2c1e14';
    for (const [gx, gw] of [[30, 90], [220, 60], [560, 70], [980, 60], [1210, 90]]) {
      ctx.beginPath();
      ctx.moveTo(gx, FIELD.height);
      ctx.lineTo(gx + gw * 0.3, FIELD.height - 26);
      ctx.lineTo(gx + gw * 0.55, FIELD.height);
      ctx.lineTo(gx + gw * 0.8, FIELD.height - 20);
      ctx.lineTo(gx + gw, FIELD.height);
      ctx.closePath();
      ctx.fill();
    }
    ctx.fillStyle = '#241a12';
    ctx.beginPath();
    ctx.ellipse(80, 706, 34, 12, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(1200, 708, 40, 12, 0, 0, Math.PI * 2);
    ctx.fill();

    // Drifting embers, placed by a fixed function of time.
    for (let i = 0; i < 26; i += 1) {
      const ex = (i * 97 + time * 14) % 1280;
      const ey = 580 - ((i * 53 + time * 26) % 540);
      ctx.globalAlpha = 0.35 + 0.3 * Math.sin(time * 2 + i);
      ctx.fillStyle = i % 3 === 0 ? '#ffd28a' : '#ff7a2a';
      ctx.beginPath();
      ctx.arc(ex, ey, i % 4 === 0 ? 3 : 2, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  function drawTorch(x, time) {
    ctx.fillStyle = PALETTE.torchPole;
    ctx.fillRect(x - 5, FIELD.groundY - 96, 10, 96);
    const flick = Math.sin(time * 9 + x) * 4 + Math.sin(time * 23 + x * 2) * 2;
    const glow = ctx.createRadialGradient(x, FIELD.groundY - 108, 4, x, FIELD.groundY - 108, 52);
    glow.addColorStop(0, 'rgba(255, 190, 80, 0.55)');
    glow.addColorStop(1, 'rgba(255, 120, 20, 0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(x, FIELD.groundY - 108, 52, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = PALETTE.flameEdge;
    ctx.beginPath();
    ctx.moveTo(x - 13, FIELD.groundY - 96);
    ctx.quadraticCurveTo(x - 16, FIELD.groundY - 132 + flick, x + flick * 0.4, FIELD.groundY - 146 + flick);
    ctx.quadraticCurveTo(x + 16, FIELD.groundY - 132 + flick, x + 13, FIELD.groundY - 96);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = PALETTE.flameCore;
    ctx.beginPath();
    ctx.ellipse(x, FIELD.groundY - 112, 6, 14 + flick * 0.3, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  function drawShadow(f) {
    const air = Math.max(0, FIELD.groundY - f.y);
    const s = Math.max(0.35, 1 - air / 500);
    ctx.fillStyle = 'rgba(10, 4, 10, 0.4)';
    ctx.beginPath();
    ctx.ellipse(f.x, FIELD.groundY + 8, 66 * s * (f.def.id === 'frost' ? 1.25 : 1), 10 * s, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  function drawFighter(f, time) {
    const d = f.def;
    const H = d.height;
    const crouchK = f.crouching || f.state === 'crouch' ? 1 : 0;
    const hipY = -H * 0.45 + crouchK * H * 0.17;
    const shoulderY = -H * 0.76 + crouchK * H * 0.15;
    const headY = -H * 0.88 + crouchK * H * 0.14;
    const headR = d.id === 'frost' ? 30 : 26;

    ctx.save();
    if (f.state === 'ko') {
      ctx.translate(f.x, FIELD.groundY - 6);
      ctx.rotate(-f.facing * Math.PI * 0.5 * 0.96);
      ctx.translate(0, -H * 0.32);
      drawBody(f, time, hipY, shoulderY, headY, headR, 0, true);
      ctx.restore();
      return;
    }

    // Glow behind the body so the silhouette lifts off the dark stage.
    // Kept faint: two overlapping glows plus a hit flash used to wash
    // the fighters out in a pale disc.
    const glow = ctx.createRadialGradient(f.x, f.y - H * 0.5, 10, f.x, f.y - H * 0.5, H * 0.72);
    glow.addColorStop(0, d.glow + '2e');
    glow.addColorStop(1, d.glow + '00');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.ellipse(f.x, f.y - H * 0.5, H * 0.6, H * 0.62, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.translate(f.x, f.y);
    ctx.scale(f.facing, 1);
    let lean = 0;
    if (f.state === 'walk') lean = 0.06;
    if (f.state === 'jump') lean = 0.1;
    if (f.state === 'hit') lean = -0.3;
    if (f.state === 'block') lean = -0.08;
    if (f.state === 'attack') {
      const move = f.attackId;
      if (move === 'heavy' || move === 'airHeavy') lean = f.attackT < 14 ? -0.16 : 0.24;
      else if (move === 'low') lean = 0.14;
      else lean = 0.12;
    }
    if (f.state === 'win') lean = -0.08;
    ctx.rotate(lean);

    // Rage aura: a flickering jagged ring around the body.
    if (f.rage && f.state !== 'ko') {
      ctx.strokeStyle = d.glow;
      ctx.globalAlpha = 0.5 + 0.3 * Math.sin(time * 11);
      ctx.lineWidth = 4;
      ctx.beginPath();
      for (let i = 0; i <= 12; i += 1) {
        const a = (i / 12) * Math.PI * 2;
        const wob = 1 + 0.06 * Math.sin(time * 13 + i * 2.4);
        const rx = Math.cos(a) * 62 * wob;
        const ry = -H * 0.5 + Math.sin(a) * H * 0.52 * wob;
        if (i === 0) ctx.moveTo(rx, ry);
        else ctx.lineTo(rx, ry);
      }
      ctx.closePath();
      ctx.stroke();
      ctx.globalAlpha = 1;
    }

    drawBody(f, time, hipY, shoulderY, headY, headR, crouchK, false);
    ctx.restore();

    // Hit flash: a soft white bloom over the torso for a few frames.
    // Kept small and translucent so the body still reads through it.
    if (f.hitFlash > 0) {
      ctx.globalAlpha = Math.min(0.3, f.hitFlash / 8);
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.ellipse(f.x, f.y - H * 0.55, 30, H * 0.18, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;
    }
  }

  // The body itself, drawn facing right in local space (the caller mirrors
  // it). `lying` draws the same shapes rotated flat for the KO pose.
  function drawBody(f, time, hipY, shoulderY, headY, headR, crouchK, lying) {
    const d = f.def;
    const H = d.height;
    const swing = Math.sin(f.walkPhase) * (f.state === 'walk' ? 16 : 0);
    const idleBob = Math.sin(time * 2.2 + (d.id === 'frost' ? 1.4 : 0)) * 3;
    const bob = f.state === 'idle' ? idleBob : 0;
    const airTuck = f.state === 'jump' || (f.state === 'attack' && (f.attackId === 'airJab' || f.attackId === 'airHeavy'));

    // Legs — drawn thick so the fighters read as bodies, not sticks.
    const legColor = d.dark;
    const hipX = 0;
    const footY = 0;
    const kneeY = hipY / 2 + 8;
    if (lying) {
      limb(ctx, hipX, hipY, -H * 0.28, footY - 6, 19, legColor);
      limb(ctx, hipX, hipY, -H * 0.24, footY - 22, 19, d.cloth);
    } else if (airTuck) {
      limb(ctx, hipX - 6, hipY, -26, hipY + 62, 19, legColor);
      limb(ctx, hipX + 6, hipY, 24, hipY + 58, 19, d.cloth);
    } else if (crouchK) {
      limb(ctx, hipX - 8, hipY, -34, footY, 19, legColor);
      limb(ctx, hipX + 8, hipY, 36, footY, 19, d.cloth);
    } else {
      limb(ctx, hipX - 7, hipY, -14 + swing, footY, 19, legColor);
      limb(ctx, hipX + 7, hipY, 16 - swing, footY, 19, d.cloth);
    }

    // Torso: robe for Ember, broad armour for Frost.
    ctx.fillStyle = d.cloth;
    ctx.beginPath();
    if (d.id === 'ember') {
      ctx.moveTo(-30, shoulderY + bob);
      ctx.lineTo(30, shoulderY + bob);
      ctx.lineTo(24, hipY + 4);
      ctx.lineTo(-24, hipY + 4);
    } else {
      ctx.moveTo(-44, shoulderY + bob);
      ctx.lineTo(44, shoulderY + bob);
      ctx.lineTo(38, hipY + 4);
      ctx.lineTo(-38, hipY + 4);
    }
    ctx.closePath();
    ctx.fill();
    // Sash / belt.
    ctx.fillStyle = d.accent;
    ctx.fillRect(-30, hipY - 12, 60, 10);
    if (d.id === 'frost') {
      // Pauldrons.
      ctx.fillStyle = d.main;
      ctx.beginPath();
      ctx.arc(-34, shoulderY + 8 + bob, 20, 0, Math.PI * 2);
      ctx.arc(34, shoulderY + 8 + bob, 20, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = d.dark;
      ctx.fillRect(-40, shoulderY + 26 + bob, 80, 8);
    }

    // Rim light along the top of the shoulders and head.
    ctx.strokeStyle = d.rim;
    ctx.globalAlpha = 0.85;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(0, headY + bob, headR + 2, Math.PI * 1.15, Math.PI * 1.85);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(-30, shoulderY + bob);
    ctx.quadraticCurveTo(0, shoulderY - 8 + bob, 30, shoulderY + bob);
    ctx.stroke();
    ctx.globalAlpha = 1;

    // Head.
    ctx.fillStyle = d.skin;
    ctx.beginPath();
    ctx.arc(0, headY + bob, headR, 0, Math.PI * 2);
    ctx.fill();
    if (d.id === 'ember') {
      ctx.fillStyle = d.hair;
      ctx.beginPath();
      ctx.arc(0, headY - 6 + bob, headR + 1, Math.PI, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = d.main;
      ctx.fillRect(-headR, headY - 8 + bob, headR * 2, 7);
      // Flowing scarf tails.
      ctx.strokeStyle = d.accent;
      ctx.lineWidth = 7;
      ctx.lineCap = 'round';
      const wave = Math.sin(time * 5) * 8;
      ctx.beginPath();
      ctx.moveTo(-headR + 4, headY + 2 + bob);
      ctx.quadraticCurveTo(-headR - 34, headY + 6 + wave, -headR - 58, headY + 22 + wave);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(-headR + 4, headY + 10 + bob);
      ctx.quadraticCurveTo(-headR - 28, headY + 18 + wave * 0.6, -headR - 46, headY + 34 + wave * 0.6);
      ctx.stroke();
      // Glowing eyes.
      ctx.fillStyle = '#ffdf6b';
      ctx.beginPath();
      ctx.arc(10, headY - 2 + bob, 3.4, 0, Math.PI * 2);
      ctx.arc(20, headY - 2 + bob, 3.4, 0, Math.PI * 2);
      ctx.fill();
    } else {
      // Horned helmet.
      ctx.fillStyle = d.main;
      ctx.beginPath();
      ctx.arc(0, headY - 4 + bob, headR + 2, Math.PI, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#eef7ff';
      ctx.beginPath();
      ctx.moveTo(-headR + 2, headY - 14 + bob);
      ctx.quadraticCurveTo(-headR - 26, headY - 44 + bob, -headR - 40, headY - 30 + bob);
      ctx.quadraticCurveTo(-headR - 22, headY - 26 + bob, -headR + 2, headY - 6 + bob);
      ctx.closePath();
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(headR - 2, headY - 14 + bob);
      ctx.quadraticCurveTo(headR + 26, headY - 44 + bob, headR + 40, headY - 30 + bob);
      ctx.quadraticCurveTo(headR + 22, headY - 26 + bob, headR - 2, headY - 6 + bob);
      ctx.closePath();
      ctx.fill();
      // Glowing eyes under the helm.
      ctx.fillStyle = '#8fe8ff';
      ctx.beginPath();
      ctx.arc(9, headY + 2 + bob, 4, 0, Math.PI * 2);
      ctx.arc(21, headY + 2 + bob, 4, 0, Math.PI * 2);
      ctx.fill();
      // Frost beard.
      ctx.fillStyle = '#dceeff';
      ctx.beginPath();
      ctx.moveTo(-12, headY + 12 + bob);
      ctx.lineTo(14, headY + 12 + bob);
      ctx.lineTo(2, headY + 34 + bob);
      ctx.closePath();
      ctx.fill();
    }

    drawWeapon(f, time, shoulderY, headY, bob, crouchK, lying);
  }

  function drawWeapon(f, time, shoulderY, headY, bob, crouchK, lying) {
    const d = f.def;
    const sx = 6;
    const sy = shoulderY + 18 + bob;
    if (lying) {
      // Weapon dropped beside the fallen body.
      ctx.save();
      ctx.translate(-40, 26);
      ctx.rotate(0.5);
      if (d.id === 'ember') {
        ctx.fillStyle = '#dfe6ee';
        ctx.fillRect(0, -4, 120, 7);
        ctx.fillStyle = '#5a3a22';
        ctx.fillRect(-24, -5, 26, 9);
      } else {
        ctx.fillStyle = '#5a3a22';
        ctx.fillRect(0, -5, 110, 10);
        ctx.fillStyle = '#9fd8f2';
        ctx.fillRect(96, -26, 52, 52);
      }
      ctx.restore();
      return;
    }

    const st = f.state;
    const at = f.attackT || 0;
    let angle = 0.9;
    let handX = 34;
    let handY = sy + 26;
    if (st === 'idle' || st === 'walk') {
      angle = 0.95 + Math.sin(time * 2 + (d.id === 'frost' ? 1 : 0)) * 0.05;
      handX = 34;
      handY = sy + 30;
    } else if (st === 'jump') {
      angle = 0.5;
      handX = 40;
      handY = sy + 10;
    } else if (st === 'block') {
      angle = -1.15;
      handX = 56;
      handY = sy + 6;
    } else if (st === 'hit') {
      angle = 2.35;
      handX = -14;
      handY = sy + 2;
    } else if (st === 'win') {
      angle = -2.7;
      handX = 30;
      handY = sy - 14;
    } else if (st === 'attack') {
      const move = f.attackId;
      const spec = move ? moveOf(f.def.id, move) : null;
      if (move === 'jab' || move === 'airJab') {
        angle = 0.06;
        handX = 66;
        handY = sy + 4;
      } else if (move === 'heavy' || move === 'airHeavy') {
        if (at < (spec ? spec.startup : 14)) {
          angle = -2.1;
          handX = 6;
          handY = sy - 30;
        } else {
          angle = 0.4;
          handX = 62;
          handY = sy + 22;
        }
      } else if (move === 'low') {
        angle = 0.25;
        handX = 58;
        handY = sy + 52;
      } else if (move === 'surge') {
        angle = -0.5;
        handX = 44;
        handY = sy - 6;
      }
    }

    // Front arm to the hand.
    limb(ctx, 10, sy + 6, handX, handY, 15, d.skin);
    ctx.save();
    ctx.translate(handX, handY);
    ctx.rotate(angle);
    if (d.id === 'ember') {
      ctx.fillStyle = '#5a3a22';
      ctx.fillRect(-8, -10, 30, 20);
      const blade = ctx.createLinearGradient(22, 0, 168, 0);
      blade.addColorStop(0, '#e8eef4');
      blade.addColorStop(1, '#9fb2c4');
      ctx.fillStyle = blade;
      ctx.beginPath();
      ctx.moveTo(22, -10);
      ctx.lineTo(158, -5);
      ctx.lineTo(170, 0);
      ctx.lineTo(158, 5);
      ctx.lineTo(22, 10);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = 'rgba(255, 210, 138, 0.9)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(22, 0);
      ctx.lineTo(168, 0);
      ctx.stroke();
    } else {
      // A lighter handle so the hammer head never reads as a floating box.
      ctx.fillStyle = '#7a5230';
      ctx.fillRect(-14, -7, 150, 14);
      ctx.fillStyle = '#9fd8f2';
      rr(ctx, 118, -34, 62, 68, 8);
      ctx.fill();
      ctx.fillStyle = '#5a87a8';
      ctx.fillRect(118, -8, 62, 10);
      ctx.strokeStyle = 'rgba(207, 238, 255, 0.9)';
      ctx.lineWidth = 2;
      ctx.strokeRect(118, -34, 62, 68);
    }
    ctx.restore();

    // Block guard: a translucent shield arc in front of the body.
    if (st === 'block') {
      ctx.globalAlpha = 0.4 + 0.12 * Math.sin(time * 6);
      ctx.strokeStyle = d.id === 'ember' ? '#ffd28a' : '#9fdcff';
      ctx.lineWidth = 7;
      ctx.beginPath();
      ctx.arc(64, -150, 92, -Math.PI * 0.42, Math.PI * 0.42);
      ctx.stroke();
      ctx.globalAlpha = 1;
    }
  }

  function drawProjectile(p, time) {
    if (p.kind === 'fireball') {
      const pulse = 1 + 0.12 * Math.sin(time * 18);
      const g = ctx.createRadialGradient(p.x, p.y, 4, p.x, p.y, 78 * pulse);
      g.addColorStop(0, '#fff6c8');
      g.addColorStop(0.4, '#ffb03a');
      g.addColorStop(1, 'rgba(255, 90, 20, 0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(p.x, p.y, 78 * pulse, 0, Math.PI * 2);
      ctx.fill();
      // Tail first, then the bright core on top, so the core stays a
      // full disc instead of a crescent eaten by its own trail.
      ctx.fillStyle = '#ff5a1e';
      for (let i = 1; i <= 4; i += 1) {
        ctx.globalAlpha = 0.5 - i * 0.1;
        ctx.beginPath();
        ctx.arc(p.x - p.vx * 0.02 * i, p.y + Math.sin(time * 10 + i) * 4, 26 - i * 3, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
      ctx.fillStyle = '#fff6c8';
      ctx.beginPath();
      ctx.arc(p.x, p.y, 28 * pulse, 0, Math.PI * 2);
      ctx.fill();
    } else {
      // Ice wave: a rolling wall of shards along the ground.
      for (let i = 0; i < 5; i += 1) {
        const sx = p.x - (p.vx > 0 ? 1 : -1) * i * 22;
        const sh = 46 + ((i * 37) % 30);
        ctx.fillStyle = i % 2 === 0 ? '#bfe9ff' : '#7fd4ff';
        ctx.beginPath();
        ctx.moveTo(sx - 16, FIELD.groundY);
        ctx.lineTo(sx, FIELD.groundY - sh - Math.sin(time * 12 + i) * 6);
        ctx.lineTo(sx + 16, FIELD.groundY);
        ctx.closePath();
        ctx.fill();
      }
      ctx.fillStyle = 'rgba(255, 255, 255, 0.75)';
      ctx.beginPath();
      ctx.ellipse(p.x, FIELD.groundY - 8, 52, 8, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function healthBar(f, x, y, w, mirror) {
    const d = f.def;
    const key = d.id;
    displayHp[key] += (f.hp - displayHp[key]) * 0.12;
    if (Math.abs(displayHp[key] - f.hp) < 0.15) displayHp[key] = f.hp;
    ctx.fillStyle = PALETTE.hudBg;
    rr(ctx, x - 4, y - 4, w + 8, 38, 10);
    ctx.fill();
    ctx.strokeStyle = PALETTE.hudBorder;
    ctx.lineWidth = 3;
    ctx.stroke();
    // Trailing white damage bar, then the live bar. For a mirrored bar
    // the lost health sits to the left of the live fill.
    const frac = Math.max(0, displayHp[key] / 100);
    const live = Math.max(0, f.hp / 100);
    ctx.fillStyle = '#3a1420';
    ctx.fillRect(x, y, w, 30);
    ctx.fillStyle = '#f4f0e8';
    if (mirror) ctx.fillRect(x + w * (1 - frac), y, w * (frac - live), 30);
    else ctx.fillRect(x + w * live, y, w * (frac - live), 30);
    const grad = ctx.createLinearGradient(x, 0, x + w, 0);
    grad.addColorStop(0, d.main);
    grad.addColorStop(1, d.accent);
    ctx.fillStyle = grad;
    if (mirror) ctx.fillRect(x + w * (1 - live), y, w * live, 30);
    else ctx.fillRect(x, y, w * live, 30);
    // Segment ticks.
    ctx.strokeStyle = 'rgba(10, 4, 10, 0.55)';
    ctx.lineWidth = 2;
    for (let i = 1; i < 4; i += 1) {
      const sx = x + (w / 4) * i;
      ctx.beginPath();
      ctx.moveTo(sx, y);
      ctx.lineTo(sx, y + 30);
      ctx.stroke();
    }
    if (f.hp <= 0) {
      ctx.strokeStyle = '#ff4a3c';
      ctx.lineWidth = 3;
      ctx.strokeRect(x, y, w, 30);
    }
  }

  function drawHud(world, time) {
    const [a, b] = world.fighters;
    healthBar(a, 40, 30, 520, false);
    healthBar(b, 720, 30, 520, true);
    text(ctx, 'EMBER', 44, 16, 26, '#ffb03a', 900, 'left');
    text(ctx, 'FROST', 1236, 16, 26, '#7fd4ff', 900, 'right');
    if (a.rage) text(ctx, 'RAGE', 44, 118, 17, '#ff5a2a', 900, 'left');
    if (b.rage) text(ctx, 'RAGE', 1236, 118, 17, '#6fc4ff', 900, 'right');
    // Round stars sit beside the names, clear of the meters below.
    for (let i = 0; i < 2; i += 1) {
      drawStar(158 + i * 30, 16, 11, i < a.wins ? '#ffcf3d' : 'rgba(255,255,255,0.25)');
      drawStar(1122 - i * 30, 16, 11, i < b.wins ? '#ffcf3d' : 'rgba(255,255,255,0.25)');
    }
    // Timer.
    ctx.fillStyle = PALETTE.hudBg;
    ctx.beginPath();
    ctx.arc(640, 48, 37, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#fff3df';
    ctx.lineWidth = 4;
    ctx.stroke();
    const left = Math.max(0, Math.ceil(world.timerFrames / 60));
    text(ctx, String(left), 640, 50, 42, left <= 10 ? '#ff5a3c' : '#fff3df', 900);
    text(ctx, `ROUND ${world.round}`, 640, 104, 18, '#fff3df', 800);

    // Surge meters under the health bars.
    drawMeter(a, 40, 72, 520, false, time);
    drawMeter(b, 720, 72, 520, true, time);

    // Combo counters float beside the attacker.
    for (const f of world.fighters) {
      if (f.combo >= 2 && f.comboTimer > 0) {
        const alpha = Math.min(1, f.comboTimer / 20);
        ctx.globalAlpha = alpha;
        text(ctx, `HITS x${f.combo}`, f.x, f.y - f.def.height - 46, 32, '#ffcf3d', 900);
        ctx.globalAlpha = 1;
      }
    }
  }

  function drawStar(cx, cy, r, color) {
    ctx.fillStyle = color;
    ctx.beginPath();
    for (let i = 0; i < 10; i += 1) {
      const a = (i / 10) * Math.PI * 2 - Math.PI / 2;
      const rad = i % 2 === 0 ? r : r * 0.45;
      const px = cx + Math.cos(a) * rad;
      const py = cy + Math.sin(a) * rad;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();
  }

  function drawMeter(f, x, y, w, mirror, time) {
    const d = f.def;
    ctx.fillStyle = 'rgba(10, 4, 10, 0.7)';
    rr(ctx, x, y, w, 12, 6);
    ctx.fill();
    const frac = f.meter / 100;
    const full = f.meter >= 100;
    const glow = full ? 0.6 + 0.4 * Math.sin(time * 8) : 1;
    ctx.globalAlpha = glow;
    ctx.fillStyle = d.meter;
    if (mirror) ctx.fillRect(x + w * (1 - frac), y, w * frac, 12);
    else ctx.fillRect(x, y, w * frac, 12);
    ctx.globalAlpha = 1;
    text(ctx, full ? 'SURGE — FULL' : 'SURGE', mirror ? x + w : x, y + 26, 13, full ? '#ffe94a' : '#c9a98f', 800, mirror ? 'right' : 'left');
  }

  function drawBanner(world) {
    if (world.phase === 'intro') {
      if (world.phaseT < 45) {
        const s = 1 + Math.max(0, 12 - world.phaseT) * 0.06;
        ctx.save();
        ctx.translate(640, 300);
        ctx.scale(s, s);
        text(ctx, `ROUND ${world.round}`, 0, 0, 92, '#ffcf3d', 900);
        ctx.restore();
      } else {
        text(ctx, 'FIGHT!', 640, 300, 110, '#ffffff', 900);
      }
    } else if (world.phase === 'roundEnd') {
      const big = world.timeUp ? 'TIME UP' : 'K.O.';
      const s = 1 + Math.max(0, 10 - world.phaseT) * 0.08;
      ctx.save();
      ctx.translate(640, 280);
      ctx.scale(s, s);
      text(ctx, big, 0, 0, 130, world.timeUp ? '#fff3df' : '#ff4a3c', 900);
      ctx.restore();
      const winner = world.fighters.find((f) => f.def.id === world.roundWinnerId);
      if (winner && world.phaseT > 24) {
        text(ctx, `${winner.def.name} takes the round`, 640, 380, 34, '#fff3df', 800);
      }
    }
  }

  function drawTitle(world, time, mode) {
    buttons = [];
    const [e, fr] = titlePair;
    e.walkPhase = time * 1.4;
    fr.walkPhase = time * 1.4 + 2;
    drawShadow(e);
    drawShadow(fr);
    drawFighter(e, time);
    drawFighter(fr, time);

    text(ctx, 'EMBER vs FROST', 640, 118, 96, '#ffb03a', 900);
    text(ctx, '— TWIN DUEL —', 640, 178, 32, '#fff3df', 800);
    text(ctx, 'Best of 3 — first to 2 rounds', 640, 216, 22, '#fff3df', 700);

    const modeY = 258;
    const cpuSel = mode === 'cpu';
    ctx.fillStyle = cpuSel ? '#ffcf3d' : '#241031';
    rr(ctx, 440, modeY, 180, 52, 12);
    ctx.fill();
    ctx.strokeStyle = cpuSel ? '#fff3df' : '#8a6f7f';
    ctx.lineWidth = 3;
    ctx.stroke();
    text(ctx, 'VS CPU', 530, modeY + 27, 26, cpuSel ? '#241031' : '#fff3df', 900, 'center', 2);
    ctx.fillStyle = !cpuSel ? '#ffcf3d' : '#241031';
    rr(ctx, 660, modeY, 180, 52, 12);
    ctx.fill();
    ctx.strokeStyle = !cpuSel ? '#fff3df' : '#8a6f7f';
    ctx.lineWidth = 3;
    ctx.stroke();
    text(ctx, '2P LOCAL', 750, modeY + 27, 26, !cpuSel ? '#241031' : '#fff3df', 900, 'center', 2);
    buttons.push({ id: 'cpu', x: 440, y: modeY, w: 180, h: 52 });
    buttons.push({ id: '2p', x: 660, y: modeY, w: 180, h: 52 });

    // Controls, two columns. Kept clear of the fighters standing at the
    // screen edges: the columns end well before either fighter's weapon.
    const cy = 356;
    text(ctx, 'P1 — EMBER', 400, cy, 26, '#ffb03a', 900, 'left');
    text(ctx, 'P2 — FROST', 830, cy, 26, '#7fd4ff', 900, 'left');
    const p1 = ['A / D — Move', 'W — Jump', 'S — Crouch / low block', 'F — Jab', 'G — Heavy', 'H — Surge (full meter)', 'Shift / double-tap — Dash'];
    const p2 = ['← / → — Move', '↑ — Jump', '↓ — Crouch / low block', ', — Jab', '. — Heavy', '/ — Surge (full meter)', 'double-tap ← / → — Dash'];
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    p1.forEach((line, i) => {
      ctx.font = `600 19px ${FONT}`;
      ctx.fillStyle = '#fff3df';
      ctx.fillText(line, 400, cy + 32 + i * 27);
    });
    p2.forEach((line, i) => {
      ctx.font = `600 19px ${FONT}`;
      ctx.fillStyle = '#fff3df';
      ctx.fillText(line, 830, cy + 32 + i * 27);
    });
    text(ctx, 'Hold AWAY from your rival to block — crouch to block low kicks', 640, 596, 20, '#ffe94a', 700);
    text(ctx, 'Air attacks: jump + jab / heavy   •   Counter-hits deal bonus damage', 640, 622, 18, '#c9a98f', 600);

    ctx.fillStyle = '#ff5a1e';
    rr(ctx, 490, 648, 300, 56, 14);
    ctx.fill();
    ctx.strokeStyle = '#fff3df';
    ctx.lineWidth = 3;
    ctx.stroke();
    text(ctx, 'START FIGHT', 640, 677, 34, '#ffffff', 900);
    buttons.push({ id: 'start', x: 490, y: 648, w: 300, h: 56 });
  }

  function drawMatchEnd(world) {
    const winner = world.fighters.find((f) => f.def.id === world.winnerId);
    const loser = world.fighters.find((f) => f.def.id !== world.winnerId);
    if (!winner) return;
    text(ctx, 'MATCH END', 640, 92, 22, '#c9a98f', 800);
    text(ctx, `${winner.def.name} WINS`, 640, 204, 100, winner.def.id === 'ember' ? '#ffb03a' : '#7fd4ff', 900);
    ctx.fillStyle = 'rgba(22, 10, 24, 0.6)';
    rr(ctx, 500, 274, 280, 52, 12);
    ctx.fill();
    text(ctx, `Rounds ${winner.wins} — ${loser.wins}`, 640, 300, 36, '#fff3df', 800);
    text(ctx, 'Press Enter to fight again', 640, 342, 24, '#fff3df', 700);
    ctx.fillStyle = '#ff5a1e';
    rr(ctx, 490, 380, 300, 56, 14);
    ctx.fill();
    ctx.strokeStyle = '#fff3df';
    ctx.lineWidth = 3;
    ctx.stroke();
    text(ctx, 'FIGHT AGAIN', 640, 409, 30, '#ffffff', 900);
    buttons.push({ id: 'again', x: 490, y: 380, w: 300, h: 56 });
  }

  function drawPause() {
    ctx.fillStyle = 'rgba(10, 5, 15, 0.74)';
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    text(ctx, 'PAUSED', 640, 240, 84, '#fff3df', 900);
    text(ctx, 'P1  A/D move · W jump · S crouch · F jab · G heavy · H Surge', 640, 330, 22, '#fff3df', 700);
    text(ctx, 'P2  ←/→ move · ↑ jump · ↓ crouch · , jab · . heavy · / Surge', 640, 362, 22, '#fff3df', 700);
    text(ctx, 'Press P to resume   •   M to mute', 640, 410, 22, '#c9a98f', 700);
  }

  return {
    draw(view) {
      const { world, fx, screen, time, mode } = view;
      buttons = [];
      ctx.save();
      ctx.clearRect(0, 0, FIELD.width, FIELD.height);
      const shake = fx.shakeOffset();
      ctx.translate(shake.x, shake.y);
      drawStage(time);

      if (screen === 'title') {
        drawTitle(world, time, mode);
        ctx.restore();
        return;
      }

      for (const f of world.fighters) drawShadow(f);
      for (const f of world.fighters) drawFighter(f, time);
      for (const p of world.projectiles) drawProjectile(p, time);
      fx.draw(ctx);

      if (screen !== 'matchEnd') drawHud(world, time);
      drawBanner(world);

      // Low-health pulse at the screen edges while either fighter rages.
      const raging = world.fighters.some((f) => f.rage && f.hp > 0);
      if (raging && world.phase === 'fight') {
        const pulse = 0.1 + 0.06 * Math.sin(time * 6);
        const edge = ctx.createRadialGradient(640, 360, 300, 640, 360, 720);
        edge.addColorStop(0, 'rgba(255, 60, 30, 0)');
        edge.addColorStop(1, `rgba(255, 60, 30, ${pulse})`);
        ctx.fillStyle = edge;
        ctx.fillRect(0, 0, FIELD.width, FIELD.height);
      }

      if (screen === 'matchEnd') drawMatchEnd(world);
      if (screen === 'pause') drawPause();
      ctx.restore();
    },
    buttons() {
      return buttons;
    },
  };
}
