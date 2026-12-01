// Emberfall Vale — the game itself. One clear job: own the state, run the
// loop, and turn input into actions (gather, fight, eat, craft, place). It
// wires together config, world, entities, inventory, crafting, input, audio
// and render — and nothing else decides what happens when.

import { CONFIG, CONSUMABLES } from './config.js';
import { makeRng, seedFromString } from './random.js';
import { SoundEngine } from './audio.js';
import { generateWorld, phaseAt, lightAt, dayNumber, timeLabel } from './world.js';
import {
  makePlayer,
  makeRabbit,
  updatePlayer,
  updateWolves,
  updateRabbits,
  spawnNightWolves,
  playerNearFire,
} from './entities.js';
import { Inventory } from './inventory.js';
import { RECIPES, recipeAvailable } from './crafting.js';
import { createInput } from './input.js';
import { drawGame } from './render.js';
import { applyShot } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
window.addEventListener('error', (e) => {
  window.__bootError = String(e.message || e.error || 'unknown error');
  document.title = 'BOOT ERROR';
});

const params = new URLSearchParams(location.search);
const seedParam = params.get('seed');
const shotParam = params.get('shot');
const seed = seedParam
  ? (Number.isFinite(Number(seedParam)) ? Number(seedParam) : seedFromString(seedParam))
  : (shotParam ? 7 : (Date.now() % 2147483647));

const sound = new SoundEngine();
const rng = makeRng(seed);

function newGameState() {
  const world = generateWorld(rng);
  const player = makePlayer(world.camp.x, world.camp.y);
  const rabbits = [];
  for (let i = 0; i < CONFIG.rabbitCount; i++) {
    rabbits.push(makeRabbit(
      world.camp.x + rng.range(-420, 420),
      world.camp.y + rng.range(-320, 320),
    ));
  }
  return {
    rng,
    world,
    player,
    rabbits,
    wolves: [],
    inventory: new Inventory(),
    sound,
    time: 0, // animation clock, always runs
    elapsed: 0, // game clock, runs only while playing
    phase: 'dawn',
    light: 1,
    dayNumber: 1,
    timeLabel: '06:00',
    weather: 'clear',
    weatherAt: rng.range(40, 80),
    screen: 'title',
    paused: false,
    frozen: false,
    craftOpen: false,
    helpOpen: false,
    toasts: [],
    particles: [],
    floaters: [],
    events: [],
    banner: '',
    bannerT: 0,
    hoverLabel: '',
    stats: { gathered: 0, crafted: 0, kills: 0 },
    score: 0,
    nextSwingAt: 0,
    lightCanvas: (() => {
      const c = document.createElement('canvas');
      c.width = CONFIG.canvasWidth;
      c.height = CONFIG.canvasHeight;
      return c;
    })(),
    cam: { x: 0, y: 0 },
    craftRows: [],
    seed,
  };
}

let state = newGameState();
const input = createInput(canvas, {
  onMouseDown: () => sound.unlock(),
  onKey: (code) => {
    sound.unlock();
    if (code === 'KeyM') {
      const muted = sound.toggleMute();
      toast(muted ? 'Sound muted.' : 'Sound on.');
    }
  },
});

// ---------- helpers ----------

function toast(text) {
  state.toasts.push({ text, life: 3 });
  if (state.toasts.length > 3) state.toasts.shift();
}

function banner(text, seconds = 2.6) {
  state.banner = text;
  state.bannerT = seconds;
}

function burst(x, y, color, n = 10, speed = 90) {
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2;
    const v = speed * (0.4 + Math.random() * 0.8);
    state.particles.push({
      x, y,
      vx: Math.cos(a) * v,
      vy: Math.sin(a) * v - 30,
      life: 0.7, maxLife: 0.7,
      color, size: 2 + Math.random() * 3,
    });
  }
}

function floater(x, y, text, color = '#ffe9a8') {
  state.floaters.push({ x, y, text, color, life: 1.1 });
}

function recomputeClock() {
  state.phase = phaseAt(state.elapsed);
  state.light = lightAt(state.elapsed);
  state.dayNumber = dayNumber(state.elapsed);
  state.timeLabel = timeLabel(state.elapsed);
}

function updateScore() {
  state.score = (state.dayNumber - 1) * 100
    + state.stats.gathered * 2
    + state.stats.crafted * 10
    + state.stats.kills * 15
    + Math.floor(state.player.hp / 10)
    + Math.floor(state.player.hunger / 10);
}

// ---------- actions ----------

