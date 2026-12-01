// Emberfall Vale — rendering. One clear job: draw the world, the creatures,
// the day/night light, the HUD and every screen, from the game state. It
// never changes the state; main.js owns that.

import { CONFIG, ITEM_LABELS } from './config.js';
import { RECIPES, costText, recipeAvailable } from './crafting.js';
import { playerNearFire } from './entities.js';

const TAU = Math.PI * 2;

// ---------- small drawing helpers ----------

function circle(ctx, x, y, r) {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, TAU);
  ctx.fill();
}

function ellipse(ctx, x, y, rx, ry) {
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, 0, 0, TAU);
  ctx.fill();
}

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
}

function bar(ctx, x, y, w, h, frac, fill, bg = 'rgba(0,0,0,0.55)') {
  ctx.fillStyle = bg;
  rr(ctx, x, y, w, h, h / 2);
  ctx.fill();
  if (frac > 0) {
    ctx.fillStyle = fill;
    rr(ctx, x + 2, y + 2, Math.max(4, (w - 4) * Math.min(1, frac)), h - 4, (h - 4) / 2);
    ctx.fill();
  }
  ctx.strokeStyle = 'rgba(255,255,255,0.35)';
  ctx.lineWidth = 1;
  rr(ctx, x, y, w, h, h / 2);
  ctx.stroke();
}

function text(ctx, s, x, y, size = 14, color = '#fff', align = 'left', weight = '600') {
  ctx.font = `${weight} ${size}px "Trebuchet MS", Verdana, sans-serif`;
  ctx.textAlign = align;
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = color;
  ctx.fillText(s, x, y);
}

function shadowText(ctx, s, x, y, size = 14, color = '#fff', align = 'left', weight = '700') {
  ctx.font = `${weight} ${size}px "Trebuchet MS", Verdana, sans-serif`;
  ctx.textAlign = align;
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = 'rgba(0,0,0,0.65)';
  ctx.fillText(s, x + 2, y + 2);
  ctx.fillStyle = color;
  ctx.fillText(s, x, y);
}

// ---------- item icons (drawn, never loaded) ----------

