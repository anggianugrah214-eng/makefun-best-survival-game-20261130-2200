// Emberfall Vale — the living things: player, wolves and rabbits. One clear
// job: movement, hunger and health, wolf hunting AI, rabbit fleeing AI, and
// the combat swing. No drawing here; render.js draws what this updates.

import { CONFIG } from './config.js';
import { blockedAt } from './world.js';

export function makePlayer(x, y) {
  return {
    x,
    y,
    vx: 0,
    vy: 0,
    facing: 1, // -1 left, 1 right
    moving: false,
    hp: 100,
    maxHp: 100,
    hunger: 100,
    maxHunger: 100,
    swingT: 0, // seconds left of the swing animation
    swingTarget: null,
    hurtT: 0, // seconds left of the hurt flash
    walkPhase: 0,
    dead: false,
  };
}

export function makeWolf(x, y) {
  return {
    kind: 'wolf',
    x,
    y,
    hp: 50,
    maxHp: 50,
    speed: 148,
    biteAt: 0, // next time it may bite
    hurtT: 0,
    walkPhase: Math.random() * 6,
    howled: false,
  };
}

export function makeRabbit(x, y) {
  return {
    kind: 'rabbit',
    x,
    y,
    hp: 30,
    maxHp: 30,
    speed: 120,
    dir: Math.random() * Math.PI * 2,
    dirAt: 0,
    fleeing: false,
    walkPhase: Math.random() * 6,
    hurtT: 0,
  };
}

function nearFireOrShelter(state, x, y) {
  for (const f of state.world.campfires) {
    if (Math.hypot(x - f.x, y - f.y) < CONFIG.campfireLightRadius) return true;
  }
  for (const s of state.world.shelters) {
    if (Math.hypot(x - s.x, y - s.y) < CONFIG.shelterBuffRadius) return true;
  }
  return false;
}

export function playerNearFire(state) {
  for (const f of state.world.campfires) {
    if (Math.hypot(state.player.x - f.x, state.player.y - f.y) < CONFIG.campfireCookRadius) return true;
  }
  return false;
}

export function updatePlayer(state, dt, input) {
  const p = state.player;
  if (p.dead) return;
  const speed = CONFIG.playerSpeed;
  let mx = (input.keys.has('KeyD') || input.keys.has('ArrowRight') ? 1 : 0)
    - (input.keys.has('KeyA') || input.keys.has('ArrowLeft') ? 1 : 0);
  let my = (input.keys.has('KeyS') || input.keys.has('ArrowDown') ? 1 : 0)
    - (input.keys.has('KeyW') || input.keys.has('ArrowUp') ? 1 : 0);
  const len = Math.hypot(mx, my);
  if (len > 0) {
    mx /= len;
    my /= len;
  }
  p.moving = len > 0;
  if (mx !== 0) p.facing = mx > 0 ? 1 : -1;
  const nx = p.x + mx * speed * dt;
  const ny = p.y + my * speed * dt;
  const r = CONFIG.playerRadius;
  if (nx > r && nx < CONFIG.worldWidth - r && !blockedAt(state.world, nx, p.y)) p.x = nx;
  if (ny > r && ny < CONFIG.worldHeight - r && !blockedAt(state.world, p.x, ny)) p.y = ny;
  if (p.moving) p.walkPhase += dt * 11;

  // Hunger always drains; shelter slows it while the player rests inside.
  let drain = CONFIG.hungerDrainPerSec;
  const sheltered = state.world.shelters.some(
    (s) => Math.hypot(p.x - s.x, p.y - s.y) < CONFIG.shelterBuffRadius,
  );
  if (sheltered) drain *= 0.5;
  p.hunger = Math.max(0, p.hunger - drain * dt);

  if (p.hunger <= 0) {
    p.hp -= CONFIG.starveDamagePerSec * dt;
  } else if (p.hunger > 60 && nearFireOrShelter(state, p.x, p.y)) {
    p.hp = Math.min(p.maxHp, p.hp + CONFIG.regenPerSec * dt);
  }
  if (p.hp <= 0) {
    p.hp = 0;
    p.dead = true;
  }
  if (p.swingT > 0) p.swingT -= dt;
  if (p.hurtT > 0) p.hurtT -= dt;
}

export function updateWolves(state, dt) {
  const p = state.player;
  for (const w of state.wolves) {
    if (w.hurtT > 0) w.hurtT -= dt;
    w.walkPhase += dt * 9;
    const dx = p.x - w.x;
    const dy = p.y - w.y;
    const d = Math.hypot(dx, dy) || 1;
    if (!p.dead && d > 34) {
      const sp = w.speed * (state.phase === 'night' ? 1 : 0.85);
      w.x += (dx / d) * sp * dt;
      w.y += (dy / d) * sp * dt;
    }
    if (!p.dead && d < 46 && state.time >= w.biteAt) {
      w.biteAt = state.time + CONFIG.wolfBiteCooldownSec;
      p.hp -= CONFIG.wolfBiteDamage;
      p.hurtT = 0.5;
      state.events.push({ type: 'playerHurt', damage: CONFIG.wolfBiteDamage });
      if (p.hp <= 0) {
        p.hp = 0;
        p.dead = true;
      }
    }
  }
  state.wolves = state.wolves.filter((w) => w.hp > 0);
}

export function updateRabbits(state, dt, rng) {
  for (const r of state.rabbits) {
    if (r.hurtT > 0) r.hurtT -= dt;
    r.walkPhase += dt * 8;
    const p = state.player;
    const d = Math.hypot(p.x - r.x, p.y - r.y);
    if (!p.dead && d < 170) {
      r.fleeing = true;
      r.dir = Math.atan2(r.y - p.y, r.x - p.x);
    } else if (r.fleeing && d > 320) {
      r.fleeing = false;
    }
    if (state.time >= r.dirAt) {
      r.dirAt = state.time + rng.range(1.5, 4);
      if (!r.fleeing) r.dir = rng.range(0, Math.PI * 2);
    }
    const sp = r.fleeing ? r.speed * 1.5 : r.speed * 0.35;
    const nx = r.x + Math.cos(r.dir) * sp * dt;
    const ny = r.y + Math.sin(r.dir) * sp * dt;
    if (nx > 24 && nx < CONFIG.worldWidth - 24 && !blockedAt(state.world, nx, r.y)) r.x = nx;
    if (ny > 24 && ny < CONFIG.worldHeight - 24 && !blockedAt(state.world, r.x, ny)) r.y = ny;
  }
  state.rabbits = state.rabbits.filter((r) => r.hp > 0);
}

// Wolves arrive at dusk and through the night, more of them each night.
export function spawnNightWolves(state, rng) {
  const night = state.dayNumber - 1;
  const want = Math.min(CONFIG.wolfBaseCount + night, CONFIG.wolfMaxCount);
  const p = state.player;
  while (state.wolves.length < want) {
    const angle = rng.range(0, Math.PI * 2);
    const dist = rng.range(560, 760);
    const x = Math.min(Math.max(p.x + Math.cos(angle) * dist, 40), CONFIG.worldWidth - 40);
    const y = Math.min(Math.max(p.y + Math.sin(angle) * dist, 40), CONFIG.worldHeight - 40);
    state.wolves.push(makeWolf(x, y));
  }
  if (state.wolves.length > 0) state.events.push({ type: 'wolvesHowl' });
}
