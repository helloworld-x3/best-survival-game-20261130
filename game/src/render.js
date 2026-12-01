// Emberhollow rendering: the hollow itself, its creatures and buildings,
// day-night light, weather, and the HUD. Everything is drawn with canvas
// paths in a muted, earthy palette — moss, bark, rust, ember orange —
// so the interface and the world share one art style.

import { COSTS, FIRE, PHASES, VIEW, WORLD } from './config.js';
import { darknessAt } from './world.js';
import { clamp, lerp } from './random.js';

const INK = '#20241c';
const PARCH = '#efe6d0';
const PANEL = 'rgba(24, 28, 20, 0.78)';
const PANEL_EDGE = 'rgba(239, 230, 208, 0.28)';

let lightCanvas = null;

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function panel(ctx, x, y, w, h) {
  ctx.fillStyle = PANEL;
  roundRect(ctx, x, y, w, h, 8);
  ctx.fill();
  ctx.strokeStyle = PANEL_EDGE;
  ctx.lineWidth = 1;
  ctx.stroke();
}

// ---- world pieces -------------------------------------------------------

function drawGround(ctx, world, cam, time) {
  ctx.fillStyle = '#6b8753';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);

  // Soft meadow patches, fixed to the world so they slide with the camera.
  ctx.save();
  for (let i = 0; i < world.decor.length; i += 12) {
    const d = world.decor[i];
    const sx = d.x - cam.x;
    const sy = d.y - cam.y;
    if (sx < -90 || sy < -90 || sx > VIEW.width + 90 || sy > VIEW.height + 90) continue;
    ctx.fillStyle = i % 24 === 0 ? 'rgba(146, 164, 96, 0.35)' : 'rgba(84, 106, 62, 0.30)';
    ctx.beginPath();
    ctx.ellipse(sx, sy, 46 + d.size * 6, 26 + d.size * 3.4, d.kind, 0, 6.29);
    ctx.fill();
  }
  ctx.restore();

  // Grass tufts, pebbles and fallen leaves.
  for (const d of world.decor) {
    const sx = d.x - cam.x;
    const sy = d.y - cam.y;
    if (sx < -16 || sy < -16 || sx > VIEW.width + 16 || sy > VIEW.height + 16) continue;
    if (d.kind === 0) {
      ctx.strokeStyle = `rgba(52, 74, 38, ${0.5 + d.shade / 60})`;
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(sx, sy);
      ctx.lineTo(sx - 2.5, sy - d.size);
      ctx.moveTo(sx + 2, sy);
      ctx.lineTo(sx + 3.5, sy - d.size * 0.85);
      ctx.moveTo(sx - 1, sy);
      ctx.lineTo(sx - 0.5, sy - d.size * 1.15);
      ctx.stroke();
    } else if (d.kind === 1) {
      ctx.fillStyle = `rgba(140, 138, 128, ${0.55 + d.shade / 80})`;
      ctx.beginPath();
      ctx.ellipse(sx, sy, d.size * 0.7, d.size * 0.45, 0, 0, 6.29);
      ctx.fill();
    } else if (d.kind === 2) {
      ctx.fillStyle = `rgba(168, 124, 62, ${0.4 + d.shade / 70})`;
      ctx.beginPath();
      ctx.ellipse(sx, sy, d.size * 0.55, d.size * 0.3, d.kind * 1.7, 0, 6.29);
      ctx.fill();
    } else {
      ctx.fillStyle = 'rgba(240, 236, 210, 0.5)';
      ctx.beginPath();
      ctx.arc(sx, sy, 1.4, 0, 6.29);
      ctx.fill();
    }
  }

  // The hollow's edge: a dark treeline vignette at the world border.
  ctx.strokeStyle = 'rgba(30, 42, 26, 0.85)';
  ctx.lineWidth = 26;
  ctx.strokeRect(-cam.x - 13, -cam.y - 13, WORLD.width + 26, WORLD.height + 26);
}

function drawTree(ctx, n, sx, sy, time) {
  const sway = Math.sin(time * 0.7 + n.sway) * 1.6;
  // Shadow
  ctx.fillStyle = 'rgba(20, 30, 16, 0.28)';
  ctx.beginPath();
  ctx.ellipse(sx + 6, sy + 4, 20 * n.scale, 7 * n.scale, 0, 0, 6.29);
  ctx.fill();
  // Trunk
  ctx.fillStyle = '#5d4630';
  ctx.fillRect(sx - 3.4 * n.scale, sy - 14 * n.scale, 6.8 * n.scale, 15 * n.scale);
  ctx.fillStyle = '#4c3826';
  ctx.fillRect(sx + 0.6 * n.scale, sy - 14 * n.scale, 2.6 * n.scale, 15 * n.scale);
  if (n.pine) {
    const tiers = ['#33513a', '#3c5f43', '#466e4d'];
    for (let i = 0; i < 3; i += 1) {
      const w = (30 - i * 7) * n.scale;
      const top = sy - (52 - i * 13) * n.scale;
      ctx.fillStyle = tiers[i];
      ctx.beginPath();
      ctx.moveTo(sx - w / 2 + sway * (i + 1) * 0.4, top + 20 * n.scale);
      ctx.lineTo(sx + sway * (i + 1) * 0.4, top);
      ctx.lineTo(sx + w / 2 + sway * (i + 1) * 0.4, top + 20 * n.scale);
      ctx.closePath();
      ctx.fill();
    }
  } else {
    const greens = ['#4d7038', '#5b8142', '#67904d'];
    const blobs = [[0, -38, 19], [-13, -28, 14], [13, -29, 15]];
    for (let i = 0; i < blobs.length; i += 1) {
      ctx.fillStyle = greens[i];
      ctx.beginPath();
      ctx.arc(sx + blobs[i][0] * n.scale + sway, sy + blobs[i][1] * n.scale, blobs[i][2] * n.scale, 0, 6.29);
      ctx.fill();
    }
    ctx.fillStyle = 'rgba(220, 90, 70, 0.8)';
    for (let i = 0; i < 3; i += 1) {
      ctx.beginPath();
      ctx.arc(sx + Math.sin(n.sway * 7 + i * 2.4) * 14 * n.scale + sway, sy - (30 + (i % 2) * 8) * n.scale, 2.1, 0, 6.29);
      ctx.fill();
    }
  }
  if (n.hp < n.maxHp) drawHpBar(ctx, sx - 16, sy - 66 * n.scale, 32, n.hp / n.maxHp, '#a5793f');
}

