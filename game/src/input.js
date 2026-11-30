// Keyboard and pointer input. Held keys steer the survivor; one-shot presses (eat, build,
// start, pause) are queued as bit flags and taken once by the loop, so a press between two
// frames is never lost and never counted twice. A mouse click swings the axe toward the
// pointer, which is how the survivor gathers, fights and aims.

export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_EAT = 4;
export const ACTION_BUILD_FIRE = 8;
export const ACTION_BUILD_SHELTER = 16;

const UP = new Set(['ArrowUp', 'KeyW']);
const DOWN = new Set(['ArrowDown', 'KeyS']);
const LEFT = new Set(['ArrowLeft', 'KeyA']);
const RIGHT = new Set(['ArrowRight', 'KeyD']);
const CONFIRM = new Set(['Space', 'Enter']);
const PAUSE = new Set(['KeyP', 'Escape']);
const EAT = new Set(['KeyE']);
const BUILD_FIRE = new Set(['KeyQ']);
const BUILD_SHELTER = new Set(['KeyF']);

export function createInput(canvas) {
  let up = false;
  let down = false;
  let left = false;
  let right = false;
  let actions = 0;
  /** The last pointer position in canvas pixels, for aiming the axe. */
  let pointer = { x: 640, y: 360 };
  /** A click waiting to be taken as a swing, in canvas pixels. */
  let swing = null;

  function press(code) {
    if (UP.has(code)) up = true;
    else if (DOWN.has(code)) down = true;
    else if (LEFT.has(code)) left = true;
    else if (RIGHT.has(code)) right = true;
    else if (CONFIRM.has(code)) actions |= ACTION_CONFIRM;
    else if (PAUSE.has(code)) actions |= ACTION_PAUSE;
    else if (EAT.has(code)) actions |= ACTION_EAT;
    else if (BUILD_FIRE.has(code)) actions |= ACTION_BUILD_FIRE;
    else if (BUILD_SHELTER.has(code)) actions |= ACTION_BUILD_SHELTER;
    else return false;
    return true;
  }

  window.addEventListener('keydown', (event) => {
    if (press(event.code)) event.preventDefault();
  });
  window.addEventListener('keyup', (event) => {
    if (UP.has(event.code)) up = false;
    else if (DOWN.has(event.code)) down = false;
    else if (LEFT.has(event.code)) left = false;
    else if (RIGHT.has(event.code)) right = false;
  });
  // A key released while the tab is hidden never sends keyup: let go of everything on blur.
  window.addEventListener('blur', () => {
    up = false;
    down = false;
    left = false;
    right = false;
  });

  function canvasPoint(event) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((event.clientX - rect.left) / rect.width) * canvas.width,
      y: ((event.clientY - rect.top) / rect.height) * canvas.height,
    };
  }
  canvas.addEventListener('pointermove', (event) => {
    pointer = canvasPoint(event);
  });
  canvas.addEventListener('pointerdown', (event) => {
    pointer = canvasPoint(event);
    swing = { ...pointer };
    actions |= ACTION_CONFIRM;
  });

  return {
    /** Normalised steering direction from the held keys. */
    direction() {
      const x = (right ? 1 : 0) - (left ? 1 : 0);
      const y = (down ? 1 : 0) - (up ? 1 : 0);
      if (x === 0 && y === 0) return { x: 0, y: 0 };
      const length = Math.hypot(x, y);
      return { x: x / length, y: y / length };
    },
    pointer() {
      return pointer;
    },
    /** The one-shot presses since the last call, as ACTION_* flags. */
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
    /** The click since the last call, as a swing target, or null. */
    takeSwing() {
      const taken = swing;
      swing = null;
      return taken;
    },
    /** Test-only steering: hold keys without a real keyboard (used by the shot scenes). */
    steer(x, y) {
      left = x < 0;
      right = x > 0;
      up = y < 0;
      down = y > 0;
    },
    /** Test-only swing: queue a swing at a canvas point. */
    queueSwing(point) {
      swing = { ...point };
    },
  };
}
