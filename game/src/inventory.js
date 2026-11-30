// The survivor's pack: what has been gathered, and what can be built from it.
// Crafting spends one resource to save another — wood and stone become a fire that keeps the
// night's wolves back, wood and fibre become a shelter that mends the survivor.

import { RECIPES } from './config.js';

export const ITEMS = ['wood', 'stone', 'berry', 'fiber'];
export const ITEM_LABELS = { wood: 'Wood', stone: 'Stone', berry: 'Berries', fiber: 'Fiber' };
export const ITEM_COLORS = { wood: '#b08954', stone: '#adb5bd', berry: '#e63946', fiber: '#90be6d' };

export function createInventory() {
  const counts = { wood: 0, stone: 0, berry: 0, fiber: 0 };
  let gathered = 0;
  return {
    counts,
    get gathered() {
      return gathered;
    },
    /** Empty the pack: called whenever a new run starts. */
    reset() {
      for (const item of ITEMS) counts[item] = 0;
      gathered = 0;
    },
    add(item, amount) {
      counts[item] += amount;
      gathered += amount;
    },
    has(item, amount) {
      return counts[item] >= amount;
    },
    /** What building `kind` costs, or null when the pack cannot pay for it. */
    costOf(kind) {
      return RECIPES[kind] ?? null;
    },
    canBuild(kind) {
      const recipe = RECIPES[kind];
      if (!recipe) return false;
      return ITEMS.every((item) => recipe[item] === undefined || counts[item] >= recipe[item]);
    },
    /** Spend the recipe for `kind`; returns false when the pack cannot pay. */
    build(kind) {
      if (!this.canBuild(kind)) return false;
      const recipe = RECIPES[kind];
      for (const item of ITEMS) {
        if (recipe[item] !== undefined) counts[item] -= recipe[item];
      }
      return true;
    },
  };
}
