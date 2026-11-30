// Every tuning number and colour in one place. The playfield is a fixed 1280x720 logical
// area; the renderer scales it to the window, so no rule below depends on the screen size.
// The world itself is larger (2400x1600) and the camera follows the survivor.

export const VIEW = { width: 1280, height: 720 };
export const WORLD = { width: 2400, height: 1600 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

/** One full day (daylight, dusk, night, dawn) lasts this long, in seconds. */
export const DAY_LENGTH = 120;
/** Survive this many full days and dawn breaks on a win. */
export const DAYS_TO_WIN = 3;

export const PLAYER = {
  radius: 16,
  speed: 215,
  reach: 100,
  swingCooldown: 0.38,
  swingArc: 1.9,
  invulnerable: 1.0,
};

export const VITALS = {
  healthMax: 100,
  hungerMax: 100,
  hungerDrainDay: 0.45,
  hungerDrainNight: 0.62,
  starveDamage: 2.0,
  fedRegen: 1.6,
  berryHunger: 22,
  berryHealth: 4,
  wolfDamage: 10,
  campfireHeal: 1.2,
  shelterHeal: 3.0,
};

export const WOLF = {
  radius: 17,
  speed: 148,
  hp: 3,
  damage: 10,
  attackCooldown: 1.2,
  attackRange: 30,
  /** Wolves will not step inside this radius of a lit campfire. */
  fireKeepOut: 135,
};

/** What each swing at a resource yields, and how many hits it takes. */
export const HARVEST = {
  tree: { hits: 3, yield: 'wood', perHit: 1, regrow: 45 },
  rock: { hits: 3, yield: 'stone', perHit: 1, regrow: 60 },
  bush: { hits: 1, yield: 'berry', perHit: 2, regrow: 25 },
  grass: { hits: 1, yield: 'fiber', perHit: 1, regrow: 18 },
};

/** Crafting recipes: what a build costs, and what it gives the survivor. */
export const RECIPES = {
  campfire: { wood: 5, stone: 3, label: 'Campfire', key: 'Q' },
  shelter: { wood: 10, fiber: 4, label: 'Shelter', key: 'F' },
};

export const PALETTE = {
  dayGrass: '#69a84f',
  dayGrassDark: '#5c9445',
  dayDirt: '#b08954',
  dayWater: '#4a90c2',
  nightGrass: '#2c4636',
  nightGrassDark: '#243a2c',
  nightWater: '#1d3a52',
  duskGrass: '#7d7a4a',
  treeTrunk: '#6b4a2f',
  treeLeaf: '#2f7d32',
  treeLeafLight: '#4caf50',
  rock: '#8d99ae',
  rockDark: '#6c757d',
  berry: '#e63946',
  bushLeaf: '#2a6f3f',
  playerTunic: '#3e7d44',
  playerSkin: '#e8b98a',
  playerHat: '#8b5a2b',
  wolf: '#aab4c8',
  wolfDark: '#7c879e',
  wolfEye: '#ff3b30',
  fire: '#ff9f1c',
  fireCore: '#ffd60a',
  fireGlow: 'rgba(255, 159, 28, 0.28)',
  panel: 'rgba(20, 28, 20, 0.72)',
  panelEdge: '#d9c08a',
  text: '#f5f0e1',
  muted: '#c9c2a8',
  health: '#e63946',
  hunger: '#ff9f1c',
  nightTint: 'rgba(8, 16, 48, 0.55)',
  duskTint: 'rgba(120, 60, 30, 0.22)',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best score is kept between visits (this browser only). */
export const BEST_KEY = 'emberwood.best';