export function drawIcon(ctx, kind, x, y, s) {
  ctx.save();
  ctx.translate(x, y);
  const u = s / 24;
  if (kind === 'wood') {
    ctx.fillStyle = '#8a5a2b';
    ctx.fillRect(-9 * u, -4 * u, 18 * u, 8 * u);
    ctx.fillStyle = '#c89b62';
    circle(ctx, 9 * u, 0, 4 * u);
    ctx.fillStyle = '#a8763e';
    circle(ctx, -9 * u, 0, 4 * u);
  } else if (kind === 'stone') {
    ctx.fillStyle = '#8d9299';
    ctx.beginPath();
    ctx.moveTo(-9 * u, 4 * u);
    ctx.lineTo(-4 * u, -8 * u);
    ctx.lineTo(6 * u, -7 * u);
    ctx.lineTo(10 * u, 4 * u);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#b9bec4';
    ctx.beginPath();
    ctx.moveTo(-4 * u, -8 * u);
    ctx.lineTo(6 * u, -7 * u);
    ctx.lineTo(2 * u, 0);
    ctx.closePath();
    ctx.fill();
  } else if (kind === 'fiber') {
    ctx.strokeStyle = '#7ec850';
    ctx.lineWidth = 2 * u;
    ctx.lineCap = 'round';
    for (let i = -1; i <= 1; i++) {
      ctx.beginPath();
      ctx.moveTo(i * 6 * u, 9 * u);
      ctx.quadraticCurveTo(i * 8 * u, 0, i * 4 * u, -9 * u);
      ctx.stroke();
    }
  } else if (kind === 'berry') {
    ctx.fillStyle = '#c0392b';
    circle(ctx, -4 * u, 2 * u, 5 * u);
    circle(ctx, 5 * u, -2 * u, 5 * u);
    circle(ctx, 0, -6 * u, 4 * u);
    ctx.fillStyle = '#e74c3c';
    circle(ctx, -5 * u, 0, 1.6 * u);
    circle(ctx, 4 * u, -4 * u, 1.6 * u);
    ctx.strokeStyle = '#3e7d32';
    ctx.lineWidth = 1.6 * u;
    ctx.beginPath();
    ctx.moveTo(0, -8 * u);
    ctx.lineTo(3 * u, -12 * u);
    ctx.stroke();
  } else if (kind === 'mushroom') {
    ctx.fillStyle = '#e8e0d0';
    ctx.fillRect(-3 * u, 0, 6 * u, 9 * u);
    ctx.fillStyle = '#d95f4b';
    ctx.beginPath();
    ctx.arc(0, 0, 10 * u, Math.PI, 0);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#fff';
    circle(ctx, -4 * u, -4 * u, 2 * u);
    circle(ctx, 4 * u, -6 * u, 1.6 * u);
  } else if (kind === 'rawMeat' || kind === 'cookedMeat') {
    ctx.fillStyle = kind === 'cookedMeat' ? '#8d4a2f' : '#d96a6a';
    ctx.beginPath();
    ctx.ellipse(0, 0, 9 * u, 6 * u, -0.4, 0, TAU);
    ctx.fill();
    ctx.fillStyle = '#f5e6d3';
    circle(ctx, 8 * u, -5 * u, 3 * u);
    circle(ctx, 10 * u, -1 * u, 2.4 * u);
    ctx.strokeStyle = '#f5e6d3';
    ctx.lineWidth = 2 * u;
    ctx.beginPath();
    ctx.moveTo(8 * u, -5 * u);
    ctx.lineTo(11 * u, -8 * u);
    ctx.stroke();
  } else if (kind === 'bandage') {
    ctx.fillStyle = '#f2ead8';
    ctx.fillRect(-10 * u, -4 * u, 20 * u, 8 * u);
    ctx.strokeStyle = '#c0392b';
    ctx.lineWidth = 1.6 * u;
    ctx.beginPath();
    ctx.moveTo(-3 * u, -4 * u);
    ctx.lineTo(-3 * u, 4 * u);
    ctx.moveTo(3 * u, -4 * u);
    ctx.lineTo(3 * u, 4 * u);
    ctx.stroke();
  } else if (kind === 'axe') {
    ctx.strokeStyle = '#7a4a21';
    ctx.lineWidth = 3 * u;
    ctx.beginPath();
    ctx.moveTo(-6 * u, 9 * u);
    ctx.lineTo(6 * u, -9 * u);
    ctx.stroke();
    ctx.fillStyle = '#b9bec4';
    ctx.beginPath();
    ctx.moveTo(6 * u, -9 * u);
    ctx.quadraticCurveTo(13 * u, -6 * u, 10 * u, 1 * u);
    ctx.lineTo(4 * u, -2 * u);
    ctx.closePath();
    ctx.fill();
  } else if (kind === 'spear') {
    ctx.strokeStyle = '#7a4a21';
    ctx.lineWidth = 2.4 * u;
    ctx.beginPath();
    ctx.moveTo(-9 * u, 9 * u);
    ctx.lineTo(7 * u, -7 * u);
    ctx.stroke();
    ctx.fillStyle = '#cfd6dd';
    ctx.beginPath();
    ctx.moveTo(7 * u, -7 * u);
    ctx.lineTo(13 * u, -11 * u);
    ctx.lineTo(11 * u, -3 * u);
    ctx.closePath();
    ctx.fill();
  } else if (kind === 'torch') {
    ctx.strokeStyle = '#7a4a21';
    ctx.lineWidth = 3 * u;
    ctx.beginPath();
    ctx.moveTo(-2 * u, 10 * u);
    ctx.lineTo(2 * u, -4 * u);
    ctx.stroke();
    ctx.fillStyle = '#ff9d2e';
    ctx.beginPath();
    ctx.moveTo(0, -12 * u);
    ctx.quadraticCurveTo(7 * u, -4 * u, 0, 0);
    ctx.quadraticCurveTo(-7 * u, -4 * u, 0, -12 * u);
    ctx.fill();
    ctx.fillStyle = '#ffd23e';
    circle(ctx, 0, -5 * u, 2.6 * u);
  } else if (kind === 'campfire') {
    ctx.strokeStyle = '#7a4a21';
    ctx.lineWidth = 2 * u;
    ctx.beginPath();
    ctx.moveTo(-8 * u, 6 * u);
    ctx.lineTo(8 * u, -2 * u);
    ctx.moveTo(8 * u, 6 * u);
    ctx.lineTo(-8 * u, -2 * u);
    ctx.stroke();
    ctx.fillStyle = '#ff9d2e';
    ctx.beginPath();
    ctx.moveTo(0, -11 * u);
    ctx.quadraticCurveTo(6 * u, -3 * u, 0, 2 * u);
    ctx.quadraticCurveTo(-6 * u, -3 * u, 0, -11 * u);
    ctx.fill();
  } else if (kind === 'shelter') {
    ctx.fillStyle = '#8a5a2b';
    ctx.beginPath();
    ctx.moveTo(-11 * u, 8 * u);
    ctx.lineTo(0, -10 * u);
    ctx.lineTo(11 * u, 8 * u);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#5d3a17';
    ctx.fillRect(-11 * u, 6 * u, 22 * u, 3 * u);
  }
  ctx.restore();
}

// ---------- world ----------

function drawTree(ctx, t, time) {
  const sway = Math.sin(time * 0.7 + t.sway) * 2;
  ctx.save();
  ctx.translate(t.x, t.y);
  ctx.scale(t.scale, t.scale);
  ctx.fillStyle = 'rgba(0,0,0,0.25)';
  ellipse(ctx, 3, 4, 26, 9);
  ctx.fillStyle = '#6b4423';
  ctx.fillRect(-4, -6, 8, 22);
  if (t.kind === 'pine') {
    ctx.fillStyle = '#2c5d33';
    ctx.beginPath();
    ctx.moveTo(0 + sway, -64);
    ctx.lineTo(-24, -14);
    ctx.lineTo(24, -14);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#357a3e';
    ctx.beginPath();
    ctx.moveTo(0 + sway, -50);
    ctx.lineTo(-19, -8);
    ctx.lineTo(19, -8);
    ctx.closePath();
    ctx.fill();
  } else {
    ctx.fillStyle = '#3f7a34';
    circle(ctx, -14 + sway, -26, 17);
    circle(ctx, 14 + sway, -26, 17);
    circle(ctx, 0 + sway, -40, 20);
    ctx.fillStyle = '#4c8f3f';
    circle(ctx, -6 + sway, -34, 12);
    circle(ctx, 8 + sway, -32, 11);
  }
  if (t.hits > 0) {
    ctx.fillStyle = '#fff';
    text(ctx, '✕'.repeat(t.hits), -14, -8, 13, '#ffe08a', 'left', '800');
  }
  ctx.restore();
}

