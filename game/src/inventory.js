// Emberfall Vale — the pack. One clear job: what the survivor carries, in
// what amount, and the small rules for adding, spending and eating it.

import { FOOD } from './config.js';

export class Inventory {
  constructor() {
    this.items = new Map();
  }

  count(kind) {
    return this.items.get(kind) ?? 0;
  }

  add(kind, n = 1) {
    this.items.set(kind, this.count(kind) + n);
  }

  has(cost) {
    return Object.entries(cost).every(([kind, n]) => this.count(kind) >= n);
  }

  spend(cost) {
    if (!this.has(cost)) return false;
    for (const [kind, n] of Object.entries(cost)) {
      this.items.set(kind, this.count(kind) - n);
    }
    return true;
  }

  // Eat or use a consumable; returns a message for the toast line, or null.
  use(kind, player) {
    if (this.count(kind) <= 0) return null;
    if (kind === 'bandage') {
      if (player.hp >= player.maxHp) return 'Already at full health.';
      this.add(kind, -1);
      player.hp = Math.min(player.maxHp, player.hp + FOOD.bandage.hp);
      return 'Bandaged up. +25 health.';
    }
    const food = FOOD[kind];
    if (!food) return null;
    if (player.hunger >= player.maxHunger && food.hp <= 0) return 'Already full.';
    this.add(kind, -1);
    player.hunger = Math.min(player.maxHunger, player.hunger + food.hunger);
    if (food.hp !== 0) player.hp = Math.max(1, Math.min(player.maxHp, player.hp + food.hp));
    if (kind === 'rawMeat') return 'Ate raw meat. Filling, but it hurt a little.';
    if (kind === 'cookedMeat') return 'Ate cooked meat. Warm and filling. +45 hunger.';
    if (kind === 'berry') return 'Ate berries. +18 hunger.';
    return 'Ate a mushroom. +12 hunger.';
  }

  // The resource row the HUD draws, in a fixed, readable order.
  resourceList() {
    const order = ['wood', 'stone', 'fiber', 'berry', 'mushroom', 'rawMeat', 'cookedMeat'];
    return order.map((kind) => ({ kind, n: this.count(kind) }));
  }

  // Tools and gear the survivor owns (axe, spear, torch), for the HUD.
  gearList() {
    return ['axe', 'spear', 'torch'].filter((kind) => this.count(kind) > 0);
  }
}
