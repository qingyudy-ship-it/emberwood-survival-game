// The game's rules and state, with no drawing and no browser in it: the survivor, the
// resources to gather, the things built from them, the wolves that come at night, hunger and
// health, and the day-night clock. step() advances one fixed step and returns what happened
// as bit flags, so the caller can react without the world knowing about screens or sound.

import {
  DAY_LENGTH,
  DAYS_TO_WIN,
  HARVEST,
  PLAYER,
  VITALS,
  WOLF,
  WORLD,
} from './config.js';
import { describeTime, PHASE_NIGHT } from './daynight.js';
import { createInventory } from './inventory.js';
import { ACTION_BUILD_FIRE, ACTION_BUILD_SHELTER, ACTION_EAT } from './input.js';

export const EVENT_HIT = 1;
export const EVENT_GATHER = 2;
export const EVENT_OVER = 4;
export const EVENT_WIN = 8;
export const EVENT_NIGHT = 16;
export const EVENT_BUILD = 32;
export const EVENT_EAT = 64;

const RESOURCE_COUNTS = { tree: 34, rock: 18, bush: 16, grass: 26 };
const RESOURCE_RADIUS = { tree: 20, rock: 18, bush: 14, grass: 10 };
const POND_COUNT = 2;

function distance(a, b) {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

function angleDifference(a, b) {
  let diff = a - b;
  while (diff > Math.PI) diff -= Math.PI * 2;
  while (diff < -Math.PI) diff += Math.PI * 2;
  return Math.abs(diff);
}

export function createWorld(random) {
  const inventory = createInventory();
  const state = {
    player: {
      x: WORLD.width / 2,
      y: WORLD.height / 2,
      facing: -Math.PI / 2,
      health: VITALS.healthMax,
      hunger: VITALS.hungerMax,
      swingTimer: 0,
      swingAngle: 0,
      swingCooldown: 0,
      invulnerable: 0,
      hurtFlash: 0,
    },
    elapsed: 0,
    time: describeTime(0),
    resources: [],
    structures: [],
    wolves: [],
    particles: [],
    toasts: [],
    score: 0,
    wolvesDrivenOff: 0,
    wolvesSlain: 0,
    builtCount: 0,
    nightSpawned: 0,
    over: false,
    won: false,
  };

  function scatter(count, margin) {
    const points = [];
    let guard = 0;
    while (points.length < count && guard < count * 40) {
      guard += 1;
      const point = {
        x: margin + random() * (WORLD.width - margin * 2),
        y: margin + random() * (WORLD.height - margin * 2),
      };
      if (distance(point, state.player) < 150) continue;
      if (points.some((other) => distance(point, other) < 110)) continue;
      points.push(point);
    }
    return points;
  }

  function reset() {
    state.elapsed = 0;
    inventory.reset();
    state.time = describeTime(0);
    state.player.x = WORLD.width / 2;
    state.player.y = WORLD.height / 2;
    state.player.facing = -Math.PI / 2;
    state.player.health = VITALS.healthMax;
    state.player.hunger = VITALS.hungerMax;
    state.player.swingTimer = 0;
    state.player.swingCooldown = 0;
    state.player.invulnerable = 0;
    state.player.hurtFlash = 0;
    state.resources = [];
    state.structures = [];
    state.wolves = [];
    state.particles = [];
    state.toasts = [];
    state.score = 0;
    state.wolvesDrivenOff = 0;
    state.wolvesSlain = 0;
    state.builtCount = 0;
    state.nightSpawned = 0;
    state.over = false;
    state.won = false;
    for (const [kind, count] of Object.entries(RESOURCE_COUNTS)) {
      for (const point of scatter(count, 90)) {
        state.resources.push({
          kind,
          x: point.x,
          y: point.y,
          hits: HARVEST[kind].hits,
          maxHits: HARVEST[kind].hits,
          active: true,
          regrow: 0,
          sway: random() * Math.PI * 2,
        });
      }
    }
    state.ponds = scatter(POND_COUNT, 220).map((point) => ({ ...point, radius: 78 }));
    state.flowers = scatter(46, 60).map((point) => ({ ...point, color: ['#f4a7b9', '#ffd60a', '#ffffff'][Math.floor(random() * 3)] }));
    toast('Gather wood, stone, berries and fibre — then build a campfire before dark.');
  }

  function toast(text) {
    state.toasts.push({ text, ttl: 4 });
    if (state.toasts.length > 3) state.toasts.shift();
  }

  function burst(x, y, color, count, speed) {
    for (let index = 0; index < count; index += 1) {
      const angle = random() * Math.PI * 2;
      const velocity = speed * (0.4 + random() * 0.6);
      state.particles.push({
        x,
        y,
        vx: Math.cos(angle) * velocity,
        vy: Math.sin(angle) * velocity,
        ttl: 0.5 + random() * 0.4,
        color,
        size: 2 + random() * 3,
      });
    }
    if (state.particles.length > 160) state.particles.splice(0, state.particles.length - 160);
  }

  function nearestCampfire(point) {
    let best = null;
    let bestDistance = Infinity;
    for (const structure of state.structures) {
      if (structure.kind !== 'campfire') continue;
      const d = distance(point, structure);
      if (d < bestDistance) {
        bestDistance = d;
        best = structure;
      }
    }
    return { structure: best, distance: bestDistance };
  }

  function nearShelter(point) {
    return state.structures.some((s) => s.kind === 'shelter' && distance(point, s) < 90);
  }

  function spawnWolves(count) {
    for (let index = 0; index < count; index += 1) {
      const angle = random() * Math.PI * 2;
      const radius = 620 + random() * 260;
      const x = Math.min(WORLD.width - 40, Math.max(40, state.player.x + Math.cos(angle) * radius));
      const y = Math.min(WORLD.height - 40, Math.max(40, state.player.y + Math.sin(angle) * radius));
      state.wolves.push({ x, y, hp: WOLF.hp, attackCooldown: 0, hurtTimer: 0, howl: 0.4 + random() * 0.6 });
    }
  }

  function pushOutOfObstacles(point, radius) {
    const obstacles = [];
    for (const resource of state.resources) {
      if (!resource.active || (resource.kind !== 'tree' && resource.kind !== 'rock')) continue;
      obstacles.push({ x: resource.x, y: resource.y, radius: RESOURCE_RADIUS[resource.kind] });
    }
    for (const pond of state.ponds) obstacles.push({ x: pond.x, y: pond.y, radius: pond.radius });
    for (const structure of state.structures) {
      obstacles.push({ x: structure.x, y: structure.y, radius: structure.kind === 'shelter' ? 30 : 16 });
    }
    for (const obstacle of obstacles) {
      const dx = point.x - obstacle.x;
      const dy = point.y - obstacle.y;
      const d = Math.hypot(dx, dy);
      const min = obstacle.radius + radius;
      if (d > 0 && d < min) {
        point.x = obstacle.x + (dx / d) * min;
        point.y = obstacle.y + (dy / d) * min;
      }
    }
  }

  function swingAt(point) {
    const player = state.player;
    if (player.swingCooldown > 0) return 0;
    player.swingCooldown = PLAYER.swingCooldown;
    player.swingTimer = 0.28;
    player.swingAngle = Math.atan2(point.y - player.y, point.x - player.x);
    player.facing = player.swingAngle;
    let events = 0;
    // Wolves first: the axe answers a threat before it answers a tree.
    let target = null;
    let targetDistance = Infinity;
    for (const wolf of state.wolves) {
      const d = distance(player, wolf);
      if (d < PLAYER.reach + WOLF.radius && angleDifference(player.swingAngle, Math.atan2(wolf.y - player.y, wolf.x - player.x)) < PLAYER.swingArc && d < targetDistance) {
        target = { kind: 'wolf', ref: wolf };
        targetDistance = d;
      }
    }
    if (target === null) {
      for (const resource of state.resources) {
        if (!resource.active) continue;
        const d = distance(player, resource);
        if (d < PLAYER.reach + RESOURCE_RADIUS[resource.kind] && angleDifference(player.swingAngle, Math.atan2(resource.y - player.y, resource.x - player.x)) < PLAYER.swingArc && d < targetDistance) {
          target = { kind: 'resource', ref: resource };
          targetDistance = d;
        }
      }
    }
    if (target === null) return events;
    if (target.kind === 'wolf') {
      const wolf = target.ref;
      wolf.hp -= 1;
      wolf.hurtTimer = 0.25;
      burst(wolf.x, wolf.y, '#e63946', 8, 120);
      if (wolf.hp <= 0) {
        state.wolves.splice(state.wolves.indexOf(wolf), 1);
        state.wolvesSlain += 1;
        toast('Wolf driven off! +25');
      }
      return events;
    }
    const resource = target.ref;
    const harvest = HARVEST[resource.kind];
    resource.hits -= 1;
    inventory.add(harvest.yield, harvest.perHit);
    burst(resource.x, resource.y - 10, resource.kind === 'tree' ? '#4caf50' : resource.kind === 'rock' ? '#adb5bd' : resource.kind === 'bush' ? '#e63946' : '#90be6d', 7, 90);
    if (resource.hits <= 0) {
      resource.active = false;
      resource.regrow = harvest.regrow;
      toast(`Gathered ${harvest.yield === 'berry' ? 'berries' : harvest.yield} — the ${resource.kind} will grow back.`);
    }
    return events | EVENT_GATHER;
  }

  function tryBuild(kind) {
    if (!inventory.canBuild(kind)) {
      toast(kind === 'campfire' ? 'Need 5 wood and 3 stone for a campfire.' : 'Need 10 wood and 4 fibre for a shelter.');
      return 0;
    }
    inventory.build(kind);
    const player = state.player;
    const angle = player.facing;
    state.structures.push({
      kind,
      x: player.x + Math.cos(angle) * 52,
      y: player.y + Math.sin(angle) * 52,
      builtAt: state.elapsed,
    });
    state.builtCount += 1;
    burst(player.x + Math.cos(angle) * 52, player.y + Math.sin(angle) * 52, '#ffd60a', 14, 110);
    toast(kind === 'campfire' ? 'Campfire built — its light keeps wolves back.' : 'Shelter built — rest here to mend and slow your hunger.');
    return EVENT_BUILD;
  }

  function eatBerry() {
    const player = state.player;
    if (!inventory.has('berry', 1)) {
      toast('No berries — gather some from the red bushes.');
      return 0;
    }
    inventory.counts.berry -= 1;
    player.hunger = Math.min(VITALS.hungerMax, player.hunger + VITALS.berryHunger);
    player.health = Math.min(VITALS.healthMax, player.health + VITALS.berryHealth);
    burst(player.x, player.y - 14, '#e63946', 6, 60);
    toast('Ate berries. Hunger +22, health +4.');
    return EVENT_EAT;
  }

  /**
   * One fixed step. `input` carries the steering direction, an optional swing target in
   * world coordinates, and one-shot action flags. With `harmless` set (the title screen's
   * backdrop) the world drifts but nothing can hurt the survivor.
   */
  function step(dt, input, harmless) {
    let events = 0;
    const player = state.player;
    const previousPhase = state.time.phase;
    state.elapsed += dt;
    state.time = describeTime(state.elapsed);

    if (state.time.phase === PHASE_NIGHT && previousPhase !== PHASE_NIGHT && !harmless) {
      const count = Math.min(4, 1 + state.time.day);
      spawnWolves(count);
      state.nightSpawned = count;
      toast(`Night ${state.time.day} falls — ${count} ${count === 1 ? 'wolf' : 'wolves'} are hunting!`);
      events |= EVENT_NIGHT;
    }
    if (state.time.phase !== PHASE_NIGHT && previousPhase === PHASE_NIGHT) {
      const fled = state.wolves.length;
      state.wolvesDrivenOff += fled;
      state.wolves = [];
      if (fled > 0) toast(`Dawn breaks — ${fled} ${fled === 1 ? 'wolf' : 'wolves'} fled. Day ${state.time.day} begins.`);
    }
    if (state.time.day > DAYS_TO_WIN && !state.won && !harmless) {
      state.won = true;
      events |= EVENT_WIN;
    }

    // Steering and swing.
    const dir = input.direction ?? { x: 0, y: 0 };
    player.x = Math.min(WORLD.width - 20, Math.max(20, player.x + dir.x * PLAYER.speed * dt));
    player.y = Math.min(WORLD.height - 20, Math.max(20, player.y + dir.y * PLAYER.speed * dt));
    if (dir.x !== 0 || dir.y !== 0) player.facing = Math.atan2(dir.y, dir.x);
    pushOutOfObstacles(player, PLAYER.radius);
    if (player.swingCooldown > 0) player.swingCooldown = Math.max(0, player.swingCooldown - dt);
    if (player.swingTimer > 0) player.swingTimer = Math.max(0, player.swingTimer - dt);
    if (player.invulnerable > 0) player.invulnerable = Math.max(0, player.invulnerable - dt);
    if (player.hurtFlash > 0) player.hurtFlash = Math.max(0, player.hurtFlash - dt);
    if (input.swing && !harmless) events |= swingAt(input.swing);
    if (input.actions & ACTION_EAT) events |= eatBerry();
    if (input.actions & ACTION_BUILD_FIRE) events |= tryBuild('campfire');
    if (input.actions & ACTION_BUILD_SHELTER) events |= tryBuild('shelter');

    // Hunger and health.
    if (!harmless) {
      const drain = state.time.isNight ? VITALS.hungerDrainNight : VITALS.hungerDrainDay;
      player.hunger = Math.max(0, player.hunger - drain * (nearShelter(player) ? 0.5 : 1) * dt);
      if (player.hunger <= 0) {
        player.health = Math.max(0, player.health - VITALS.starveDamage * dt);
      } else if (player.hunger > 50 && player.invulnerable === 0) {
        player.health = Math.min(VITALS.healthMax, player.health + VITALS.fedRegen * dt);
      }
      const fire = nearestCampfire(player);
      if (fire.structure && fire.distance < 150) {
        player.health = Math.min(VITALS.healthMax, player.health + VITALS.campfireHeal * dt);
      }
      if (nearShelter(player)) {
        player.health = Math.min(VITALS.healthMax, player.health + VITALS.shelterHeal * dt);
      }
      if (player.health <= 0 && !state.over) {
        state.over = true;
        events |= EVENT_OVER;
      }
    }

    // Regrowing resources.
    for (const resource of state.resources) {
      if (!resource.active) {
        resource.regrow -= dt;
        if (resource.regrow <= 0) {
          resource.active = true;
          resource.hits = resource.maxHits;
        }
      }
    }

    // Wolves hunt.
    for (const wolf of [...state.wolves]) {
      if (wolf.hurtTimer > 0) wolf.hurtTimer = Math.max(0, wolf.hurtTimer - dt);
      if (wolf.attackCooldown > 0) wolf.attackCooldown = Math.max(0, wolf.attackCooldown - dt);
      if (wolf.howl > 0) wolf.howl = Math.max(0, wolf.howl - dt);
      const fire = nearestCampfire(state.player);
      const d = distance(wolf, player);
      let angle = Math.atan2(player.y - wolf.y, player.x - wolf.x);
      if (fire.structure && distance(wolf, fire.structure) < WOLF.fireKeepOut) {
        // The fire's light turns the wolf aside: circle it instead of closing in.
        angle = Math.atan2(wolf.y - fire.structure.y, wolf.x - fire.structure.x) + Math.PI / 2.4;
      }
      const speed = WOLF.speed * (state.time.isNight ? 1 : 0.8);
      wolf.x = Math.min(WORLD.width - 20, Math.max(20, wolf.x + Math.cos(angle) * speed * dt));
      wolf.y = Math.min(WORLD.height - 20, Math.max(20, wolf.y + Math.sin(angle) * speed * dt));
      if (!harmless && d < WOLF.attackRange + PLAYER.radius && wolf.attackCooldown === 0 && player.invulnerable === 0) {
        wolf.attackCooldown = WOLF.attackCooldown;
        player.health = Math.max(0, player.health - WOLF.damage);
        player.invulnerable = PLAYER.invulnerable;
        player.hurtFlash = 0.4;
        burst(player.x, player.y, '#e63946', 10, 140);
        events |= EVENT_HIT;
        if (player.health <= 0 && !state.over) {
          state.over = true;
          events |= EVENT_OVER;
        }
      }
    }

    // Particles and toasts age.
    for (const particle of state.particles) {
      particle.x += particle.vx * dt;
      particle.y += particle.vy * dt;
      particle.ttl -= dt;
    }
    state.particles = state.particles.filter((p) => p.ttl > 0);
    for (const toastItem of state.toasts) toastItem.ttl -= dt;
    state.toasts = state.toasts.filter((t) => t.ttl > 0);

    state.score = (state.time.day - 1) * 100 + inventory.gathered * 2 + state.wolvesSlain * 25 + state.wolvesDrivenOff * 10 + state.builtCount * 15;
    return events;
  }

  reset();
  return { state, inventory, reset, step, toast };
}