function nearestNode(wx, wy) {
  const w = state.world;
  let best = null;
  let bestD = CONFIG.gatherRange;
  const consider = (obj, kind, label) => {
    const d = Math.hypot(obj.x - wx, obj.y - wy);
    if (d < bestD) {
      bestD = d;
      best = { obj, kind, label };
    }
  };
  for (const t of w.trees) consider(t, 'tree', `${t.kind === 'pine' ? 'Pine' : 'Oak'} tree — click to chop`);
  for (const r of w.rocks) consider(r, 'rock', 'Rock — click to mine stone');
  for (const b of w.bushes) {
    if (b.berries > 0) consider(b, 'bush', `Berry bush (${b.berries} left) — click to pick`);
  }
  for (const m of w.mushrooms) {
    if (!m.taken) consider(m, 'mushroom', 'Mushroom — click to pick');
  }
  for (const f of w.flax) consider(f, 'flax', 'Wild flax — click to gather fiber');
  return best;
}

function nearestCreature(wx, wy) {
  let best = null;
  let bestD = CONFIG.attackRange;
  for (const w of state.wolves) {
    const d = Math.hypot(w.x - wx, w.y - wy);
    if (d < bestD) {
      bestD = d;
      best = { obj: w, kind: 'wolf' };
    }
  }
  for (const r of state.rabbits) {
    const d = Math.hypot(r.x - wx, r.y - wy);
    if (d < bestD) {
      bestD = d;
      best = { obj: r, kind: 'rabbit' };
    }
  }
  return best;
}

function swingDamage() {
  const inv = state.inventory;
  if (inv.count('spear') > 0) return 25;
  if (inv.count('axe') > 0) return 14;
  return 10;
}

function doWorldClick(wx, wy) {
  const p = state.player;
  if (p.dead || state.time < state.nextSwingAt) return;
  // Whichever the click lands closest to — a creature or a resource — is the
  // target, so a rabbit wandering past a tree never steals a chop.
  const creature = nearestCreature(wx, wy);
  const node = nearestNode(wx, wy);
  const creatureD = creature ? Math.hypot(creature.obj.x - wx, creature.obj.y - wy) : Infinity;
  const nodeD = node ? Math.hypot(node.obj.x - wx, node.obj.y - wy) : Infinity;
  if (creature && creatureD <= nodeD) {
    attackCreature(creature);
    return;
  }
  if (node) {
    workNode(node);
    return;
  }
  if (creature) {
    attackCreature(creature);
  }
}

function attackCreature(creature) {
  const p = state.player;
  state.nextSwingAt = state.time + CONFIG.swingCooldownSec;
  p.swingT = CONFIG.swingCooldownSec;
  p.facing = creature.obj.x >= p.x ? 1 : -1;
  sound.swing();
  const dmg = swingDamage();
  creature.obj.hp -= dmg;
  creature.obj.hurtT = 0.35;
  const dist = Math.hypot(creature.obj.x - p.x, creature.obj.y - p.y) || 1;
  creature.obj.x += ((creature.obj.x - p.x) / dist) * 16;
  creature.obj.y += ((creature.obj.y - p.y) / dist) * 16;
  floater(creature.obj.x, creature.obj.y - 20, `-${dmg}`, '#ff8a7a');
  burst(creature.obj.x, creature.obj.y, '#c0392b', 8, 70);
  if (creature.obj.hp <= 0) {
    if (creature.kind === 'wolf') {
      state.inventory.add('rawMeat', 3);
      state.stats.kills += 1;
      floater(creature.obj.x, creature.obj.y - 36, '+3 Raw Meat', '#ffe9a8');
      toast('Wolf driven off! +3 raw meat — cook it at a campfire.');
    } else {
      state.inventory.add('rawMeat', 2);
      floater(creature.obj.x, creature.obj.y - 36, '+2 Raw Meat', '#ffe9a8');
      toast('Caught a rabbit. +2 raw meat.');
    }
    sound.pickup();
  }
}

