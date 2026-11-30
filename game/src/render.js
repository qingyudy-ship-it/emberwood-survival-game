// Everything the eye sees: the world, its weather and light, the survivor, the wolves, and
// the HUD in the same art as the world. The camera follows the survivor across a world
// larger than the screen, and the HUD is drawn in screen space so it never scrolls away.

import { VIEW, WORLD, PALETTE, FONT } from './config.js';
import { createRandom } from './random.js';
import { ITEM_COLORS, ITEM_LABELS } from './inventory.js';

export const SCREEN_TITLE = 0;
export const SCREEN_PLAY = 1;
export const SCREEN_PAUSED = 2;
export const SCREEN_OVER = 3;
export const SCREEN_WIN = 4;

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  const speckle = createRandom(99);
  const speckles = [];
  for (let index = 0; index < 340; index += 1) {
    speckles.push({
      x: speckle() * WORLD.width,
      y: speckle() * WORLD.height,
      r: 2 + speckle() * 5,
      dark: speckle() > 0.5,
    });
  }
  const dirtPatches = [];
  for (let index = 0; index < 26; index += 1) {
    dirtPatches.push({
      x: speckle() * WORLD.width,
      y: speckle() * WORLD.height,
      rx: 40 + speckle() * 90,
      ry: 24 + speckle() * 50,
    });
  }

  function camera(state) {
    return {
      x: Math.min(WORLD.width - VIEW.width, Math.max(0, state.player.x - VIEW.width / 2)),
      y: Math.min(WORLD.height - VIEW.height, Math.max(0, state.player.y - VIEW.height / 2)),
    };
  }

  function drawGround(state, cam) {
    ctx.fillStyle = state.time.grass;
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    ctx.fillStyle = state.time.grassDark;
    for (const patch of dirtPatches) {
      const x = patch.x - cam.x;
      const y = patch.y - cam.y;
      if (x < -140 || x > VIEW.width + 140 || y < -100 || y > VIEW.height + 100) continue;
      ctx.globalAlpha = 0.35;
      ctx.beginPath();
      ctx.ellipse(x, y, patch.rx, patch.ry, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    for (const speckleDot of speckles) {
      const x = speckleDot.x - cam.x;
      const y = speckleDot.y - cam.y;
      if (x < 0 || x > VIEW.width || y < 0 || y > VIEW.height) continue;
      ctx.fillStyle = speckleDot.dark ? 'rgba(0,0,0,0.08)' : 'rgba(255,255,255,0.07)';
      ctx.beginPath();
      ctx.arc(x, y, speckleDot.r, 0, Math.PI * 2);
      ctx.fill();
    }
    for (const pond of state.ponds) {
      const x = pond.x - cam.x;
      const y = pond.y - cam.y;
      ctx.fillStyle = state.time.water;
      ctx.beginPath();
      ctx.ellipse(x, y, pond.radius, pond.radius * 0.62, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.35)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(x - 12, y - 4, pond.radius * 0.5, pond.radius * 0.3, 0, 0.2, Math.PI * 0.9);
      ctx.stroke();
    }
    for (const flower of state.flowers) {
      const x = flower.x - cam.x;
      const y = flower.y - cam.y;
      if (x < 0 || x > VIEW.width || y < 0 || y > VIEW.height) continue;
      ctx.fillStyle = flower.color;
      ctx.beginPath();
      ctx.arc(x, y, 3, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function drawTree(resource, cam, elapsed) {
    const x = resource.x - cam.x;
    const y = resource.y - cam.y;
    const sway = Math.sin(elapsed * 1.2 + resource.sway) * 0.03;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(sway);
    ctx.fillStyle = 'rgba(0,0,0,0.18)';
    ctx.beginPath();
    ctx.ellipse(0, 10, 22, 8, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = PALETTE.treeTrunk;
    ctx.fillRect(-4, -6, 8, 18);
    ctx.fillStyle = PALETTE.treeLeaf;
    ctx.beginPath();
    ctx.moveTo(0, -52);
    ctx.lineTo(-20, -14);
    ctx.lineTo(20, -14);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = PALETTE.treeLeafLight;
    ctx.beginPath();
    ctx.moveTo(0, -58);
    ctx.lineTo(-14, -28);
    ctx.lineTo(14, -28);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
    if (resource.hits < resource.maxHits) {
      ctx.strokeStyle = 'rgba(255,255,255,0.85)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(x - 6, y - 34);
      ctx.lineTo(x + 2, y - 26);
      ctx.lineTo(x - 3, y - 18);
      ctx.stroke();
    }
  }

  function drawRock(resource, cam) {
    const x = resource.x - cam.x;
    const y = resource.y - cam.y;
    ctx.fillStyle = 'rgba(0,0,0,0.18)';
    ctx.beginPath();
    ctx.ellipse(x, y + 8, 20, 7, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = PALETTE.rock;
    ctx.beginPath();
    ctx.moveTo(x - 18, y + 8);
    ctx.lineTo(x - 12, y - 14);
    ctx.lineTo(x + 6, y - 18);
    ctx.lineTo(x + 18, y + 2);
    ctx.lineTo(x + 12, y + 10);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = PALETTE.rockDark;
    ctx.beginPath();
    ctx.moveTo(x - 12, y - 14);
    ctx.lineTo(x + 6, y - 18);
    ctx.lineTo(x + 2, y - 2);
    ctx.lineTo(x - 10, y + 2);
    ctx.closePath();
    ctx.fill();
  }

  function drawBush(resource, cam) {
    const x = resource.x - cam.x;
    const y = resource.y - cam.y;
    ctx.fillStyle = PALETTE.bushLeaf;
    ctx.beginPath();
    ctx.arc(x - 10, y, 12, 0, Math.PI * 2);
    ctx.arc(x + 10, y, 12, 0, Math.PI * 2);
    ctx.arc(x, y - 8, 13, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = PALETTE.berry;
    for (const [dx, dy] of [[-10, -4], [8, -10], [12, 2], [-2, -12], [0, 4]]) {
      ctx.beginPath();
      ctx.arc(x + dx, y + dy, 3, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function drawGrassTuft(resource, cam) {
    const x = resource.x - cam.x;
    const y = resource.y - cam.y;
    ctx.strokeStyle = '#7fb069';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(x - 8, y + 6);
    ctx.lineTo(x - 10, y - 8);
    ctx.moveTo(x, y + 6);
    ctx.lineTo(x, y - 12);
    ctx.moveTo(x + 8, y + 6);
    ctx.lineTo(x + 10, y - 8);
    ctx.stroke();
  }

  function drawCampfire(structure, cam, elapsed) {
    const x = structure.x - cam.x;
    const y = structure.y - cam.y;
    const flicker = Math.sin(elapsed * 9) * 2 + Math.sin(elapsed * 23) * 1.2;
    ctx.fillStyle = PALETTE.rockDark;
    for (let index = 0; index < 6; index += 1) {
      const angle = (index / 6) * Math.PI * 2;
      ctx.beginPath();
      ctx.arc(x + Math.cos(angle) * 16, y + Math.sin(angle) * 8, 5, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.strokeStyle = PALETTE.treeTrunk;
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(x - 12, y + 4);
    ctx.lineTo(x + 12, y - 4);
    ctx.moveTo(x + 12, y + 4);
    ctx.lineTo(x - 12, y - 4);
    ctx.stroke();
    ctx.fillStyle = PALETTE.fire;
    ctx.beginPath();
    ctx.moveTo(x, y - 26 - flicker);
    ctx.quadraticCurveTo(x + 10, y - 8, x + 6, y + 2);
    ctx.quadraticCurveTo(x, y + 8, x - 6, y + 2);
    ctx.quadraticCurveTo(x - 10, y - 8, x, y - 26 - flicker);
    ctx.fill();
    ctx.fillStyle = PALETTE.fireCore;
    ctx.beginPath();
    ctx.moveTo(x, y - 14 - flicker * 0.6);
    ctx.quadraticCurveTo(x + 5, y - 4, x + 3, y + 2);
    ctx.quadraticCurveTo(x, y + 5, x - 3, y + 2);
    ctx.quadraticCurveTo(x - 5, y - 4, x, y - 14 - flicker * 0.6);
    ctx.fill();
  }

  function drawShelter(structure, cam) {
    const x = structure.x - cam.x;
    const y = structure.y - cam.y;
    ctx.fillStyle = 'rgba(0,0,0,0.18)';
    ctx.beginPath();
    ctx.ellipse(x, y + 12, 34, 10, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#a67c52';
    ctx.beginPath();
    ctx.moveTo(x - 30, y + 12);
    ctx.lineTo(x, y - 26);
    ctx.lineTo(x + 30, y + 12);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#7fb069';
    ctx.beginPath();
    ctx.moveTo(x - 26, y + 8);
    ctx.lineTo(x, y - 22);
    ctx.lineTo(x + 26, y + 8);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#5d3a1a';
    ctx.fillRect(x - 3, y - 26, 6, 38);
  }

  function drawWolf(wolf, cam, elapsed) {
    const x = wolf.x - cam.x;
    const y = wolf.y - cam.y;
    const bob = Math.sin(elapsed * 8 + wolf.x) * 1.5;
    ctx.fillStyle = 'rgba(0,0,0,0.2)';
    ctx.beginPath();
    ctx.ellipse(x, y + 10, 18, 6, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = wolf.hurtTimer > 0 ? '#f8f9fa' : PALETTE.wolf;
    ctx.beginPath();
    ctx.ellipse(x, y + bob, 20, 11, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(x + 16, y - 6 + bob, 8, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = PALETTE.wolfDark;
    ctx.beginPath();
    ctx.moveTo(x + 12, y - 12 + bob);
    ctx.lineTo(x + 15, y - 20 + bob);
    ctx.lineTo(x + 19, y - 12 + bob);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = PALETTE.wolfDark;
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(x - 18, y + bob);
    ctx.lineTo(x - 28, y - 4 + bob);
    ctx.stroke();
    ctx.fillStyle = PALETTE.wolfEye;
    ctx.beginPath();
    ctx.arc(x + 18, y - 8 + bob, 2.2, 0, Math.PI * 2);
    ctx.arc(x + 14, y - 4 + bob, 2.2, 0, Math.PI * 2);
    ctx.fill();
  }

  function drawPlayer(state, cam, elapsed) {
    const player = state.player;
    const x = player.x - cam.x;
    const y = player.y - cam.y;
    const walking = Math.sin(elapsed * 12) * 2;
    ctx.fillStyle = 'rgba(0,0,0,0.22)';
    ctx.beginPath();
    ctx.ellipse(x, y + 14, 16, 6, 0, 0, Math.PI * 2);
    ctx.fill();
    if (player.invulnerable > 0 && Math.floor(elapsed * 10) % 2 === 0) ctx.globalAlpha = 0.45;
    // Backpack.
    ctx.fillStyle = '#8b5a2b';
    ctx.beginPath();
    ctx.arc(x - 10, y - 2, 7, 0, Math.PI * 2);
    ctx.fill();
    // Body: green tunic.
    ctx.fillStyle = PALETTE.playerTunic;
    ctx.beginPath();
    ctx.arc(x, y, 14, 0, Math.PI * 2);
    ctx.fill();
    // Head.
    ctx.fillStyle = PALETTE.playerSkin;
    ctx.beginPath();
    ctx.arc(x, y - 12, 9, 0, Math.PI * 2);
    ctx.fill();
    // Wide-brimmed hat.
    ctx.fillStyle = PALETTE.playerHat;
    ctx.beginPath();
    ctx.ellipse(x, y - 16, 13, 4.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(x, y - 17, 6, Math.PI, 0);
    ctx.fill();
    // Axe held toward the facing direction.
    const ax = Math.cos(player.facing);
    const ay = Math.sin(player.facing);
    ctx.strokeStyle = '#6b4a2f';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(x + ax * 10, y + ay * 10);
    ctx.lineTo(x + ax * 24, y + ay * 24);
    ctx.stroke();
    ctx.fillStyle = '#adb5bd';
    ctx.beginPath();
    ctx.arc(x + ax * 26, y + ay * 26, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
    if (player.swingTimer > 0) {
      const progress = 1 - player.swingTimer / 0.28;
      const startAngle = player.swingAngle - 1.1 + progress * 1.6;
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.85)';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.arc(x, y, 34, startAngle, startAngle + 0.9);
      ctx.stroke();
    }
    if (player.hurtFlash > 0) {
      ctx.strokeStyle = `rgba(230, 57, 70, ${player.hurtFlash})`;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(x, y, 22, 0, Math.PI * 2);
      ctx.stroke();
    }
    void walking;
  }

  function drawNight(state, cam) {
    const darkness = state.time.darkness;
    if (darkness <= 0.01 && !state.time.raining) return;
    if (darkness > 0.01) {
      ctx.fillStyle = `rgba(8, 16, 48, ${darkness})`;
      ctx.fillRect(0, 0, VIEW.width, VIEW.height);
      // Warm light pools: the campfires and a small one around the survivor.
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      for (const structure of state.structures) {
        if (structure.kind !== 'campfire') continue;
        const x = structure.x - cam.x;
        const y = structure.y - cam.y;
        const gradient = ctx.createRadialGradient(x, y, 10, x, y, 190);
        gradient.addColorStop(0, 'rgba(255, 180, 60, 0.34)');
        gradient.addColorStop(1, 'rgba(255, 180, 60, 0)');
        ctx.fillStyle = gradient;
        ctx.beginPath();
        ctx.arc(x, y, 190, 0, Math.PI * 2);
        ctx.fill();
      }
      const player = state.player;
      const gradient = ctx.createRadialGradient(player.x - cam.x, player.y - cam.y, 8, player.x - cam.x, player.y - cam.y, 110);
      gradient.addColorStop(0, 'rgba(255, 220, 150, 0.16)');
      gradient.addColorStop(1, 'rgba(255, 220, 150, 0)');
      ctx.fillStyle = gradient;
      ctx.beginPath();
      ctx.arc(player.x - cam.x, player.y - cam.y, 110, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
    // Stars at night, and the moon.
    if (state.time.isNight) {
      ctx.fillStyle = 'rgba(255,255,255,0.8)';
      for (let index = 0; index < 40; index += 1) {
        const sx = ((index * 173 + 41) % 1280);
        const sy = ((index * 97 + 13) % 200);
        ctx.fillRect(sx, sy, 2, 2);
      }
      ctx.fillStyle = '#f5f0e1';
      ctx.beginPath();
      ctx.arc(860, 70, 26, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(8,16,48,0.25)';
      ctx.beginPath();
      ctx.arc(852, 64, 6, 0, Math.PI * 2);
      ctx.arc(868, 76, 4, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function drawRain(state) {
    if (!state.time.raining) return;
    ctx.strokeStyle = 'rgba(200, 220, 255, 0.5)';
    ctx.lineWidth = 1.5;
    const t = state.elapsed * 900;
    for (let index = 0; index < 70; index += 1) {
      const x = ((index * 211 + t) % 1400) - 60;
      const y = ((index * 137 + t * 1.6) % 820) - 50;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x - 6, y + 16);
      ctx.stroke();
    }
  }

  function bar(x, y, w, h, fraction, color, label, value) {
    ctx.fillStyle = 'rgba(0,0,0,0.45)';
    roundRect(ctx, x, y, w, h, 6);
    ctx.fill();
    ctx.fillStyle = color;
    roundRect(ctx, x + 2, y + 2, Math.max(0, (w - 4) * fraction), h - 4, 4);
    ctx.fill();
    ctx.fillStyle = PALETTE.text;
    ctx.font = `bold 13px ${FONT}`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, x + 8, y + h / 2 + 0.5);
    ctx.textAlign = 'right';
    ctx.fillText(String(value), x + w - 8, y + h / 2 + 0.5);
    ctx.textAlign = 'left';
  }

  function drawHud(state, inventory) {
    const time = state.time;
    // Top-left: day and time-of-day.
    ctx.fillStyle = PALETTE.panel;
    roundRect(ctx, 16, 14, 300, 62, 10);
    ctx.fill();
    ctx.strokeStyle = PALETTE.panelEdge;
    ctx.lineWidth = 1.5;
    roundRect(ctx, 16, 14, 300, 62, 10);
    ctx.stroke();
    ctx.fillStyle = PALETTE.text;
    ctx.font = `bold 20px ${FONT}`;
    ctx.textBaseline = 'middle';
    ctx.fillText(`DAY ${time.day}  ·  ${time.phaseName.toUpperCase()}${time.raining ? '  ·  RAIN' : ''}`, 30, 34);
    ctx.fillStyle = 'rgba(255,255,255,0.25)';
    roundRect(ctx, 30, 52, 272, 8, 4);
    ctx.fill();
    ctx.fillStyle = time.isNight ? '#9db8ff' : '#ffd60a';
    const dotX = 30 + time.fraction * 272;
    ctx.beginPath();
    ctx.arc(dotX, 56, 7, 0, Math.PI * 2);
    ctx.fill();
    // Top-right: health and hunger.
    bar(964, 14, 300, 26, state.player.health / 100, PALETTE.health, 'HEALTH', Math.ceil(state.player.health));
    bar(964, 48, 300, 26, state.player.hunger / 100, PALETTE.hunger, 'HUNGER', Math.ceil(state.player.hunger));
    // Top-centre: score.
    ctx.fillStyle = PALETTE.panel;
    roundRect(ctx, 560, 14, 160, 34, 10);
    ctx.fill();
    ctx.fillStyle = PALETTE.text;
    ctx.font = `bold 18px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillText(`SCORE ${state.score}`, 640, 32);
    ctx.textAlign = 'left';
    // Bottom-left: inventory.
    ctx.fillStyle = PALETTE.panel;
    roundRect(ctx, 16, 618, 560, 86, 10);
    ctx.fill();
    ctx.strokeStyle = PALETTE.panelEdge;
    ctx.lineWidth = 1.5;
    roundRect(ctx, 16, 618, 560, 86, 10);
    ctx.stroke();
    ctx.fillStyle = PALETTE.text;
    ctx.font = `bold 13px ${FONT}`;
    ctx.fillText('INVENTORY', 30, 636);
    const items = ['wood', 'stone', 'berry', 'fiber'];
    items.forEach((item, index) => {
      const x = 30 + index * 100;
      const y = 652;
      ctx.fillStyle = ITEM_COLORS[item];
      if (item === 'wood') ctx.fillRect(x, y, 16, 10);
      else if (item === 'stone') {
        ctx.beginPath();
        ctx.arc(x + 8, y + 5, 8, 0, Math.PI * 2);
        ctx.fill();
      } else if (item === 'berry') {
        ctx.beginPath();
        ctx.arc(x + 4, y + 5, 4.5, 0, Math.PI * 2);
        ctx.arc(x + 12, y + 5, 4.5, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.strokeStyle = ITEM_COLORS[item];
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.moveTo(x + 2, y + 10);
        ctx.lineTo(x + 2, y);
        ctx.moveTo(x + 8, y + 10);
        ctx.lineTo(x + 8, y - 2);
        ctx.moveTo(x + 14, y + 10);
        ctx.lineTo(x + 14, y);
        ctx.stroke();
      }
      ctx.fillStyle = PALETTE.text;
      ctx.font = `15px ${FONT}`;
      ctx.fillText(`${ITEM_LABELS[item]} ${inventory.counts[item]}`, x + 22, y + 8);
    });
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `13px ${FONT}`;
    ctx.fillText('E eat a berry  ·  Q campfire (5 wood, 3 stone)  ·  F shelter (10 wood, 4 fibre)', 30, 692);
    // Bottom-right: controls.
    ctx.fillStyle = PALETTE.panel;
    roundRect(ctx, 844, 648, 420, 56, 10);
    ctx.fill();
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `13px ${FONT}`;
    ctx.fillText('WASD / arrows — move     Click — chop, gather, fight', 860, 668);
    ctx.fillText('Gather by day, build a fire, survive the night.', 860, 690);
    // Wolf warning.
    if (state.wolves.length > 0) {
      ctx.fillStyle = '#e63946';
      ctx.font = `bold 20px ${FONT}`;
      ctx.textAlign = 'center';
      ctx.fillText(`!  ${state.wolves.length} ${state.wolves.length === 1 ? 'WOLF' : 'WOLVES'} HUNTING  !`, 640, 108);
      ctx.textAlign = 'left';
    }
    // Toasts.
    ctx.font = `15px ${FONT}`;
    ctx.textAlign = 'center';
    state.toasts.forEach((toastItem, index) => {
      ctx.globalAlpha = Math.min(1, toastItem.ttl);
      ctx.fillStyle = 'rgba(20, 28, 20, 0.8)';
      const width = ctx.measureText(toastItem.text).width + 28;
      roundRect(ctx, 640 - width / 2, 128 + index * 32, width, 26, 8);
      ctx.fill();
      ctx.fillStyle = PALETTE.text;
      ctx.fillText(toastItem.text, 640, 142 + index * 32);
    });
    ctx.globalAlpha = 1;
    ctx.textAlign = 'left';
  }

  function overlay(title, lines, accent) {
    ctx.fillStyle = 'rgba(10, 16, 12, 0.62)';
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    ctx.fillStyle = accent;
    ctx.font = `bold 52px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillText(title, 640, 250);
    ctx.fillStyle = PALETTE.text;
    ctx.font = `19px ${FONT}`;
    lines.forEach((line, index) => {
      ctx.fillText(line, 640, 310 + index * 34);
    });
    ctx.textAlign = 'left';
  }

  function draw(state, inventory, screen, best) {
    const cam = camera(state);
    const elapsed = state.elapsed;
    drawGround(state, cam);
    for (const resource of state.resources) {
      if (!resource.active) continue;
      const x = resource.x - cam.x;
      const y = resource.y - cam.y;
      if (x < -80 || x > VIEW.width + 80 || y < -80 || y > VIEW.height + 80) continue;
      if (resource.kind === 'tree') drawTree(resource, cam, elapsed);
      else if (resource.kind === 'rock') drawRock(resource, cam);
      else if (resource.kind === 'bush') drawBush(resource, cam);
      else drawGrassTuft(resource, cam);
    }
    for (const structure of state.structures) {
      const x = structure.x - cam.x;
      const y = structure.y - cam.y;
      if (x < -120 || x > VIEW.width + 120 || y < -120 || y > VIEW.height + 120) continue;
      if (structure.kind === 'campfire') drawCampfire(structure, cam, elapsed);
      else drawShelter(structure, cam);
    }
    for (const wolf of state.wolves) drawWolf(wolf, cam, elapsed);
    for (const particle of state.particles) {
      ctx.globalAlpha = Math.max(0, particle.ttl * 2);
      ctx.fillStyle = particle.color;
      ctx.beginPath();
      ctx.arc(particle.x - cam.x, particle.y - cam.y, particle.size, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    drawPlayer(state, cam, elapsed);
    drawNight(state, cam);
    drawRain(state);
    drawHud(state, inventory);
    if (screen === SCREEN_TITLE) {
      overlay('EMBERWOOD', [
        'Survive three days in the Wildwood.',
        'Gather wood, stone, berries and fibre by day.',
        'Build a campfire before dark — wolves hunt at night.',
        '',
        'Click or press Space to start',
      ], '#ffd60a');
    } else if (screen === SCREEN_PAUSED) {
      overlay('PAUSED', ['Press P or Space to keep surviving.'], '#f5f0e1');
    } else if (screen === SCREEN_OVER) {
      overlay('THE WILDWOOD CLAIMS YOU', [
        `You survived ${state.time.day - 1} ${state.time.day - 1 === 1 ? 'day' : 'days'} — score ${state.score}. Best ${Math.max(best, state.score)}.`,
        'Click or press Space to try again',
      ], '#e63946');
    } else if (screen === SCREEN_WIN) {
      overlay('YOU SURVIVED!', [
        `Three dawns in the Wildwood — score ${state.score}. Best ${Math.max(best, state.score)}.`,
        'Click or press Space to play again',
      ], '#ffd60a');
    }
  }

  return { draw };
}
