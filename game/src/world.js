// Emberfall Vale — world generation and the day/night clock. One clear job:
// build the vale (trees, rocks, bushes, mushrooms, flax, pond, rabbits) from
// a seed, and answer "what time is it" for the renderer and the AI.

import { CONFIG } from './config.js';

export const PHASES = ['dawn', 'day', 'dusk', 'night'];

export function phaseAt(elapsedSec) {
  const t = elapsedSec % CONFIG.dayLengthSec;
  if (t < CONFIG.dawnEnd) return 'dawn';
  if (t < CONFIG.dayEnd) return 'day';
  if (t < CONFIG.duskEnd) return 'dusk';
  return 'night';
}

// 1.0 is full daylight, ~0.22 is deep night. Used for the light overlay.
export function lightAt(elapsedSec) {
  const t = elapsedSec % CONFIG.dayLengthSec;
  const { dawnEnd, dayEnd, duskEnd, dayLengthSec } = CONFIG;
  if (t < dawnEnd) return 0.55 + 0.45 * (t / dawnEnd);
  if (t < dayEnd) return 1;
  if (t < duskEnd) return 1 - 0.75 * ((t - dayEnd) / (duskEnd - dayEnd));
  const nightT = (t - duskEnd) / (dayLengthSec - duskEnd);
  return 0.25 - 0.03 * Math.sin(nightT * Math.PI);
}

export function dayNumber(elapsedSec) {
  return Math.floor(elapsedSec / CONFIG.dayLengthSec) + 1;
}

export function timeLabel(elapsedSec) {
  const t = elapsedSec % CONFIG.dayLengthSec;
  const hours = 6 + (t / CONFIG.dayLengthSec) * 24; // day starts at 06:00
  const h = Math.floor(hours) % 24;
  const m = Math.floor((hours % 1) * 60);
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

function scatter(rng, count, margin, avoid, minGap) {
  const pts = [];
  let guard = 0;
  while (pts.length < count && guard++ < count * 40) {
    const x = rng.range(margin, CONFIG.worldWidth - margin);
    const y = rng.range(margin, CONFIG.worldHeight - margin);
    if (avoid && Math.hypot(x - avoid.x, y - avoid.y) < avoid.r) continue;
    if (pts.some((p) => Math.hypot(p.x - x, p.y - y) < minGap)) continue;
    pts.push({ x, y });
  }
  return pts;
}

export function generateWorld(rng) {
  const camp = {
    x: CONFIG.worldWidth / 2 + rng.range(-120, 120),
    y: CONFIG.worldHeight / 2 + rng.range(-90, 90),
  };
  const pond = {
    x: rng.range(300, CONFIG.worldWidth - 300),
    y: rng.range(300, CONFIG.worldHeight - 300),
    r: rng.range(120, 170),
  };
  // Keep the pond away from camp so the start is not flooded.
  if (Math.hypot(pond.x - camp.x, pond.y - camp.y) < 420) {
    pond.x = (pond.x + 900) % (CONFIG.worldWidth - 200) + 100;
  }
  const avoid = { x: camp.x, y: camp.y, r: 220 };

  const trees = scatter(rng, 90, 60, avoid, 55).map((p) => ({
    ...p,
    kind: rng.chance(0.6) ? 'pine' : 'oak',
    hits: 0,
    hitsNeeded: 3,
    sway: rng.range(0, Math.PI * 2),
    scale: rng.range(0.85, 1.25),
  }));
  const rocks = scatter(rng, 34, 60, avoid, 70).map((p) => ({
    ...p,
    hits: 0,
    hitsNeeded: 3,
    scale: rng.range(0.8, 1.3),
    rot: rng.range(0, Math.PI * 2),
  }));
  const bushes = scatter(rng, 22, 60, avoid, 80).map((p) => ({
    ...p,
    berries: 3,
    regrowAt: 0,
  }));
  const mushrooms = scatter(rng, 16, 60, avoid, 90).map((p) => ({ ...p, taken: false }));
  const flax = scatter(rng, 20, 60, avoid, 80).map((p) => ({
    ...p,
    sway: rng.range(0, Math.PI * 2),
  }));
  const flowers = scatter(rng, 60, 40, avoid, 40).map((p) => ({
    ...p,
    color: rng.pick(['#e8a0bf', '#f2d16b', '#c9a7f5', '#f5f5f5']),
  }));
  const grassTufts = scatter(rng, 240, 30, null, 26).map((p) => ({
    ...p,
    sway: rng.range(0, Math.PI * 2),
  }));

  return {
    camp,
    pond,
    trees,
    rocks,
    bushes,
    mushrooms,
    flax,
    flowers,
    grassTufts,
    // Built by the player during play; the renderer draws them.
    campfires: [],
    shelters: [],
  };
}

// Is a point inside solid terrain the player cannot walk through?
export function blockedAt(world, x, y) {
  const dx = x - world.pond.x;
  const dy = y - world.pond.y;
  return dx * dx + dy * dy < (world.pond.r - 18) * (world.pond.r - 18);
}