function workNode(node) {
  const p = state.player;
  state.nextSwingAt = state.time + CONFIG.swingCooldownSec;
  p.swingT = CONFIG.swingCooldownSec;
  p.facing = node.obj.x >= p.x ? 1 : -1;
  const inv = state.inventory;
  if (node.kind === 'tree') {
    sound.chop();
    node.obj.hits += 1;
    burst(node.obj.x, node.obj.y - 20, '#8a5a2b', 8, 80);
    const need = inv.count('axe') > 0 ? 2 : node.obj.hitsNeeded;
    if (node.obj.hits >= need) {
      state.world.trees = state.world.trees.filter((t) => t !== node.obj);
      inv.add('wood', 3);
      if (state.rng.chance(0.5)) inv.add('fiber', 1);
      state.stats.gathered += 1;
      floater(node.obj.x, node.obj.y - 30, '+3 Wood', '#ffe9a8');
      sound.pickup();
    }
  } else if (node.kind === 'rock') {
    sound.mine();
    node.obj.hits += 1;
    burst(node.obj.x, node.obj.y - 8, '#9aa0a8', 8, 80);
    const need = inv.count('axe') > 0 ? 2 : node.obj.hitsNeeded;
    if (node.obj.hits >= need) {
      state.world.rocks = state.world.rocks.filter((r) => r !== node.obj);
      inv.add('stone', 3);
      state.stats.gathered += 1;
      floater(node.obj.x, node.obj.y - 24, '+3 Stone', '#ffe9a8');
      sound.pickup();
    }
  } else if (node.kind === 'bush') {
    sound.pickup();
    const n = node.obj.berries;
    node.obj.berries = 0;
    node.obj.regrowAt = state.elapsed + 60;
    inv.add('berry', n);
    state.stats.gathered += 1;
    floater(node.obj.x, node.obj.y - 24, `+${n} Berries`, '#ff9a9a');
    burst(node.obj.x, node.obj.y - 10, '#c0392b', 6, 50);
  } else if (node.kind === 'mushroom') {
    sound.pickup();
    node.obj.taken = true;
    inv.add('mushroom', 1);
    state.stats.gathered += 1;
    floater(node.obj.x, node.obj.y - 20, '+1 Mushroom', '#ffe9a8');
  } else if (node.kind === 'flax') {
    sound.pickup();
    state.world.flax = state.world.flax.filter((f) => f !== node.obj);
    inv.add('fiber', 2);
    state.stats.gathered += 1;
    floater(node.obj.x, node.obj.y - 20, '+2 Fiber', '#b8e986');
  }
}

function tryCraft(recipe) {
  const nearFire = playerNearFire(state);
  const avail = recipeAvailable(recipe, state.inventory, nearFire);
  if (!avail.ok) {
    toast(avail.why);
    return;
  }
  if (!state.inventory.spend(recipe.cost)) {
    toast('Not enough resources.');
    return;
  }
  if (recipe.place === 'campfire') {
    state.world.campfires.push({ x: state.player.x + 46, y: state.player.y + 30 });
    toast('Campfire built! Warmth, light — and a place to cook meat.');
    sound.place();
  } else if (recipe.place === 'shelter') {
    state.world.shelters.push({ x: state.player.x - 60, y: state.player.y + 40 });
    toast('Shelter built! Rest here: hunger drains half as fast.');
    sound.place();
  } else if (recipe.gives) {
    for (const [kind, n] of Object.entries(recipe.gives)) state.inventory.add(kind, n);
    toast(`${recipe.name} crafted!`);
    sound.craft();
  }
  state.stats.crafted += 1;
}

function eatAt(index) {
  const kind = CONSUMABLES[index];
  if (!kind) return;
  const msg = state.inventory.use(kind, state.player);
  if (msg) {
    toast(msg);
    sound.eat();
  }
}

// ---------- per-frame input ----------

function handlePressedKeys() {
  for (const code of input.pressedKeys) {
    if (state.screen === 'title' && (code === 'Enter' || code === 'Space')) {
      startPlay();
      continue;
    }
    if ((state.screen === 'dead' || state.screen === 'win') && code === 'KeyR') {
      restart();
      continue;
    }
    if (state.screen !== 'play') continue;
    if (code === 'KeyC') state.craftOpen = !state.craftOpen;
    else if (code === 'KeyH') state.helpOpen = !state.helpOpen;
    else if (code === 'KeyP') {
      state.paused = !state.paused;
      toast(state.paused ? 'Paused. Press P to keep playing.' : 'Back to it.');
    } else if (code.startsWith('Digit')) {
      const n = Number(code.slice(5));
      if (state.craftOpen && n >= 1 && n <= RECIPES.length) tryCraft(RECIPES[n - 1]);
      else if (!state.craftOpen) eatAt(n - 1);
    } else if (code === 'Escape') {
      state.craftOpen = false;
      state.helpOpen = false;
    }
  }
  input.pressedKeys.length = 0;
}