function drawRock(ctx, r) {
  ctx.save();
  ctx.translate(r.x, r.y);
  ctx.rotate(r.rot);
  ctx.scale(r.scale, r.scale);
  ctx.fillStyle = 'rgba(0,0,0,0.25)';
  ellipse(ctx, 2, 6, 22, 8);
  ctx.fillStyle = '#7d838c';
  ctx.beginPath();
  ctx.moveTo(-20, 8);
  ctx.lineTo(-12, -14);
  ctx.lineTo(6, -18);
  ctx.lineTo(20, 2);
  ctx.lineTo(14, 10);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#9aa0a8';
  ctx.beginPath();
  ctx.moveTo(-12, -14);
  ctx.lineTo(6, -18);
  ctx.lineTo(2, -4);
  ctx.closePath();
  ctx.fill();
  if (r.hits > 0) {
    ctx.fillStyle = '#fff';
    text(ctx, '✕'.repeat(r.hits), -14, 2, 13, '#ffe08a', 'left', '800');
  }
  ctx.restore();
}

function drawBush(ctx, b) {
  ctx.save();
  ctx.translate(b.x, b.y);
  ctx.fillStyle = 'rgba(0,0,0,0.2)';
  ellipse(ctx, 2, 4, 22, 8);
  ctx.fillStyle = '#2f6b2a';
  circle(ctx, -12, -4, 12);
  circle(ctx, 10, -4, 12);
  circle(ctx, 0, -10, 13);
  ctx.fillStyle = '#3f8a35';
  circle(ctx, -4, -8, 8);
  if (b.berries > 0) {
    ctx.fillStyle = '#c0392b';
    circle(ctx, -10, -8, 3.4);
    circle(ctx, 6, -12, 3.4);
    circle(ctx, 12, -4, 3.4);
    ctx.fillStyle = '#ff6b5e';
    circle(ctx, -11, -9, 1.2);
    circle(ctx, 5, -13, 1.2);
  }
  ctx.restore();
}

function drawFlax(ctx, f, time) {
  const sway = Math.sin(time * 1.1 + f.sway) * 3;
  ctx.strokeStyle = '#6fae4e';
  ctx.lineWidth = 2;
  ctx.lineCap = 'round';
  for (let i = -1; i <= 1; i++) {
    ctx.beginPath();
    ctx.moveTo(f.x + i * 7, f.y + 4);
    ctx.quadraticCurveTo(f.x + i * 9 + sway, f.y - 10, f.x + i * 5 + sway, f.y - 22);
    ctx.stroke();
  }
}

function drawMushroom(ctx, m) {
  ctx.save();
  ctx.translate(m.x, m.y);
  ctx.fillStyle = '#e8e0d0';
  ctx.fillRect(-2.5, -2, 5, 9);
  ctx.fillStyle = '#d95f4b';
  ctx.beginPath();
  ctx.arc(0, -2, 8, Math.PI, 0);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#fff';
  circle(ctx, -3, -5, 1.6);
  circle(ctx, 3, -7, 1.3);
  ctx.restore();
}

function drawCampfire(ctx, f, time) {
  ctx.save();
  ctx.translate(f.x, f.y);
  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  ellipse(ctx, 0, 8, 30, 10);
  ctx.strokeStyle = '#5d3a17';
  ctx.lineWidth = 5;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-16, 8);
  ctx.lineTo(16, -2);
  ctx.moveTo(16, 8);
  ctx.lineTo(-16, -2);
  ctx.stroke();
  const flick = Math.sin(time * 9 + f.x) * 2 + Math.sin(time * 13) * 1.5;
  ctx.fillStyle = '#ff7b1c';
  ctx.beginPath();
  ctx.moveTo(0, -34 + flick);
  ctx.quadraticCurveTo(13, -12, 0, 4);
  ctx.quadraticCurveTo(-13, -12, 0, -34 + flick);
  ctx.fill();
  ctx.fillStyle = '#ffd23e';
  ctx.beginPath();
  ctx.moveTo(0, -20 + flick);
  ctx.quadraticCurveTo(7, -6, 0, 4);
  ctx.quadraticCurveTo(-7, -6, 0, -20 + flick);
  ctx.fill();
  ctx.restore();
}

