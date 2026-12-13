// Keyboard and mouse input: one job — turn presses and clicks into the
// actions the loop consumes, and nothing else. Clicks are reported as
// board cells so the game can walk toward a clicked neighbour.

export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_RESTART = 4;
export const ACTION_MUTE = 8;
export const ACTION_HELP = 16;

const KEY_DIRS = {
  ArrowUp: 0, KeyW: 0,
  ArrowRight: 1, KeyD: 1,
  ArrowDown: 2, KeyS: 2,
  ArrowLeft: 3, KeyA: 3,
};

export function createInput(canvas, onCellClick, onButtonClick) {
  let actions = 0;
  const held = new Set();
  const queue = [];
  let clickCell = null;
  let clickPoint = null;

  function keydown(event) {
    if (event.repeat) return;
    if (KEY_DIRS[event.code] !== undefined) {
      held.add(KEY_DIRS[event.code]);
      queue.push(KEY_DIRS[event.code]);
      event.preventDefault();
      return;
    }
    if (event.code === 'Space' || event.code === 'Enter') { actions |= ACTION_CONFIRM; event.preventDefault(); }
    else if (event.code === 'Escape' || event.code === 'KeyP') actions |= ACTION_PAUSE;
    else if (event.code === 'KeyR') actions |= ACTION_RESTART;
    else if (event.code === 'KeyM') actions |= ACTION_MUTE;
    else if (event.code === 'KeyH') actions |= ACTION_HELP;
    else if (event.code === 'KeyL') queue.push('tool:lantern');
    else if (event.code === 'KeyC') queue.push('tool:compass');
    else if (event.code === 'KeyT') queue.push('tool:thread');
    else if (event.code === 'KeyB') queue.push('tool:bell');
    else if (event.code === 'KeyG') queue.push('tool:boots');
  }

  function keyup(event) {
    if (KEY_DIRS[event.code] !== undefined) held.delete(KEY_DIRS[event.code]);
  }

  function pointer(event) {
    const rect = canvas.getBoundingClientRect();
    const px = (event.clientX - rect.left) * (canvas.width / rect.width);
    const py = (event.clientY - rect.top) * (canvas.height / rect.height);
    clickPoint = { x: px, y: py };
    if (onCellClick) {
      const cell = onCellClick(px, py);
      if (cell) clickCell = cell;
    }
    if (onButtonClick) onButtonClick(px, py);
  }

  window.addEventListener('keydown', keydown);
  window.addEventListener('keyup', keyup);
  canvas.addEventListener('pointerdown', pointer);

  return {
    takeActions() {
      const a = actions;
      actions = 0;
      return a;
    },
    takeQueue() {
      const q = queue.slice();
      queue.length = 0;
      return q;
    },
    takeClickCell() {
      const c = clickCell;
      clickCell = null;
      return c;
    },
    takeClickPoint() {
      const p = clickPoint;
      clickPoint = null;
      return p;
    },
    heldDirections() {
      return [...held];
    },
  };
}
