// Emberfall Vale — crafting. One clear job: the recipe list, what each one
// costs, what it needs (a campfire nearby, or nothing), and what it gives.

export const RECIPES = [
  {
    id: 'axe',
    name: 'Wooden Axe',
    desc: 'Chop twice as fast, hit harder.',
    cost: { wood: 2, stone: 1 },
    needs: null,
    gives: { axe: 1 },
    once: true,
  },
  {
    id: 'spear',
    name: 'Stone Spear',
    desc: 'A real weapon. Wolves think twice.',
    cost: { wood: 2, stone: 2 },
    needs: null,
    gives: { spear: 1 },
    once: true,
  },
  {
    id: 'torch',
    name: 'Torch',
    desc: 'Carry light into the dark.',
    cost: { wood: 1, fiber: 1 },
    needs: null,
    gives: { torch: 1 },
    once: true,
  },
  {
    id: 'campfire',
    name: 'Campfire',
    desc: 'Light, warmth, healing.',
    cost: { wood: 5, stone: 3 },
    needs: null,
    gives: null,
    place: 'campfire',
  },
  {
    id: 'shelter',
    name: 'Lean-to Shelter',
    desc: 'Rest here: hunger drains half as fast.',
    cost: { wood: 8, fiber: 4 },
    needs: null,
    gives: null,
    place: 'shelter',
  },
  {
    id: 'cookedMeat',
    name: 'Cooked Meat',
    desc: 'Roast raw meat at a campfire.',
    cost: { rawMeat: 1 },
    needs: 'campfire',
    gives: { cookedMeat: 1 },
    once: false,
  },
  {
    id: 'bandage',
    name: 'Bandage',
    desc: 'Woven fiber. Heals 25 health.',
    cost: { fiber: 2 },
    needs: null,
    gives: { bandage: 1 },
    once: false,
  },
];

export function recipeAvailable(recipe, inventory, nearFire) {
  if (recipe.once && inventory.count(recipe.id) > 0) return { ok: false, why: 'Already made.' };
  if (recipe.needs === 'campfire' && !nearFire) return { ok: false, why: 'Needs a campfire nearby.' };
  if (!inventory.has(recipe.cost)) return { ok: false, why: 'Not enough resources.' };
  return { ok: true, why: '' };
}

export function costText(cost) {
  return Object.entries(cost)
    .map(([kind, n]) => `${n} ${kind}`)
    .join(' + ');
}