function drawShelter(ctx, s) {
  ctx.save();
  ctx.translate(s.x, s.y);
  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  ellipse(ctx, 0, 10, 44, 12);
  ctx.fillStyle = '#7a4a21';
  ctx.beginPath();
  ctx.moveTo(-42, 12);
  ctx.lineTo(0, -34);
  ctx.lineTo(42, 12);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#a8763e';
  for (let i = -3; i <= 3; i++) {
    ctx.fillRect(i * 11 - 2, -26 + Math.abs(i) * 6, 4, 34 - Math.abs(i) * 6);
  }
  ctx.fillStyle = '#5d3a17';
  ctx.fillRect(-44, 10, 88, 5);
  ctx.restore();
}

// ---------- creatures ----------

function drawPlayer(ctx, p, time, hasTorch) {
  ctx.save();
  ctx.translate(p.x, p.y);
  const bob = p.moving ? Math.sin(p.walkPhase) * 2 : Math.sin(time * 2) * 0.8;
  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  ellipse(ctx, 0, 12, 15, 5);
  // cloak
  ctx.fillStyle = p.hurtT > 0 && Math.floor(time * 14) % 2 === 0 ? '#c0392b' : '#4a6741';
  ctx.beginPath();
  ctx.moveTo(0, -26 + bob * 0.3);
  ctx.quadraticCurveTo(13, -8, 11, 10);
  ctx.lineTo(-11, 10);
  ctx.quadraticCurveTo(-13, -8, 0, -26 + bob * 0.3);
  ctx.fill();
  // hood + face
  ctx.fillStyle = '#3d5238';
  circle(ctx, 0, -24 + bob * 0.3, 10);
  ctx.fillStyle = '#e8b98a';
  circle(ctx, p.facing * 3, -23 + bob * 0.3, 6.5);
  ctx.fillStyle = '#2b2b2b';
  circle(ctx, p.facing * 5, -24 + bob * 0.3, 1.4);
  // swing arm / tool
  if (p.swingT > 0) {
    const prog = 1 - p.swingT / 0.38;
    const ang = -1.2 + prog * 2.2;
    ctx.save();
    ctx.translate(p.facing * 10, -10);
    ctx.rotate(p.facing * ang);
    ctx.strokeStyle = '#7a4a21';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(p.facing * 16, -8);
    ctx.stroke();
    ctx.fillStyle = '#b9bec4';
    ctx.fillRect(p.facing * 14 - 3, -14, 7, 9);
    ctx.restore();
  }
  if (hasTorch) {
    const fl = Math.sin(time * 10) * 2;
    ctx.fillStyle = '#ff9d2e';
    ctx.beginPath();
    ctx.moveTo(-14, -20 + fl);
    ctx.quadraticCurveTo(-8, -28 + fl, -14, -34 + fl);
    ctx.quadraticCurveTo(-20, -28 + fl, -14, -20 + fl);
    ctx.fill();
  }
  ctx.restore();
}

function drawWolf(ctx, w, time) {
  ctx.save();
  ctx.translate(w.x, w.y);
  const dir = w.x < 1300 ? 1 : -1;
  const bob = Math.sin(w.walkPhase) * 1.5;
  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  ellipse(ctx, 0, 8, 20, 6);
  ctx.fillStyle = w.hurtT > 0 ? '#8a8f96' : '#5a5f66';
  ellipse(ctx, 0, -2 + bob * 0.4, 22, 10);
  // head
  circle(ctx, dir * 22, -6 + bob * 0.4, 10);
  ctx.beginPath();
  ctx.moveTo(dir * 16, -14);
  ctx.lineTo(dir * 18, -22);
  ctx.lineTo(dir * 23, -14);
  ctx.closePath();
  ctx.fill();
  // snout + eye
  ctx.fillStyle = '#43484e';
  ellipse(ctx, dir * 30, -4 + bob * 0.4, 6, 4);
  ctx.fillStyle = '#ff5a3c';
  circle(ctx, dir * 24, -9 + bob * 0.4, 2);
  // tail
  ctx.strokeStyle = '#4a4f55';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(-dir * 20, -4);
  ctx.quadraticCurveTo(-dir * 30, -10, -dir * 28, -18);
  ctx.stroke();
  // legs
  ctx.strokeStyle = '#43484e';
  ctx.lineWidth = 3;
  for (const lx of [-12, -4, 6, 14]) {
    ctx.beginPath();
    ctx.moveTo(lx, 4);
    ctx.lineTo(lx + Math.sin(w.walkPhase + lx) * 3, 10);
    ctx.stroke();
  }
  if (w.hp < w.maxHp) {
    bar(ctx, -20, -32, 40, 5, w.hp / w.maxHp, '#e74c3c', 'rgba(0,0,0,0.5)');
  }
  ctx.restore();
}

function drawRabbit(ctx, r) {
  ctx.save();
  ctx.translate(r.x, r.y);
  const bob = Math.sin(r.walkPhase) * 1.2;
  ctx.fillStyle = 'rgba(0,0,0,0.22)';
  ellipse(ctx, 0, 6, 11, 4);
  ctx.fillStyle = r.hurtT > 0 ? '#d8cfc0' : '#b9a58c';
  ellipse(ctx, 0, -2 + bob * 0.4, 12, 8);
  circle(ctx, 10, -6 + bob * 0.4, 6);
  ctx.strokeStyle = '#b9a58c';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(8, -10);
  ctx.lineTo(7, -19);
  ctx.moveTo(12, -10);
  ctx.lineTo(12, -19);
  ctx.stroke();
  ctx.fillStyle = '#2b2b2b';
  circle(ctx, 12, -7 + bob * 0.4, 1.3);
  ctx.restore();
}

