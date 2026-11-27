// Keyboard, mouse and touch input. Held keys give a held state (duck, sprint);
// one-shot presses (jump, start, pause, mute) are queued as bit flags and taken
// once by the loop, so a press between two frames is never lost or counted twice.
export const ACTION_JUMP = 1;
export const ACTION_CONFIRM = 2;
export const ACTION_PAUSE = 4;
export const ACTION_MUTE = 8;

const JUMP = new Set(['Space', 'ArrowUp', 'KeyW']);
const DUCK = new Set(['ArrowDown', 'KeyS']);
const SPRINT = new Set(['ArrowRight', 'KeyD']);
const CONFIRM = new Set(['Enter']);
const PAUSE = new Set(['KeyP', 'Escape']);
const MUTE = new Set(['KeyM']);

export function createInput(target) {
  let duck = false;
  let sprint = false;
  let actions = 0;

  function queue(flag, event) {
    if (!event.repeat) actions |= flag;
  }

  window.addEventListener('keydown', (event) => {
    if (JUMP.has(event.code)) {
      queue(ACTION_JUMP, event);
      // Space also confirms on the title and end screens.
      if (event.code === 'Space') queue(ACTION_CONFIRM, event);
    } else if (DUCK.has(event.code)) duck = true;
    else if (SPRINT.has(event.code)) sprint = true;
    else if (CONFIRM.has(event.code)) queue(ACTION_CONFIRM, event);
    else if (PAUSE.has(event.code)) queue(ACTION_PAUSE, event);
    else if (MUTE.has(event.code)) queue(ACTION_MUTE, event);
    else return;
    event.preventDefault();
  });
  window.addEventListener('keyup', (event) => {
    if (DUCK.has(event.code)) duck = false;
    else if (SPRINT.has(event.code)) sprint = false;
  });
  // A key released while the tab is hidden never sends keyup: let go on blur.
  window.addEventListener('blur', () => {
    duck = false;
    sprint = false;
  });
  // Tap or click: jump while playing, confirm on the other screens.
  target.addEventListener('pointerdown', () => {
    actions |= ACTION_JUMP | ACTION_CONFIRM;
  });

  return {
    ducking() {
      return duck;
    },
    sprinting() {
      return sprint;
    },
    /** The one-shot presses since the last call, as ACTION_* flags. */
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
  };
}
