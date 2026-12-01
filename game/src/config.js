// Emberfall Vale — tuning and world constants. One clear job: every number
// the rest of the game balances against lives here, so a tweak never hunts
// through gameplay code.

export const CONFIG = {
  canvasWidth: 1280,
  canvasHeight: 800,
  worldWidth: 2600,
  worldHeight: 2000,

  // A full day lasts 150 seconds: dawn 15, day 75, dusk 20, night 40.
  dayLengthSec: 150,
  dawnEnd: 15,
  dayEnd: 90,
  duskEnd: 110,
  winDays: 5, // survive 5 nights; dawn of day 6 is the win screen.

  playerSpeed: 215,
  playerRadius: 16,
  gatherRange: 130, // how far from the click a node may be to work on it
  attackRange: 150,
  swingCooldownSec: 0.38,

  hungerDrainPerSec: 0.55, // 100 hunger lasts about 3 minutes without food
  starveDamagePerSec: 2,
  regenPerSec: 1.5, // near fire or shelter, while well fed
  wolfBiteDamage: 12,
  wolfBiteCooldownSec: 1.0,

  campfireLightRadius: 280,
  torchLightRadius: 190,
  playerLightRadius: 110,
  shelterBuffRadius: 210,
  campfireCookRadius: 140,

  wolfBaseCount: 2, // +1 per night survived, capped below
  wolfMaxCount: 6,
  rabbitCount: 7,
};

export const FOOD = {
  berry: { hunger: 18, hp: 0 },
  mushroom: { hunger: 12, hp: 0 },
  rawMeat: { hunger: 10, hp: -5 },
  cookedMeat: { hunger: 45, hp: 6 },
  bandage: { hunger: 0, hp: 25 },
};

// Which inventory entries are usable with a number key / click.
export const CONSUMABLES = ['berry', 'mushroom', 'rawMeat', 'cookedMeat', 'bandage'];

export const ITEM_LABELS = {
  wood: 'Wood',
  stone: 'Stone',
  fiber: 'Fiber',
  berry: 'Berries',
  mushroom: 'Mushroom',
  rawMeat: 'Raw Meat',
  cookedMeat: 'Cooked Meat',
  bandage: 'Bandage',
  axe: 'Wooden Axe',
  spear: 'Stone Spear',
  torch: 'Torch',
  campfire: 'Campfire',
  shelter: 'Shelter',
};
