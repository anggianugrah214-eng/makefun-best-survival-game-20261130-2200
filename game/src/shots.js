// Emberfall Vale — screenshot scenes. One clear job: given a scene name from
// the URL (?shot=day), put the game into one fixed, readable, good-looking
// state so the screenshots show the survival game at its best: a character
// on a world with day and night, health and hunger, an inventory, something
// gathered, something built, and a threat on screen.
//
// The scenes run frozen (the loop draws but never advances), so every shot
// is deterministic from its seed.

import { CONFIG } from './config.js';
import { makeWolf, makeRabbit } from './entities.js';

function stock(state, items) {
  for (const [kind, n] of Object.entries(items)) state.inventory.add(kind, n);
}

function buildCamp(state) {
  const { camp } = state.world;
  state.world.campfires.push({ x: camp.x + 60, y: camp.y + 40 });
  state.world.shelters.push({ x: camp.x - 90, y: camp.y + 60 });
  state.player.x = camp.x + 10;
  state.player.y = camp.y + 90;
}

function placeWolves(state, count, dist) {
  const p = state.player;
  for (let i = 0; i < count; i++) {
    const angle = -0.6 + i * 0.9;
    state.wolves.push(makeWolf(
      p.x + Math.cos(angle) * dist,
      p.y + Math.sin(angle) * dist - 40,
    ));
  }
}

export function applyShot(state, name, { sound } = {}) {
  if (sound) void sound; // shots are silent; sound starts on a real gesture.
  state.screen = 'play';
  state.toasts = [];
  state.bannerT = 0;
  state.hoverLabel = '';

  if (name === 'day') {
    // Midday: the survivor at a built camp, gathering done, a rabbit near.
    state.elapsed = 45;
    stock(state, { wood: 12, stone: 8, fiber: 6, berry: 5, mushroom: 3, rawMeat: 2, axe: 1 });
    buildCamp(state);
    state.player.hunger = 82;
    state.player.hp = 96;
    state.rabbits.push(makeRabbit(state.player.x + 180, state.player.y - 120));
    state.weather = 'clear';
  } else if (name === 'night') {
    // Deep night: wolves close in on the campfire light, torch in hand.
    state.elapsed = 125;
    stock(state, { wood: 9, stone: 5, fiber: 4, berry: 3, mushroom: 2, rawMeat: 4, cookedMeat: 1, axe: 1, spear: 1, torch: 1 });
    buildCamp(state);
    state.player.hunger = 62;
    state.player.hp = 78;
    placeWolves(state, 3, 260);
    state.weather = 'clear';
  } else if (name === 'craft') {
    // Dusk: the crafting menu open over a rich camp, everything gathered.
    state.elapsed = 100;
    stock(state, { wood: 24, stone: 15, fiber: 12, berry: 8, mushroom: 5, rawMeat: 4, cookedMeat: 2, bandage: 1, axe: 1 });
    buildCamp(state);
    state.player.hunger = 74;
    state.player.hp = 88;
    state.craftOpen = true;
    state.weather = 'clear';
  } else if (name === 'storm') {
    // Rainy day: chopping a tree mid-swing, storm light, rabbit fleeing.
    state.elapsed = 60;
    stock(state, { wood: 6, stone: 4, fiber: 3, berry: 2, axe: 1 });
    buildCamp(state);
    state.player.hunger = 70;
    state.player.hp = 92;
    state.weather = 'rain';
    const tree = state.world.trees.find((t) => Math.hypot(t.x - state.player.x, t.y - state.player.y) < 500);
    if (tree) {
      tree.hits = 2;
      state.player.x = tree.x - 60;
      state.player.y = tree.y + 40;
      state.player.swingT = 0.2;
      state.player.facing = 1;
    }
    state.rabbits.push(makeRabbit(state.player.x + 220, state.player.y + 90));
  } else {
    // Unknown scene: plain midday, like 'day' without the extras.
    state.elapsed = 45;
    stock(state, { wood: 8, stone: 6, fiber: 4, berry: 4 });
    buildCamp(state);
  }
}