// ---------- main draw ----------

export function drawGame(ctx, state, input) {
  const { canvasWidth: W, canvasHeight: H } = CONFIG;
  const time = state.time;
  const world = state.world;
  const p = state.player;

  // camera
  const camX = Math.max(0, Math.min(CONFIG.worldWidth - W, p.x - W / 2));
  const camY = Math.max(0, Math.min(CONFIG.worldHeight - H, p.y - H / 2));
  state.cam = { x: camX, y: camY };
  input.mouse.wx = input.mouse.x + camX;
  input.mouse.wy = input.mouse.y + camY;

  ctx.clearRect(0, 0, W, H);
  ctx.save();
  ctx.translate(-camX, -camY);

  // ground
  const grad = ctx.createLinearGradient(0, 0, CONFIG.worldWidth, CONFIG.worldHeight);
  grad.addColorStop(0, '#4a6b35');
  grad.addColorStop(0.5, '#557739');
  grad.addColorStop(1, '#46632f');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, CONFIG.worldWidth, CONFIG.worldHeight);

  // grass tufts
  ctx.strokeStyle = '#3f6128';
  ctx.lineWidth = 1.5;
  for (const g of world.grassTufts) {
    if (!onScreen(g, camX, camY)) continue;
    const sway = Math.sin(time * 0.9 + g.sway) * 2;
    ctx.beginPath();
    ctx.moveTo(g.x - 3, g.y);
    ctx.lineTo(g.x - 4 + sway, g.y - 7);
    ctx.moveTo(g.x, g.y);
    ctx.lineTo(g.x + sway, g.y - 8);
    ctx.moveTo(g.x + 3, g.y);
    ctx.lineTo(g.x + 4 + sway, g.y - 6);
    ctx.stroke();
  }
  // flowers
  for (const f of world.flowers) {
    if (!onScreen(f, camX, camY)) continue;
    ctx.fillStyle = f.color;
    circle(ctx, f.x, f.y, 3);
    ctx.fillStyle = '#f7e06b';
    circle(ctx, f.x, f.y, 1.3);
  }

  // pond
  ctx.fillStyle = '#3d7ea6';
  ellipse(ctx, world.pond.x, world.pond.y, world.pond.r, world.pond.r * 0.72);
  ctx.fillStyle = '#5a9ec2';
  ellipse(ctx, world.pond.x - 12, world.pond.y - 8, world.pond.r * 0.7, world.pond.r * 0.48);
  ctx.strokeStyle = 'rgba(255,255,255,0.35)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.ellipse(world.pond.x, world.pond.y, world.pond.r, world.pond.r * 0.72, 0, 0, TAU);
  ctx.stroke();

  // camp clearing marker
  ctx.fillStyle = 'rgba(0,0,0,0.12)';
  ellipse(ctx, world.camp.x, world.camp.y, 90, 60);

  for (const s of world.shelters) drawShelter(ctx, s);
  for (const f of world.campfires) drawCampfire(ctx, f, time);
  for (const m of world.mushrooms) if (!m.taken && onScreen(m, camX, camY)) drawMushroom(ctx, m);
  for (const f of world.flax) if (onScreen(f, camX, camY)) drawFlax(ctx, f, time);
  for (const b of world.bushes) if (onScreen(b, camX, camY)) drawBush(ctx, b);
  for (const r of world.rocks) if (onScreen(r, camX, camY)) drawRock(ctx, r);

  // creatures, sorted by y so nearer ones overlap correctly
  const drawables = [];
  for (const t of world.trees) if (onScreen(t, camX, camY)) drawables.push({ y: t.y, fn: () => drawTree(ctx, t, time) });
  for (const r of state.rabbits) drawables.push({ y: r.y, fn: () => drawRabbit(ctx, r) });
  for (const w of state.wolves) drawables.push({ y: w.y, fn: () => drawWolf(ctx, w, time) });
  drawables.push({ y: p.y, fn: () => drawPlayer(ctx, p, time, state.inventory.count('torch') > 0) });
  drawables.sort((a, b) => a.y - b.y);
  for (const d of drawables) d.fn();

  // particles
  for (const pt of state.particles) {
    ctx.globalAlpha = Math.max(0, pt.life / pt.maxLife);
    ctx.fillStyle = pt.color;
    circle(ctx, pt.x, pt.y, pt.size);
  }
  ctx.globalAlpha = 1;

  // floating combat / pickup text
  for (const ft of state.floaters) {
    ctx.globalAlpha = Math.max(0, ft.life / 1.1);
    shadowText(ctx, ft.text, ft.x, ft.y - (1.1 - ft.life) * 26, 15, ft.color, 'center', '800');
  }
  ctx.globalAlpha = 1;

  // rain
  if (state.weather === 'rain') {
    ctx.strokeStyle = 'rgba(174,194,224,0.5)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    for (let i = 0; i < 90; i++) {
      const rx = ((i * 137 + time * 420) % (W + 60)) + camX - 30;
      const ry = ((i * 89 + time * 640) % (H + 40)) + camY - 20;
      ctx.moveTo(rx, ry);
      ctx.lineTo(rx - 5, ry + 16);
    }
    ctx.stroke();
  }

  ctx.restore();

  // ---- lighting: darkness with holes cut for lights ----
  const light = state.light;
  if (light < 0.98) {
    const darkness = Math.min(0.82, (1 - light) * 0.92);
    const lc = state.lightCanvas;
    const lctx = lc.getContext('2d');
    lctx.clearRect(0, 0, W, H);
    lctx.globalCompositeOperation = 'source-over';
    lctx.fillStyle = `rgba(6, 8, 28, ${darkness})`;
    lctx.fillRect(0, 0, W, H);
    lctx.globalCompositeOperation = 'destination-out';
    const hole = (sx, sy, r, strength = 1) => {
      const g = lctx.createRadialGradient(sx, sy, 8, sx, sy, r);
      g.addColorStop(0, `rgba(0,0,0,${0.95 * strength})`);
      g.addColorStop(0.7, `rgba(0,0,0,${0.55 * strength})`);
      g.addColorStop(1, 'rgba(0,0,0,0)');
      lctx.fillStyle = g;
      lctx.beginPath();
      lctx.arc(sx, sy, r, 0, TAU);
      lctx.fill();
    };
    const px = p.x - camX;
    const py = p.y - camY;
    hole(px, py, CONFIG.playerLightRadius + (state.inventory.count('torch') > 0 ? 90 : 0), 0.9);
    for (const f of world.campfires) {
      const flick = 1 + Math.sin(time * 9 + f.x) * 0.06;
      hole(f.x - camX, f.y - camY, CONFIG.campfireLightRadius * flick, 1);
    }
    ctx.drawImage(lc, 0, 0);
  }

  drawHUD(ctx, state, input);
  if (state.screen === 'title') drawTitle(ctx, state);
  if (state.screen === 'dead') drawEndScreen(ctx, state, false);
  if (state.screen === 'win') drawEndScreen(ctx, state, true);
  if (state.craftOpen) drawCraftMenu(ctx, state, input);
  if (state.helpOpen) drawHelp(ctx, state);
}