function handleClick() {
  if (!input.clicked) return;
  const c = input.clicked;
  input.clicked = null;
  if (state.screen === 'title') {
    startPlay();
    return;
  }
  if (state.screen !== 'play') return;
  if (state.helpOpen) {
    state.helpOpen = false;
    return;
  }
  if (state.craftOpen) {
    const row = state.craftRows.find(
      (r) => c.x >= r.x + 8 && c.x <= r.x + r.w - 8 && c.y >= r.y && c.y <= r.y + r.h,
    );
    if (row) {
      tryCraft(row.recipe);
      return;
    }
    if (c.x > CONFIG.canvasWidth - 470 && c.y > 140 && c.y < 560) return; // clicked panel, not the world
    state.craftOpen = false;
  }
  doWorldClick(c.x + state.cam.x, c.y + state.cam.y);
}

function startPlay() {
  if (state.screen !== 'title') return;
  state.screen = 'play';
  sound.unlock();
  banner('Day 1 — gather wood and stone before dark', 3.2);
  toast('Chop trees, mine rocks, pick berries. Press C to craft.');
}

function restart() {
  state = newGameState();
  window.__game = state;
  state.screen = 'play';
  banner('Day 1 — gather wood and stone before dark', 3.2);
}

// ---------- update ----------

function update(dt) {
  state.time += dt;
  if (state.screen !== 'play' || state.paused || state.frozen) return;
  const prevPhase = state.phase;
  state.elapsed += dt;
  recomputeClock();

  if (state.phase !== prevPhase) {
    if (state.phase === 'dusk') {
      spawnNightWolves(state, state.rng);
      banner('Dusk — wolves are coming. Get to your fire!', 3);
    } else if (state.phase === 'dawn') {
      if (state.dayNumber > CONFIG.winDays) {
        state.screen = 'win';
        sound.win();
        updateScore();
        return;
      }
      banner(`Day ${state.dayNumber} — you made it through the night`, 3);
      sound.dawn();
    } else if (state.phase === 'night') {
      banner('Night falls over the vale…', 2.4);
    }
  }

  // weather: occasional rain
  if (state.elapsed >= state.weatherAt) {
    state.weather = state.weather === 'rain' ? 'clear' : (state.rng.chance(0.3) ? 'rain' : 'clear');
    state.weatherAt = state.elapsed + state.rng.range(25, 60);
    if (state.weather === 'rain') toast('Rain moves in — the fire still burns.');
  }

  updatePlayer(state, dt, input);
  updateWolves(state, dt);
  updateRabbits(state, dt, state.rng);

  // berry bushes regrow
  for (const b of state.world.bushes) {
    if (b.berries === 0 && state.elapsed >= b.regrowAt) b.berries = 3;
  }

  // drain events from the entities
  for (const ev of state.events) {
    if (ev.type === 'playerHurt') sound.hurt();
    if (ev.type === 'wolvesHowl') sound.wolfHowl();
  }
  state.events.length = 0;

  // toasts, particles, floaters, banner
  for (const t of state.toasts) t.life -= dt;
  state.toasts = state.toasts.filter((t) => t.life > 0);
  for (const pt of state.particles) {
    pt.life -= dt;
    pt.x += pt.vx * dt;
    pt.y += pt.vy * dt;
    pt.vy += 160 * dt;
  }
  state.particles = state.particles.filter((pt) => pt.life > 0);
  for (const ft of state.floaters) ft.life -= dt;
  state.floaters = state.floaters.filter((ft) => ft.life > 0);
  if (state.bannerT > 0) state.bannerT -= dt;

  // hover label for the node under the mouse
  const node = nearestNode(input.mouse.wx, input.mouse.wy);
  const creature = nearestCreature(input.mouse.wx, input.mouse.wy);
  if (creature) {
    state.hoverLabel = creature.kind === 'wolf' ? 'Wolf — click to fight!' : 'Rabbit — click to hunt';
  } else if (node) {
    state.hoverLabel = node.label;
  } else {
    state.hoverLabel = '';
  }

  updateScore();

  if (state.player.dead && state.screen === 'play') {
    state.screen = 'dead';
    sound.lose();
    updateScore();
  }
}

// ---------- loop ----------

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  handlePressedKeys();
  handleClick();
  update(dt);
  drawGame(ctx, state, input);
  requestAnimationFrame(frame);
}

// Shot mode: build a fixed scene for screenshots, then render it frozen.
if (shotParam) {
  applyShot(state, shotParam, { sound });
  state.frozen = true;
  recomputeClock();
  requestAnimationFrame(frame);
} else {
  recomputeClock();
  requestAnimationFrame(frame);
}

// Exposed for debugging and for the screenshot harness.
window.__game = state;
window.__newGame = () => {
  state = newGameState();
  window.__game = state;
};