function drawRock(ctx, n, sx, sy) {
  ctx.fillStyle = 'rgba(20, 30, 16, 0.25)';
  ctx.beginPath();
  ctx.ellipse(sx + 4, sy + 5, 19 * n.scale, 6.5 * n.scale, 0, 0, 6.29);
  ctx.fill();
  ctx.fillStyle = `rgb(${138 + n.shade}, ${136 + n.shade}, ${128 + n.shade})`;
  ctx.beginPath();
  ctx.moveTo(sx - 18 * n.scale, sy + 3);
  ctx.lineTo(sx - 10 * n.scale, sy - 12 * n.scale);
  ctx.lineTo(sx + 2 * n.scale, sy - 16 * n.scale);
  ctx.lineTo(sx + 15 * n.scale, sy - 6 * n.scale);
  ctx.lineTo(sx + 18 * n.scale, sy + 3);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.16)';
  ctx.beginPath();
  ctx.moveTo(sx - 10 * n.scale, sy - 12 * n.scale);
  ctx.lineTo(sx + 2 * n.scale, sy - 16 * n.scale);
  ctx.lineTo(sx + 6 * n.scale, sy - 4 * n.scale);
  ctx.lineTo(sx - 4 * n.scale, sy - 3 * n.scale);
  ctx.closePath();
  ctx.fill();
  if (n.hp < n.maxHp) drawHpBar(ctx, sx - 16, sy - 30 * n.scale, 32, n.hp / n.maxHp, '#9aa0a4');
}

function drawBush(ctx, n, sx, sy, time) {
  ctx.fillStyle = 'rgba(20, 30, 16, 0.24)';
  ctx.beginPath();
  ctx.ellipse(sx + 3, sy + 4, 17 * n.scale, 6 * n.scale, 0, 0, 6.29);
  ctx.fill();
  const wob = Math.sin(time * 1.3 + n.sway) * 0.8;
  ctx.fillStyle = '#44663a';
  for (const [ox, oy, r] of [[0, -8, 12], [-10, -3, 9], [10, -3, 9]]) {
    ctx.beginPath();
    ctx.arc(sx + ox * n.scale + wob, sy + oy * n.scale, r * n.scale, 0, 6.29);
    ctx.fill();
  }
  ctx.fillStyle = '#527a45';
  ctx.beginPath();
  ctx.arc(sx + wob, sy - 12 * n.scale, 8.5 * n.scale, 0, 6.29);
  ctx.fill();
  if (n.berries > 0) {
    ctx.fillStyle = '#c94f78';
    const spots = [[-7, -10], [5, -15], [9, -5], [-2, -6], [0, -18]];
    for (let i = 0; i < n.berries + 2 && i < spots.length; i += 1) {
      ctx.beginPath();
      ctx.arc(sx + spots[i][0] * n.scale + wob, sy + spots[i][1] * n.scale, 2.6, 0, 6.29);
      ctx.fill();
    }
  }
}

function drawHpBar(ctx, x, y, w, frac, colour) {
  ctx.fillStyle = 'rgba(16, 18, 14, 0.72)';
  ctx.fillRect(x, y, w, 5);
  ctx.fillStyle = colour;
  ctx.fillRect(x + 0.5, y + 0.5, (w - 1) * clamp(frac, 0, 1), 4);
}