function onScreen(o, camX, camY) {
  return o.x > camX - 80 && o.x < camX + CONFIG.canvasWidth + 80
    && o.y > camY - 90 && o.y < camY + CONFIG.canvasHeight + 90;
}

// ---------- HUD ----------

function drawHUD(ctx, state, input) {
  const { canvasWidth: W } = CONFIG;
  const p = state.player;
  const inv = state.inventory;

  // top-left status panel
  ctx.fillStyle = 'rgba(12,16,12,0.62)';
  rr(ctx, 14, 14, 268, 110, 12);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.18)';
  ctx.lineWidth = 1;
  rr(ctx, 14, 14, 268, 110, 12);
  ctx.stroke();
  text(ctx, '♥ HEALTH', 26, 36, 12, '#ff8a7a', 'left', '800');
  text(ctx, `${Math.ceil(p.hp)}`, 270, 36, 12, '#fff', 'right', '700');
  bar(ctx, 26, 42, 230, 13, p.hp / p.maxHp, '#e74c3c');
  text(ctx, 'HUNGER', 26, 74, 12, '#ffb347', 'left', '800');
  text(ctx, `${Math.ceil(p.hunger)}`, 270, 74, 12, '#fff', 'right', '700');
  bar(ctx, 26, 80, 230, 13, p.hunger / p.maxHunger, '#f39c12');
  text(ctx, `Day ${state.dayNumber} of ${CONFIG.winDays}  ·  ${state.timeLabel}  ·  ${state.phase}`, 26, 112, 12, '#d8e6c8', 'left', '700');

  // day/night dial, top-right
  const cx = W - 62;
  const cy = 56;
  ctx.fillStyle = 'rgba(12,16,12,0.62)';
  circle(ctx, cx, cy, 40);
  ctx.strokeStyle = 'rgba(255,255,255,0.25)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(cx, cy, 40, 0, TAU);
  ctx.stroke();
  const dayFrac = (state.time % CONFIG.dayLengthSec) / CONFIG.dayLengthSec;
  const ang = -Math.PI / 2 + dayFrac * TAU;
  const isNight = state.phase === 'night';
  ctx.fillStyle = isNight ? '#f5f0c8' : '#ffd23e';
  circle(ctx, cx + Math.cos(ang) * 28, cy + Math.sin(ang) * 28, isNight ? 8 : 10);
  if (isNight) {
    ctx.fillStyle = '#0d1226';
    circle(ctx, cx + Math.cos(ang) * 28 + 4, cy + Math.sin(ang) * 28 - 2, 7);
  }
  text(ctx, state.phase.toUpperCase(), cx, cy + 56, 11, '#fff', 'center', '800');

  // objective line under the dial
  const obj = state.dayNumber > CONFIG.winDays
    ? 'You survived the Vale!'
    : state.phase === 'night'
      ? `Survive the night — ${state.wolves.length} ${state.wolves.length === 1 ? 'wolf' : 'wolves'} near`
      : `Survive ${CONFIG.winDays} days — gather, build, stay fed`;
  shadowText(ctx, obj, W - 14, 132, 13, '#ffe9a8', 'right', '700');

  // weather tag
  if (state.weather === 'rain') shadowText(ctx, 'Rain — the fire still burns', W - 14, 154, 12, '#bcd6f5', 'right', '600');

  // bottom inventory bar
  const items = inv.resourceList();
  const slotW = 62;
  const barW = items.length * slotW + 16;
  const bx = (W - barW) / 2;
  const by = CONFIG.canvasHeight - 64;
  ctx.fillStyle = 'rgba(12,16,12,0.66)';
  rr(ctx, bx, by, barW, 52, 12);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.18)';
  rr(ctx, bx, by, barW, 52, 12);
  ctx.stroke();
  items.forEach((it, i) => {
    const sx = bx + 8 + i * slotW;
    drawIcon(ctx, it.kind, sx + 16, by + 18, 26);
    text(ctx, `${it.n}`, sx + 34, by + 24, 14, it.n > 0 ? '#fff' : '#8a8a8a', 'left', '800');
    text(ctx, ITEM_LABELS[it.kind], sx + 31, by + 42, 9, '#c9d6bd', 'center', '600');
  });

  // gear chips (tools) above the bar
  const gear = inv.gearList();
  gear.forEach((g, i) => {
    const gx = bx + i * 44;
    ctx.fillStyle = 'rgba(12,16,12,0.6)';
    rr(ctx, gx, by - 40, 38, 32, 9);
    ctx.fill();
    drawIcon(ctx, g, gx + 19, by - 24, 24);
  });

  // consumable hints
  text(ctx, '1-5 eat · C craft · H help · M mute', 14, CONFIG.canvasHeight - 14, 12, 'rgba(255,255,255,0.75)', 'left', '600');

  // day banner
  if (state.bannerT > 0) {
    ctx.globalAlpha = Math.min(1, state.bannerT);
    shadowText(ctx, state.banner, W / 2, 150, 30, '#ffe9a8', 'center', '800');
    ctx.globalAlpha = 1;
  }

  // toasts
  state.toasts.forEach((t, i) => {
    ctx.globalAlpha = Math.min(1, t.life);
    shadowText(ctx, t.text, W / 2, CONFIG.canvasHeight - 96 - i * 22, 14, '#fff', 'center', '600');
    ctx.globalAlpha = 1;
  });

  // low health vignette
  if (p.hp > 0 && p.hp < 30) {
    const pulse = 0.18 + 0.1 * Math.sin(state.time * 5);
    const vg = ctx.createRadialGradient(W / 2, 400, 260, W / 2, 400, 700);
    vg.addColorStop(0, 'rgba(180,0,0,0)');
    vg.addColorStop(1, `rgba(180,0,0,${pulse})`);
    ctx.fillStyle = vg;
    ctx.fillRect(0, 0, W, CONFIG.canvasHeight);
  }

  // hover tooltip for the nearest node under the mouse
  if (state.hoverLabel && state.screen === 'play') {
    shadowText(ctx, state.hoverLabel, input.mouse.x, input.mouse.y - 14, 13, '#ffe9a8', 'center', '700');
  }
}

