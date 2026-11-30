// The screenshot scenes behind ?shot=day|gather|night|dawn. Each one plays the real rules
// forward from a fresh world for a fixed stretch, steered by a simple autopilot (walk to the
// nearest thing worth gathering, swing the axe when it is in reach, build the campfire and
// the shelter as soon as the pack can pay, stand by the fire once night falls), so each
// frame is what a short game really looks like and the same seed always gives the same frame.

import { DAY_LENGTH, STEP } from './config.js';
import { ACTION_BUILD_FIRE, ACTION_BUILD_SHELTER, ACTION_EAT } from './input.js';
import { EVENT_OVER, EVENT_WIN } from './world.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE, SCREEN_WIN } from './render.js';

const DAY_SECONDS = 35;
const GATHER_SECONDS = 58;
const NIGHT_SECONDS = 100;
const DAWN_SECONDS = 140;
const SAMPLE = STEP;

function distance(a, b) {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

// Radii the world uses when it pushes the player out of things (world.js).
const BLOCK_RADIUS = { tree: 20, rock: 18 };

/**
 * A direction toward (tx, ty) that veers around anything sitting on the straight path —
 * without this the autopilot walks straight into its own campfire when a tree stands
 * just behind it and never gets there.
 */
function steerToward(state, tx, ty) {
  const player = state.player;
  const dx = tx - player.x;
  const dy = ty - player.y;
  const d = Math.hypot(dx, dy);
  if (d < 1) return { x: 0, y: 0 };
  let dir = { x: dx / d, y: dy / d };
  const ahead = { x: player.x + dir.x * 48, y: player.y + dir.y * 48 };
  const obstacles = [];
  for (const resource of state.resources) {
    if (resource.active && (resource.kind === 'tree' || resource.kind === 'rock')) {
      obstacles.push({ x: resource.x, y: resource.y, radius: BLOCK_RADIUS[resource.kind] });
    }
  }
  for (const pond of state.ponds) obstacles.push({ x: pond.x, y: pond.y, radius: pond.radius });
  for (const structure of state.structures) {
    obstacles.push({ x: structure.x, y: structure.y, radius: structure.kind === 'shelter' ? 30 : 16 });
  }
  for (const obstacle of obstacles) {
    if (distance(ahead, obstacle) < obstacle.radius + 18) {
      // Veer to the side away from the obstacle's centre.
      const side = Math.sign((obstacle.x - player.x) * dir.y - (obstacle.y - player.y) * dir.x) || 1;
      const px = -dir.y * side;
      const py = dir.x * side;
      const m = Math.hypot(dir.x + px * 1.4, dir.y + py * 1.4);
      dir = { x: (dir.x + px * 1.4) / m, y: (dir.y + py * 1.4) / m };
      break;
    }
  }
  return dir;
}

/**
 * One step of steering for the autopilot. `goal` says what the scene is after: gather
 * wood and stone first, then a campfire, then a shelter, then safety by the fire at night.
 */
function autopilot(state, inventory, goal) {
  const player = state.player;
  let actions = 0;
  const hasFire = state.structures.some((s) => s.kind === 'campfire');
  const hasShelter = state.structures.some((s) => s.kind === 'shelter');
  if (goal.fire && !hasFire && inventory.canBuild('campfire')) actions |= ACTION_BUILD_FIRE;
  if (goal.shelter && !hasShelter && inventory.canBuild('shelter')) actions |= ACTION_BUILD_SHELTER;
  if (player.hunger < 65 && inventory.has('berry', 1)) actions |= ACTION_EAT;

  // At night, stand by the fire: its light turns the wolves aside. Swing at any wolf
  // foolish enough to come within reach.
  if (state.time.isNight) {
    const fire = state.structures.find((s) => s.kind === 'campfire');
    let nearestWolf = null;
    let nearestDistance = Infinity;
    for (const wolf of state.wolves) {
      const d = distance(player, wolf);
      if (d < nearestDistance) {
        nearestDistance = d;
        nearestWolf = wolf;
      }
    }
    if (nearestWolf !== null && nearestDistance < 110) {
      return { direction: { x: 0, y: 0 }, swing: { x: nearestWolf.x, y: nearestWolf.y }, actions };
    }
    if (fire) {
      const d = distance(player, fire);
      if (d > 60) {
        const angle = Math.atan2(fire.y - player.y, fire.x - player.x);
        return { direction: { x: Math.cos(angle), y: Math.sin(angle) }, swing: null, actions };
      }
      return { direction: { x: 0, y: 0 }, swing: null, actions };
    }
  }

  // By day, gather. Spend the pack on the next build first: the campfire needs wood and
  // stone, the shelter needs wood and fibre — chase the scarcest thing the next build
  // still needs, so the build actually happens instead of endless wood-chopping.
  // Anchor on the named build when it exists; until the shelter is built, stay by the
  // campfire, so the shelter goes up next to the fire and both stay in frame.
  const anchor = goal.anchor
    ? state.structures.find((s) => s.kind === goal.anchor)
      ?? state.structures.find((s) => s.kind === 'campfire')
      ?? null
    : null;
  const want = [];
  if (goal.fire && !hasFire) {
    if (inventory.counts.wood < 5) want.push('tree');
    if (inventory.counts.stone < 3) want.push('rock');
  }
  if (goal.shelter && !hasShelter) {
    if (inventory.counts.wood < 10) want.push('tree');
    if (inventory.counts.fiber < 4) want.push('grass');
  }
  if (inventory.counts.berry < 4) want.push('bush');
  if (want.length === 0) want.push('tree', 'bush', 'grass', 'rock');
  let target = null;
  let targetDistance = Infinity;
  // Gather near the anchor first, so the build stays in frame — but if the ground around
  // it is picked clean, widen the search instead of idling at the fire forever.
  // The gather scene keeps a tighter first ring, so the campfire stays well inside the
  // frame while the player chops.
  const radii = goal.radius ?? [380, 700, Infinity];
  for (const radius of radii) {
    for (const kind of want) {
      for (const resource of state.resources) {
        if (!resource.active || resource.kind !== kind) continue;
        if (anchor && distance(resource, anchor) > radius) continue;
        const d = distance(player, resource);
        if (d < targetDistance) {
          targetDistance = d;
          target = resource;
        }
      }
      if (target !== null) break;
    }
    if (target !== null) break;
    targetDistance = Infinity;
  }
  if (target === null && anchor) {
    // Nothing worth gathering near the build: walk back to it and wait there.
    const d = distance(player, anchor);
    if (d > 70) {
      return { direction: steerToward(state, anchor.x, anchor.y), swing: null, actions };
    }
    return { direction: { x: 0, y: 0 }, swing: null, actions };
  }
  if (target === null) return { direction: { x: 0, y: 0 }, swing: null, actions };
  if (targetDistance < 85) {
    return { direction: { x: 0, y: 0 }, swing: { x: target.x, y: target.y }, actions };
  }
  return { direction: steerToward(state, target.x, target.y), swing: null, actions };
}

/**
 * Set `world` to the named scene (day, gather, night or dawn; any other name is day) and
 * return the screen to draw over it and the best score to show.
 */
export function stageShot(name, world) {
  world.reset();
  const scene = name === 'gather' ? 'gather' : name === 'night' ? 'night' : name === 'dawn' ? 'dawn' : 'day';
  const seconds = scene === 'gather' ? GATHER_SECONDS : scene === 'night' ? NIGHT_SECONDS : scene === 'dawn' ? DAWN_SECONDS : DAY_SECONDS;
  const goal = {
    fire: scene !== 'day',
    shelter: scene === 'dawn' || scene === 'gather',
    anchor: scene === 'gather' ? 'campfire' : scene === 'dawn' ? 'shelter' : null,
    radius: scene === 'gather' ? [220, 380, 700, Infinity] : [380, 700, Infinity],
  };
  const limit = seconds / SAMPLE;
  for (let index = 0; index < limit; index += 1) {
    const input = autopilot(world.state, world.inventory, goal);
    const events = world.step(SAMPLE, input, false);
    if (events & EVENT_OVER) break;
    if (events & EVENT_WIN) break;
    // Dawn: stop late in the dawn phase, so the player has walked back to the shelter.
    if (scene === 'dawn' && world.state.time.day === 1 && world.state.time.fraction >= 0.99) break;
    // Night: stop once a wolf has closed in near the fire, clearly in frame.
    if (scene === 'night' && world.state.time.isNight && world.state.wolves.length > 0) {
      const near = world.state.wolves.some((w) => distance(world.state.player, w) < 170);
      if (near) break;
    }
  }
  const over = world.state.over;
  const won = world.state.won;
  return {
    screen: won ? SCREEN_WIN : over ? SCREEN_OVER : SCREEN_PLAY,
    best: world.state.score,
  };
}

export { SCREEN_TITLE };