function drawCampfire(ctx, b, sx, sy, time) {
  // Warm ground glow, visible even before the darkness pass.
  const glow = ctx.createRadialGradient(sx, sy, 4, sx, sy, 62);
  glow.addColorStop(0, 'rgba(242, 165, 65, 0.34)');
  glow.addColorStop(1, 'rgba(242, 165, 65, 0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(sx, sy, 62, 0, 6.29);
  ctx.fill();
  // Stone ring
  ctx.fillStyle = '#7e7a72';
  for (let i = 0; i < 7; i += 1) {
    const a = (i / 7) * 6.29;
    ctx.beginPath();
    ctx.arc(sx + Math.cos(a) * 15, sy + Math.sin(a) * 10, 3.6, 0, 6.29);
    ctx.fill();
  }
  // Logs
  ctx.strokeStyle = '#5d4630';
  ctx.lineWidth = 4.4;
  ctx.beginPath();
  ctx.moveTo(sx - 10, sy + 3);
  ctx.lineTo(sx + 9, sy - 2);
  ctx.moveTo(sx - 8, sy - 3);
  ctx.lineTo(sx + 10, sy + 4);
  ctx.stroke();
  if (b.fuel > 0) {
    const flick = Math.sin(time * 11 + b.x) * 1.8 + Math.sin(time * 23 + b.y) * 1.1;
    const h = 15 + flick + (b.fuel < 12 ? -4 : 0);
    ctx.fillStyle = '#e2703a';
    ctx.beginPath();
    ctx.moveTo(sx - 7, sy + 2);
    ctx.quadraticCurveTo(sx - 2, sy - h * 0.6, sx + flick * 0.5, sy - h);
    ctx.quadraticCurveTo(sx + 4, sy - h * 0.5, sx + 7, sy + 2);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#f7c65c';
    ctx.beginPath();
    ctx.moveTo(sx - 3.6, sy + 2);
    ctx.quadraticCurveTo(sx, sy - h * 0.45, sx + flick * 0.4, sy - h * 0.62);
    ctx.quadraticCurveTo(sx + 2.4, sy - h * 0.3, sx + 3.6, sy + 2);
    ctx.closePath();
    ctx.fill();
  } else {
    ctx.fillStyle = 'rgba(200, 200, 200, 0.5)';
    ctx.beginPath();
    ctx.arc(sx - 2, sy - 5, 2.4, 0, 6.29);
    ctx.arc(sx + 3, sy - 9, 1.8, 0, 6.29);
    ctx.fill();
  }
}

function drawWall(ctx, b, sx, sy) {
  ctx.fillStyle = 'rgba(20, 30, 16, 0.3)';
  ctx.fillRect(sx - 23, sy + 6, 46, 6);
  const logs = ['#8a6a42', '#7d6039', '#93744a'];
  for (let i = 0; i < 3; i += 1) {
    ctx.fillStyle = logs[i];
    roundRect(ctx, sx - 23, sy - 12 + i * 8, 46, 7, 3.5);
    ctx.fill();
    ctx.fillStyle = 'rgba(0,0,0,0.18)';
    ctx.fillRect(sx - 23, sy - 12 + i * 8 + 5, 46, 2);
  }
  ctx.fillStyle = '#6b5133';
  ctx.fillRect(sx - 21, sy - 16, 4.6, 26);
  ctx.fillRect(sx + 16.4, sy - 16, 4.6, 26);
  if (b.hp < b.maxHp) drawHpBar(ctx, sx - 17, sy - 24, 34, b.hp / b.maxHp, '#b59a6d');
}

function drawSnare(ctx, b, sx, sy) {
  ctx.strokeStyle = '#a5834f';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(sx - 12, sy + 8);
  ctx.lineTo(sx - 4, sy - 12);
  ctx.moveTo(sx + 12, sy + 8);
  ctx.lineTo(sx + 4, sy - 12);
  ctx.stroke();
  ctx.strokeStyle = b.armed ? '#d8c49a' : 'rgba(160, 150, 130, 0.5)';
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.ellipse(sx, sy + 5, 11, 4.6, 0, 0, 6.29);
  ctx.stroke();
  if (!b.armed) {
    ctx.fillStyle = 'rgba(230, 225, 210, 0.75)';
    ctx.font = '10px Verdana, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('sprung', sx, sy - 16);
  }
}

function drawBoar(ctx, c, sx, sy, time) {
  const dir = Math.cos(c.angle) >= 0 ? 1 : -1;
  ctx.fillStyle = 'rgba(20, 30, 16, 0.3)';
  ctx.beginPath();
  ctx.ellipse(sx + 3, sy + 9, 19, 5.5, 0, 0, 6.29);
  ctx.fill();
  const bob = Math.sin(time * 6 + c.x * 0.1) * 0.8;
  ctx.fillStyle = c.flash > 0 ? '#d8c8b8' : '#7d5f43';
  ctx.beginPath();
  ctx.ellipse(sx, sy + bob, 18, 11.5, 0, 0, 6.29);
  ctx.fill();
  ctx.fillStyle = c.flash > 0 ? '#e8ddd2' : '#8d6c4c';
  ctx.beginPath();
  ctx.arc(sx + dir * 16, sy - 2 + bob, 8, 0, 6.29);
  ctx.fill();
  // Snout and tusk
  ctx.fillStyle = '#c9a189';
  ctx.beginPath();
  ctx.ellipse(sx + dir * 22, sy + bob, 4.4, 3.6, 0, 0, 6.29);
  ctx.fill();
  ctx.strokeStyle = '#efe6d0';
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.moveTo(sx + dir * 17, sy + 3 + bob);
  ctx.quadraticCurveTo(sx + dir * 21, sy + 4 + bob, sx + dir * 20, sy - 1 + bob);
  ctx.stroke();
  // Bristles and eye
  ctx.strokeStyle = '#5f4630';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(sx - 8, sy - 10 + bob);
  ctx.lineTo(sx + 6, sy - 11 + bob);
  ctx.stroke();
  ctx.fillStyle = '#191510';
  ctx.beginPath();
  ctx.arc(sx + dir * 13, sy - 4 + bob, 1.6, 0, 6.29);
  ctx.fill();
  ctx.strokeStyle = '#5f4630';
  ctx.lineWidth = 2.4;
  for (const lx of [-10, 8]) {
    ctx.beginPath();
    ctx.moveTo(sx + lx, sy + 9);
    ctx.lineTo(sx + lx, sy + 14);
    ctx.stroke();
  }
  if (c.hp < c.maxHp) drawHpBar(ctx, sx - 15, sy - 22, 30, c.hp / c.maxHp, '#c96f5a');
}

function drawWolf(ctx, c, sx, sy, time, isNight) {
  const dir = Math.cos(c.angle) >= 0 ? 1 : -1;
  ctx.fillStyle = 'rgba(10, 14, 10, 0.38)';
  ctx.beginPath();
  ctx.ellipse(sx + 3, sy + 10, 21, 5.5, 0, 0, 6.29);
  ctx.fill();
  const bob = Math.sin(time * 8 + c.y * 0.1) * 0.9;
  // Tail
  ctx.strokeStyle = c.flash > 0 ? '#cfd6dd' : '#5d6670';
  ctx.lineWidth = 4.6;
  ctx.beginPath();
  ctx.moveTo(sx - dir * 17, sy - 2 + bob);
  ctx.quadraticCurveTo(sx - dir * 26, sy - 6 + bob, sx - dir * 24, sy + 3 + bob);
  ctx.stroke();
  // Body
  ctx.fillStyle = c.flash > 0 ? '#d7dee5' : '#6d767f';
  ctx.beginPath();
  ctx.ellipse(sx, sy + bob, 19, 11, 0, 0, 6.29);
  ctx.fill();
  ctx.fillStyle = c.flash > 0 ? '#e4eaef' : '#7c868f';
  ctx.beginPath();
  ctx.arc(sx + dir * 17, sy - 4 + bob, 8.6, 0, 6.29);
  ctx.fill();
  // Ears
  ctx.fillStyle = c.flash > 0 ? '#d7dee5' : '#626b74';
  for (const ex of [11, 19]) {
    ctx.beginPath();
    ctx.moveTo(sx + dir * ex - 2.6, sy - 10 + bob);
    ctx.lineTo(sx + dir * ex + 0.6, sy - 16 + bob);
    ctx.lineTo(sx + dir * ex + 3, sy - 9 + bob);
    ctx.closePath();
    ctx.fill();
  }
  // Muzzle and glowing eye
  ctx.fillStyle = '#4c545d';
  ctx.beginPath();
  ctx.ellipse(sx + dir * 24, sy - 1 + bob, 4.6, 3.2, 0, 0, 6.29);
  ctx.fill();
  ctx.fillStyle = isNight ? '#ffb03a' : '#2b2b26';
  ctx.beginPath();
  ctx.arc(sx + dir * 15, sy - 6 + bob, isNight ? 1.9 : 1.5, 0, 6.29);
  ctx.fill();
  // Legs
  ctx.strokeStyle = '#565f68';
  ctx.lineWidth = 3;
  for (const lx of [-11, 10]) {
    ctx.beginPath();
    ctx.moveTo(sx + lx, sy + 8);
    ctx.lineTo(sx + lx + Math.sin(time * 9 + lx) * 2, sy + 15);
    ctx.stroke();
  }
  if (c.hp < c.maxHp) drawHpBar(ctx, sx - 15, sy - 26, 30, c.hp / c.maxHp, '#c96f5a');
  if (c.trapped > 0) {
    ctx.fillStyle = '#e8e2d2';
    ctx.font = 'bold 10px Verdana, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('SNARED', sx, sy - 30);
  }
}

function drawPlayer(ctx, p, sx, sy, time) {
  const bob = Math.sin(p.walkCycle) * 1.4;
  ctx.fillStyle = 'rgba(15, 22, 12, 0.36)';
  ctx.beginPath();
  ctx.ellipse(sx + 2, sy + 12, 14, 4.6, 0, 0, 6.29);
  ctx.fill();
  const moving = Math.abs(Math.sin(p.walkCycle)) > 0.2;
  const legSwing = moving ? Math.sin(p.walkCycle) * 4 : 0;
  // Legs and boots
  ctx.strokeStyle = '#4a3b2c';
  ctx.lineWidth = 4.4;
  ctx.beginPath();
  ctx.moveTo(sx - 4, sy + 4 + bob * 0.3);
  ctx.lineTo(sx - 4 + legSwing, sy + 12);
  ctx.moveTo(sx + 4, sy + 4 + bob * 0.3);
  ctx.lineTo(sx + 4 - legSwing, sy + 12);
  ctx.stroke();
  // Rust-red cloak
  ctx.fillStyle = p.hurtTimer > 0 ? '#d87a5e' : '#a34d38';
  ctx.beginPath();
  ctx.moveTo(sx, sy - 16 + bob);
  ctx.quadraticCurveTo(sx - 11, sy - 6 + bob, sx - 8.6, sy + 6 + bob);
  ctx.quadraticCurveTo(sx, sy + 9 + bob, sx + 8.6, sy + 6 + bob);
  ctx.quadraticCurveTo(sx + 11, sy - 6 + bob, sx, sy - 16 + bob);
  ctx.fill();
  ctx.fillStyle = 'rgba(0,0,0,0.16)';
  ctx.fillRect(sx - 1, sy - 8 + bob, 2, 14);
  // Head with hood and scarf
  ctx.fillStyle = '#7c3f2d';
  ctx.beginPath();
  ctx.arc(sx, sy - 15 + bob, 7.6, 0, 6.29);
  ctx.fill();
  ctx.fillStyle = '#e3b98f';
  ctx.beginPath();
  ctx.arc(sx + p.faceX * 2.2, sy - 13.6 + bob, 4.6, 0, 6.29);
  ctx.fill();
  ctx.fillStyle = '#39536b';
  ctx.fillRect(sx - 6.4, sy - 8.6 + bob, 12.8, 3.2);
  // Tool arm: axe, or the stone spear once crafted
  const swingA = p.swingAnim > 0 ? Math.sin((0.22 - p.swingAnim) / 0.22 * Math.PI) * 1.15 : 0;
  const ax = sx + p.faceX * 10;
  const ay = sy - 4 + bob + p.faceY * 5;
  ctx.save();
  ctx.translate(ax, ay);
  ctx.rotate(Math.atan2(p.faceY, p.faceX) + swingA - 0.5);
  if (p.hasSpear) {
    ctx.strokeStyle = '#8a6a42';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(-6, 0);
    ctx.lineTo(17, 0);
    ctx.stroke();
    ctx.fillStyle = '#b9bfc4';
    ctx.beginPath();
    ctx.moveTo(17, -3.4);
    ctx.lineTo(24, 0);
    ctx.lineTo(17, 3.4);
    ctx.closePath();
    ctx.fill();
  } else {
    ctx.strokeStyle = '#8a6a42';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(-3, 0);
    ctx.lineTo(11, 0);
    ctx.stroke();
    ctx.fillStyle = '#9aa0a4';
    ctx.beginPath();
    ctx.moveTo(8, -5);
    ctx.quadraticCurveTo(15, -4, 14, 1);
    ctx.quadraticCurveTo(11, 4, 8, 2);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
}

// ---- the whole frame ------------------------------------------------------

export function drawScene(ctx, world, cam, time) {
  const p = world.player;
  drawGround(ctx, world, cam, time);

  // Everything with a y position paints in y order so canopies overlap feet.
  const drawables = [];
  for (const n of world.nodes) if (!n.gone) drawables.push({ y: n.y, draw: () => {
    const sx = n.x - cam.x; const sy = n.y - cam.y;
    if (sx < -80 || sy < -110 || sx > VIEW.width + 80 || sy > VIEW.height + 60) return;
    if (n.kind === 'tree') drawTree(ctx, n, sx, sy, time);
    else if (n.kind === 'rock') drawRock(ctx, n, sx, sy);
    else drawBush(ctx, n, sx, sy, time);
  } });
  for (const b of world.buildings) drawables.push({ y: b.y + 2, draw: () => {
    const sx = b.x - cam.x; const sy = b.y - cam.y;
    if (b.kind === 'campfire') drawCampfire(ctx, b, sx, sy, time);
    else if (b.kind === 'wall') drawWall(ctx, b, sx, sy);
    else drawSnare(ctx, b, sx, sy);
  } });
  for (const c of world.creatures) drawables.push({ y: c.y + 4, draw: () => {
    const sx = c.x - cam.x; const sy = c.y - cam.y;
    if (c.kind === 'wolf') drawWolf(ctx, c, sx, sy, time, world.clock.phase === 'night');
    else drawBoar(ctx, c, sx, sy, time);
  } });
  drawables.push({ y: p.y + 4, draw: () => drawPlayer(ctx, p, p.x - cam.x, p.y - cam.y, time) });
  drawables.sort((a, b) => a.y - b.y);
  for (const d of drawables) d.draw();

  // Particles and pickup floaters
  for (const pt of world.particles) {
    ctx.globalAlpha = clamp(pt.life / pt.maxLife, 0, 1);
    ctx.fillStyle = pt.colour;
    ctx.beginPath();
    ctx.arc(pt.x - cam.x, pt.y - cam.y, pt.size, 0, 6.29);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  ctx.font = 'bold 12.5px Verdana, sans-serif';
  ctx.textAlign = 'center';
  for (const f of world.floaters) {
    ctx.globalAlpha = clamp(f.life, 0, 1);
    ctx.fillStyle = 'rgba(18, 20, 14, 0.85)';
    ctx.fillText(f.text, f.x - cam.x + 1, f.y - cam.y + 1);
    ctx.fillStyle = f.colour;
    ctx.fillText(f.text, f.x - cam.x, f.y - cam.y);
  }
  ctx.globalAlpha = 1;

  drawWeatherAndLight(ctx, world, cam, time);
}

function drawWeatherAndLight(ctx, world, cam, time) {
  const dark = darknessAt(world.clock.cycle);
  const phase = world.clock.phase;

  // Dusk and dawn wash the world amber before the dark takes it.
  if (phase === 'dusk' || phase === 'dawn') {
    ctx.fillStyle = phase === 'dusk' ? 'rgba(214, 116, 52, 0.13)' : 'rgba(240, 190, 110, 0.10)';
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  }

  if (world.clock.weather === 'rain') {
    ctx.strokeStyle = 'rgba(190, 210, 225, 0.4)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    for (let i = 0; i < 70; i += 1) {
      const rx = ((i * 173 + time * 620) % (VIEW.width + 60)) - 30;
      const ry = ((i * 269 + time * 880) % (VIEW.height + 40)) - 20;
      ctx.moveTo(rx, ry);
      ctx.lineTo(rx - 3.5, ry + 13);
    }
    ctx.stroke();
  }

  if (dark > 0.02) {
    if (!lightCanvas) {
      lightCanvas = document.createElement('canvas');
      lightCanvas.width = VIEW.width;
      lightCanvas.height = VIEW.height;
    }
    const lc = lightCanvas.getContext('2d');
    lc.clearRect(0, 0, VIEW.width, VIEW.height);
    lc.fillStyle = `rgba(9, 13, 30, ${dark * 0.88})`;
    lc.fillRect(0, 0, VIEW.width, VIEW.height);
    lc.globalCompositeOperation = 'destination-out';
    const cut = (x, y, r, strength) => {
      const g = lc.createRadialGradient(x, y, 2, x, y, r);
      g.addColorStop(0, `rgba(0,0,0,${strength})`);
      g.addColorStop(1, 'rgba(0,0,0,0)');
      lc.fillStyle = g;
      lc.beginPath();
      lc.arc(x, y, r, 0, 6.29);
      lc.fill();
    };
    // The survivor carries a small lantern circle of sight.
    cut(world.player.x - cam.x, world.player.y - cam.y, 152, 0.92);
    for (const b of world.buildings) {
      if (b.kind === 'campfire' && b.fuel > 0) {
        cut(b.x - cam.x, b.y - cam.y, FIRE.radius + 46 + Math.sin(time * 9 + b.x) * 5, 0.97);
      }
    }
    lc.globalCompositeOperation = 'source-over';
    ctx.drawImage(lightCanvas, 0, 0);
    // Fireflies / drifting motes in the dark
    if (phase === 'night') {
      ctx.fillStyle = 'rgba(190, 230, 140, 0.75)';
      for (let i = 0; i < 12; i += 1) {
        const fx = ((i * 211 + Math.sin(time * 0.6 + i * 2.1) * 26 + VIEW.width) % VIEW.width);
        const fy = ((i * 149 + Math.cos(time * 0.45 + i) * 18) % VIEW.height + VIEW.height) % VIEW.height;
        ctx.beginPath();
        ctx.arc(fx, fy, 1.5, 0, 6.29);
        ctx.fill();
      }
      // Wolf eyes catch what little light there is, even where the body
      // is lost in the dark: two amber points, drawn over the night.
      for (const c of world.creatures) {
        if (c.kind !== 'wolf') continue;
        const sx = c.x - cam.x;
        const sy = c.y - cam.y;
        if (sx < -30 || sy < -30 || sx > VIEW.width + 30 || sy > VIEW.height + 30) continue;
        const dirX = Math.cos(c.angle);
        const dirY = Math.sin(c.angle);
        const headX = sx + dirX * 17;
        const headY = sy - 4 + dirY * 17;
        const perpX = -dirY;
        const perpY = dirX;
        for (const side of [-3.6, 3.6]) {
          const ex = headX + perpX * side + dirX * 2;
          const ey = headY + perpY * side + dirY * 2;
          ctx.fillStyle = 'rgba(255, 176, 58, 0.28)';
          ctx.beginPath();
          ctx.arc(ex, ey, 5, 0, 6.29);
          ctx.fill();
          ctx.fillStyle = '#ffb03a';
          ctx.beginPath();
          ctx.arc(ex, ey, 1.9, 0, 6.29);
          ctx.fill();
        }
      }
    }
  }

  if (world.clock.weather === 'fog') {
    ctx.fillStyle = 'rgba(214, 220, 214, 0.16)';
    for (let i = 0; i < 5; i += 1) {
      const fx = ((i * 340 + time * 14) % (VIEW.width + 300)) - 150;
      ctx.beginPath();
      ctx.ellipse(fx, 120 + i * 120, 210, 42, 0, 0, 6.29);
      ctx.fill();
    }
  }

  // Cold and pain edge vignettes.
  if (world.player.warmth < 26) {
    const pulse = 0.16 + Math.sin(time * 3) * 0.05 + (26 - world.player.warmth) / 26 * 0.2;
    const g = ctx.createRadialGradient(640, 360, 300, 640, 360, 720);
    g.addColorStop(0, 'rgba(90, 140, 200, 0)');
    g.addColorStop(1, `rgba(90, 140, 200, ${pulse})`);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  }
  if (world.player.health < 30 || world.player.hurtTimer > 0.2) {
    const g = ctx.createRadialGradient(640, 360, 320, 640, 360, 730);
    g.addColorStop(0, 'rgba(160, 30, 20, 0)');
    g.addColorStop(1, `rgba(160, 30, 20, ${world.player.hurtTimer > 0.2 ? 0.3 : 0.2})`);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  }
}

// ---- HUD ------------------------------------------------------------------

function statBar(ctx, x, y, w, label, value, colour, icon) {
  ctx.fillStyle = PARCH;
  ctx.font = 'bold 10.5px Verdana, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(`${icon} ${label}`, x, y + 4);
  ctx.fillStyle = 'rgba(10, 12, 8, 0.85)';
  roundRect(ctx, x + 74, y - 6, w, 11, 5);
  ctx.fill();
  ctx.fillStyle = colour;
  if (value > 0.5) {
    roundRect(ctx, x + 74, y - 6, Math.max(6, w * clamp(value, 0, 100) / 100), 11, 5);
    ctx.fill();
  }
  ctx.fillStyle = PARCH;
  ctx.font = 'bold 10.5px Verdana, sans-serif';
  ctx.fillText(String(Math.ceil(value)), x + 80 + w, y + 4);
}

const ITEM_DEFS = [
  { key: 'wood', label: 'Wood', colour: '#c49a62' },
  { key: 'stone', label: 'Stone', colour: '#c8ccd0' },
  { key: 'berry', label: 'Berry', colour: '#e58aa5' },
  { key: 'rawMeat', label: 'Raw meat', colour: '#e09a86' },
  { key: 'cookedMeat', label: 'Roast meat', colour: '#f0c98a' },
];

function drawItemIcon(ctx, key, x, y) {
  if (key === 'wood') {
    ctx.strokeStyle = '#a5793f';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(x - 8, y + 6);
    ctx.lineTo(x + 8, y - 6);
    ctx.moveTo(x - 6, y + 9);
    ctx.lineTo(x + 10, y - 3);
    ctx.stroke();
  } else if (key === 'stone') {
    ctx.fillStyle = '#a9adb2';
    ctx.beginPath();
    ctx.moveTo(x - 8, y + 6);
    ctx.lineTo(x - 4, y - 5);
    ctx.lineTo(x + 5, y - 7);
    ctx.lineTo(x + 9, y + 4);
    ctx.closePath();
    ctx.fill();
  } else if (key === 'berry') {
    ctx.fillStyle = '#c94f78';
    for (const [ox, oy] of [[-4, 2], [4, 2], [0, -4]]) {
      ctx.beginPath();
      ctx.arc(x + ox, y + oy, 4.4, 0, 6.29);
      ctx.fill();
    }
    ctx.strokeStyle = '#527a45';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(x, y - 6);
    ctx.lineTo(x + 3, y - 10);
    ctx.stroke();
  } else {
    ctx.fillStyle = key === 'rawMeat' ? '#b8574a' : '#9c5a34';
    ctx.beginPath();
    ctx.ellipse(x - 2, y, 8.5, 6, -0.5, 0, 6.29);
    ctx.fill();
    ctx.strokeStyle = '#efe6d0';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(x + 4, y + 3);
    ctx.lineTo(x + 10, y + 8);
    ctx.stroke();
    ctx.fillStyle = '#efe6d0';
    ctx.beginPath();
    ctx.arc(x + 10, y + 8, 2.6, 0, 6.29);
    ctx.fill();
  }
}

export function drawHUD(ctx, world, time) {
  const p = world.player;
  const clock = world.clock;

  // Survival bars, top-left
  panel(ctx, 14, 14, 268, 84);
  ctx.fillStyle = '#f0c98a';
  ctx.font = 'bold 13px Georgia, serif';
  ctx.textAlign = 'left';
  ctx.fillText('EMBERHOLLOW', 26, 36);
  ctx.fillStyle = PARCH;
  ctx.font = '10px Verdana, sans-serif';
  ctx.fillText(p.hasSpear ? 'stone spear in hand' : 'trusty hand axe', 168, 36);
  statBar(ctx, 26, 56, 128, 'HEALTH', p.health, p.health < 30 ? '#e05a41' : '#c94f43', '♥');
  statBar(ctx, 26, 74, 128, 'HUNGER', p.hunger, p.hunger < 30 ? '#e08a41' : '#d9a441', '◍');
  statBar(ctx, 26, 92 - 0, 128, 'WARMTH', p.warmth, p.warmth < 30 ? '#7fb2e0' : '#e2703a', '♨');

  // Day clock, top-centre
  panel(ctx, 502, 14, 276, 58);
  const phaseName = { day: 'DAY', dusk: 'DUSK', night: 'NIGHT', dawn: 'DAWN' }[clock.phase];
  const phaseColour = { day: '#f7c65c', dusk: '#e88a4a', night: '#9db8dd', dawn: '#f0b98a' }[clock.phase];
  ctx.fillStyle = phaseColour;
  ctx.font = 'bold 17px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillText(`Day ${clock.day} — ${phaseName}`, 640, 40);
  // Sun/moon track
  ctx.fillStyle = 'rgba(239, 230, 208, 0.25)';
  roundRect(ctx, 522, 52, 236, 5, 2.5);
  ctx.fill();
  ctx.fillStyle = phaseColour;
  ctx.beginPath();
  ctx.arc(522 + 236 * clock.cycle, 54.5, 5, 0, 6.29);
  ctx.fill();
  ctx.fillStyle = PARCH;
  ctx.font = '10px Verdana, sans-serif';
  ctx.fillText(clock.weather === 'rain' ? 'raining' : clock.weather === 'fog' ? 'foggy' : 'clear', 640, 68 - 0);
  ctx.font = '10px Verdana, sans-serif';

  // Score, top-right
  panel(ctx, 1086, 14, 180, 58);
  ctx.fillStyle = PARCH;
  ctx.font = '10.5px Verdana, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('S C O R E', 1176, 34);
  ctx.fillStyle = '#f0c98a';
  ctx.font = 'bold 21px Georgia, serif';
  ctx.fillText(String(world.score), 1176, 60);

  // Message banner
  if (world.message) {
    ctx.font = '13.5px Verdana, sans-serif';
    const w = ctx.measureText(world.message).width + 34;
    panel(ctx, 640 - w / 2, 84, w, 30);
    ctx.fillStyle = '#f5ecd8';
    ctx.textAlign = 'center';
    ctx.fillText(world.message, 640, 104);
  }

  drawInventoryAndBuildBar(ctx, world);
  drawMinimap(ctx, world);
  drawControlsHint(ctx);
}

function drawInventoryAndBuildBar(ctx, world) {
  const inv = world.inv;
  // Inventory slots, bottom-centre left half
  panel(ctx, 330, 640, 300, 66);
  ctx.fillStyle = PARCH;
  ctx.font = 'bold 9.5px Verdana, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('PACK', 342, 656);
  ITEM_DEFS.forEach((def, i) => {
    const x = 342 + i * 57;
    ctx.fillStyle = 'rgba(239, 230, 208, 0.10)';
    roundRect(ctx, x, 660, 50, 38, 6);
    ctx.fill();
    ctx.strokeStyle = PANEL_EDGE;
    ctx.stroke();
    drawItemIcon(ctx, def.key, x + 15, 677);
    ctx.fillStyle = def.colour;
    ctx.font = 'bold 15px Verdana, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(String(inv[def.key]), x + 28, 683);
    ctx.fillStyle = 'rgba(239,230,208,0.62)';
    ctx.font = '7.5px Verdana, sans-serif';
    ctx.fillText(def.label.toUpperCase(), x + 4, 695);
  });

  // Build and craft recipes, bottom-centre right half
  panel(ctx, 642, 640, 308, 66);
  ctx.fillStyle = PARCH;
  ctx.font = 'bold 9.5px Verdana, sans-serif';
  ctx.fillText('BUILD & CRAFT — face open ground', 654, 656);
  const recipes = [
    { key: '1', name: 'Campfire', cost: COSTS.campfire },
    { key: '2', name: 'Wall', cost: COSTS.wall },
    { key: '3', name: 'Snare', cost: COSTS.snare },
    { key: '4', name: 'Spear', cost: COSTS.spear },
  ];
  recipes.forEach((r, i) => {
    const x = 654 + i * 74;
    const afford = world.canAfford(r.cost) && !(r.name === 'Spear' && world.player.hasSpear);
    ctx.fillStyle = afford ? 'rgba(240, 201, 138, 0.20)' : 'rgba(239, 230, 208, 0.06)';
    roundRect(ctx, x, 660, 68, 38, 6);
    ctx.fill();
    ctx.fillStyle = afford ? '#f0c98a' : 'rgba(239,230,208,0.55)';
    ctx.font = 'bold 10px Verdana, sans-serif';
    ctx.fillText(`[${r.key}] ${r.name}`, x + 5, 674);
    ctx.font = '9px Verdana, sans-serif';
    ctx.fillStyle = afford ? PARCH : 'rgba(239,230,208,0.45)';
    const costText = Object.entries(r.cost).map(([k, v]) => `${v} ${k === 'wood' ? 'wd' : 'st'}`).join(' · ');
    ctx.fillText(r.name === 'Spear' && world.player.hasSpear ? 'crafted ✓' : costText, x + 5, 689);
  });
}

function drawMinimap(ctx, world) {
  const w = 148;
  const h = 102;
  const x = VIEW.width - w - 14;
  const y = VIEW.height - h - 14;
  panel(ctx, x, y, w, h);
  const sx = (wx) => x + 6 + (wx / WORLD.width) * (w - 12);
  const sy = (wy) => y + 6 + (wy / WORLD.height) * (h - 12);
  ctx.fillStyle = 'rgba(190, 90, 70, 0.9)';
  for (const b of world.buildings) {
    if (b.kind !== 'campfire') continue;
    ctx.beginPath();
    ctx.arc(sx(b.x), sy(b.y), 2.6, 0, 6.29);
    ctx.fill();
  }
  ctx.fillStyle = 'rgba(200, 60, 50, 0.95)';
  for (const c of world.creatures) {
    if (c.kind !== 'wolf') continue;
    ctx.beginPath();
    ctx.arc(sx(c.x), sy(c.y), 2.2, 0, 6.29);
    ctx.fill();
  }
  ctx.fillStyle = '#fff';
  ctx.beginPath();
  ctx.arc(sx(world.player.x), sy(world.player.y), 3, 0, 6.29);
  ctx.fill();
  ctx.strokeStyle = '#20241c';
  ctx.lineWidth = 1;
  ctx.stroke();
}

function drawControlsHint(ctx) {
  panel(ctx, 14, 640, 300, 66);
  ctx.fillStyle = PARCH;
  ctx.font = '10.5px Verdana, sans-serif';
  ctx.textAlign = 'left';
  const lines = [
    'WASD / arrows — move · Shift — sprint',
    'Click / Space — swing · E — pick berries',
    'F — eat · C — cook at fire · T — stoke fire',
  ];
  lines.forEach((line, i) => ctx.fillText(line, 26, 662 + i * 16));
}

/** Context prompt shown above the survivor's head. */
export function drawPrompt(ctx, world, cam) {
  const p = world.player;
  let text = null;
  const fire = world.nearestFire(86);
  const bush = world.nearestNode(64, ['bush']);
  if (fire && world.inv.rawMeat > 0) text = 'C — cook meat on the fire';
  else if (fire && world.inv.wood > 0 && fire.fuel < 40) text = 'T — throw wood on the fire';
  else if (bush) text = 'E — pick brambleberries';
  if (!text) return;
  ctx.font = 'bold 12px Verdana, sans-serif';
  const w = ctx.measureText(text).width + 22;
  const x = p.x - cam.x - w / 2;
  const y = p.y - cam.y - 52;
  ctx.fillStyle = 'rgba(24, 28, 20, 0.85)';
  roundRect(ctx, x, y, w, 24, 6);
  ctx.fill();
  ctx.fillStyle = '#f5ecd8';
  ctx.textAlign = 'center';
  ctx.fillText(text, p.x - cam.x, y + 16);
}