// ---------- screens & panels ----------

function drawTitle(ctx, state) {
  const { canvasWidth: W, canvasHeight: H } = CONFIG;
  ctx.fillStyle = 'rgba(8,12,8,0.72)';
  ctx.fillRect(0, 0, W, H);
  shadowText(ctx, 'EMBERFALL VALE', W / 2, 210, 58, '#ffd23e', 'center', '800');
  shadowText(ctx, 'A survival game — gather, build, and live through five nights.', W / 2, 252, 18, '#e8f0d8', 'center', '600');
  shadowText(ctx, 'WASD / arrows — move      Click — chop, mine, pick, fight', W / 2, 330, 16, '#fff', 'center', '600');
  shadowText(ctx, 'C — craft campfire, shelter, tools      1-5 — eat      H — help', W / 2, 360, 16, '#fff', 'center', '600');
  shadowText(ctx, 'Wolves hunt at night. A campfire keeps you warm, fed and alive.', W / 2, 390, 16, '#ffb347', 'center', '600');
  const pulse = 0.65 + 0.35 * Math.sin(state.time * 3);
  ctx.globalAlpha = pulse;
  shadowText(ctx, '— CLICK TO BEGIN —', W / 2, 480, 24, '#fff', 'center', '800');
  ctx.globalAlpha = 1;
  text(ctx, 'Survive 5 nights to win. Your first campfire is the difference between a story and a statistic.', W / 2, 560, 14, '#b9c9a8', 'center', '600');
  text(ctx, 'Best played with sound on. No account, no downloads — everything runs in this page.', W / 2, 586, 13, '#8fa382', 'center', '600');
}

