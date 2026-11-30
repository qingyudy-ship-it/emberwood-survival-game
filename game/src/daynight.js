// The day-night rhythm: where the sun is, how dark the world is, and when it rains.
// A day is split into four phases; the light level and the colours the renderer uses all
// come from here, so the world visibly changes from morning gold to a cold blue night.

import { DAY_LENGTH, PALETTE } from './config.js';

export const PHASE_DAY = 0;
export const PHASE_DUSK = 1;
export const PHASE_NIGHT = 2;
export const PHASE_DAWN = 3;

const PHASE_NAMES = ['Day', 'Dusk', 'Night', 'Dawn'];

/** The fraction of the day each phase occupies, in order day, dusk, night, dawn. */
const PHASE_SPAN = [0.58, 0.1, 0.27, 0.05];

/** Rain falls on the second afternoon: a fixed window, so screenshots stay repeatable. */
const RAIN = { day: 2, from: 0.18, to: 0.42 };

function phaseAt(fraction) {
  let acc = 0;
  for (let index = 0; index < PHASE_SPAN.length; index += 1) {
    acc += PHASE_SPAN[index];
    if (fraction < acc) return index;
  }
  return PHASE_DAY;
}

/** 0 is pitch dark, 1 is full daylight. Smooth across the phase edges. */
function lightAt(fraction) {
  const phase = phaseAt(fraction);
  if (phase === PHASE_DAY) return 1;
  if (phase === PHASE_NIGHT) return 0;
  if (phase === PHASE_DUSK) {
    const start = PHASE_SPAN[0];
    const t = (fraction - start) / PHASE_SPAN[1];
    return 1 - t * 0.85;
  }
  const start = PHASE_SPAN[0] + PHASE_SPAN[1] + PHASE_SPAN[2];
  const t = (fraction - start) / PHASE_SPAN[3];
  return 0.15 + t * 0.85;
}

function lerpColor(a, b, t) {
  const pa = parseInt(a.slice(1), 16);
  const pb = parseInt(b.slice(1), 16);
  const r = Math.round(((pa >> 16) & 255) + (((pb >> 16) & 255) - ((pa >> 16) & 255)) * t);
  const g = Math.round(((pa >> 8) & 255) + (((pb >> 8) & 255) - ((pa >> 8) & 255)) * t);
  const bl = Math.round((pa & 255) + ((pb & 255) - (pa & 255)) * t);
  return `rgb(${r}, ${g}, ${bl})`;
}

/**
 * Describe the moment `elapsed` seconds into the run: which day, which phase, how much
 * light, whether it rains, and the ground and water colours for that light.
 */
export function describeTime(elapsed) {
  const day = 1 + Math.floor(elapsed / DAY_LENGTH);
  const fraction = (elapsed % DAY_LENGTH) / DAY_LENGTH;
  const phase = phaseAt(fraction);
  const light = lightAt(fraction);
  const raining = day === RAIN.day && fraction >= RAIN.from && fraction < RAIN.to;
  const night = 1 - light;
  return {
    day,
    fraction,
    phase,
    phaseName: PHASE_NAMES[phase],
    light,
    raining,
    isNight: phase === PHASE_NIGHT,
    grass: lerpColor(PALETTE.dayGrass, PALETTE.nightGrass, night),
    grassDark: lerpColor(PALETTE.dayGrassDark, PALETTE.nightGrassDark, night),
    water: lerpColor(PALETTE.dayWater, PALETTE.nightWater, night),
    /** Darkness overlay strength, 0 by day, strongest at night. */
    darkness: night * 0.55,
  };
}