function drawEndScreen(ctx, state, won) {
  const { canvasWidth: W, canvasHeight: H } = CONFIG;
  ctx.fillStyle = won ? 'rgba(10,20,10,0.78)' : 'rgba(20,8,8,0.78)';
  ctx.fillRect(0, 0, W, H);
  shadowText(ctx, won ? 'YOU SURVIVED THE VALE' : 'THE VALE CLAIMS YOU', W / 2, 250, 44, won ? '#ffd23e' : '#ff8a7a', 'center', '800');
  const lines = won
    ? [
        `Five nights, ${state.stats.gathered} things gathered, ${state.stats.crafted} things built, ${state.stats.kills} wolves driven off.`,
        'Dawn breaks over Emberfall Vale — and you are still here to see it.',
      ]
    : [
        `You lasted ${state.dayNumber - 1} ${state.dayNumber - 1 === 1 ? 'night' : 'nights'} — ${state.stats.gathered} things gathered, ${state.stats.kills} wolves driven off.`,
        'The vale is patient. It will wait for your next try.',
      ];
  shadowText(ctx, lines[0], W / 2, 310, 16, '#e8f0d8', 'center', '600');
  shadowText(ctx, lines[1], W / 2, 340, 16, '#e8f0d8', 'center', '600');
  shadowText(ctx, `Score: ${state.score}`, W / 2, 400, 22, '#fff', 'center', '800');
  const pulse = 0.65 + 0.35 * Math.sin(state.time * 3);
  ctx.globalAlpha = pulse;
  shadowText(ctx, '— PRESS R TO PLAY AGAIN —', W / 2, 470, 20, '#fff', 'center', '800');
  ctx.globalAlpha = 1;
}

function drawCraftMenu(ctx, state, input) {
  const { canvasWidth: W, canvasHeight: H } = CONFIG;
  const panelW = 430;
  const x = W - panelW - 16;
  const y = 150;
  const rowH = 62;
  const panelH = 44 + RECIPES.length * rowH + 12;
  ctx.fillStyle = 'rgba(10,14,10,0.88)';
  rr(ctx, x, y, panelW, panelH, 14);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,210,62,0.5)';
  ctx.lineWidth = 1.5;
  rr(ctx, x, y, panelW, panelH, 14);
  ctx.stroke();
  text(ctx, 'CRAFT  —  press C to close', x + 18, y + 28, 15, '#ffd23e', 'left', '800');
  const nearFire = playerNearFire(state);
  RECIPES.forEach((r, i) => {
    const ry = y + 44 + i * rowH;
    const avail = recipeAvailable(r, state.inventory, nearFire);
    const hov = input.mouse.x >= x + 8 && input.mouse.x <= x + panelW - 8
      && input.mouse.y >= ry && input.mouse.y <= ry + rowH - 6;
    if (hov && avail.ok) {
      ctx.fillStyle = 'rgba(255,210,62,0.14)';
      rr(ctx, x + 8, ry, panelW - 16, rowH - 6, 9);
      ctx.fill();
    }
    drawIcon(ctx, r.id, x + 34, ry + 26, 30);
    text(ctx, r.name, x + 56, ry + 22, 15, avail.ok ? '#fff' : '#9a9a9a', 'left', '800');
    text(ctx, r.desc, x + 56, ry + 42, 11, '#b9c9a8', 'left', '600');
    const cost = costText(r.cost);
    text(ctx, cost, x + panelW - 18, ry + 22, 12, avail.ok ? '#ffe9a8' : '#c0392b', 'right', '700');
    if (!avail.ok) text(ctx, avail.why, x + panelW - 18, ry + 42, 11, '#ff9a8a', 'right', '600');
    else text(ctx, `click or press ${i + 1} while open`, x + panelW - 18, ry + 42, 11, '#8fa382', 'right', '600');
  });
  state.craftRows = RECIPES.map((r, i) => ({ recipe: r, y: y + 44 + i * rowH, h: rowH - 6, x, w: panelW }));
}

function drawHelp(ctx, state) {
  const { canvasWidth: W, canvasHeight: H } = CONFIG;
  ctx.fillStyle = 'rgba(8,12,8,0.85)';
  ctx.fillRect(0, 0, W, H);
  shadowText(ctx, 'HOW TO SURVIVE', W / 2, 170, 34, '#ffd23e', 'center', '800');
  const lines = [
    'Move with WASD or the arrow keys. Click the world to work on it:',
    'trees give wood, rocks give stone, bushes give berries, flax gives fiber.',
    'Click a wolf or a rabbit to swing at it. A spear hits much harder.',
    'Hunger drains all the time. Eat berries and mushrooms, or cook meat',
    'at a campfire (craft one: 5 wood + 3 stone). Cooked meat feeds you best.',
    'At night wolves come. Fight them, or stay in your campfire light —',
    'and build a shelter (8 wood + 4 fiber) to slow your hunger while you rest.',
    'Survive 5 nights. Dawn of day 6 is the win.',
    '',
    'Keys:  1-5 eat food · C craft · H help · M mute · P pause · R restart',
  ];
  lines.forEach((l, i) => shadowText(ctx, l, W / 2, 230 + i * 30, 16, '#e8f0d8', 'center', '600'));
  shadowText(ctx, '— PRESS H TO CLOSE —', W / 2, 620, 18, '#fff', 'center', '800');
}
