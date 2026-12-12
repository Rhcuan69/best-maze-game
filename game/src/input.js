// input.js — keyboard and mouse, translated into intentions the world
// understands. Held keys become a direction each frame; presses become
// one-shot actions (flare, chalk, pause); a click on a corridor becomes a
// tile the bearer walks to. The renderer owns the geometry, so main.js
// hands this module a function that turns pixels back into tiles.

const KEY_DIRS = {
  ArrowUp: { dx: 0, dy: -1 }, KeyW: { dx: 0, dy: -1 },
  ArrowDown: { dx: 0, dy: 1 }, KeyS: { dx: 0, dy: 1 },
  ArrowLeft: { dx: -1, dy: 0 }, KeyA: { dx: -1, dy: 0 },
  ArrowRight: { dx: 1, dy: 0 }, KeyD: { dx: 1, dy: 0 },
};

const KEY_ACTIONS = {
  KeyF: 'flare',
  Space: 'chalk',
  KeyP: 'pause',
  Escape: 'pause',
  KeyH: 'help',
  KeyM: 'mute',
  KeyR: 'restart',
  Enter: 'confirm',
  NumpadEnter: 'confirm',
};

/**
 * Attach listeners to `canvas`/`window`. `handlers` receives:
 *   onAction(name)      — one-shot key actions and confirmations
 *   onTile(tile, ev)    — a click resolved to a maze tile (or null)
 *   onAnyGesture()      — first key/click, to wake the audio
 * Returns the live input state plus a detach function.
 */
export function attachInput(canvas, pixelToTile, handlers) {
  const held = new Set();
  const state = { dx: 0, dy: 0, sprint: false, hoverTile: null };

  function refreshDirection() {
    // Last-pressed wins per axis, so corridor turns feel immediate.
    let dx = 0;
    let dy = 0;
    for (const code of held) {
      const dir = KEY_DIRS[code];
      if (dir) {
        if (dir.dx !== 0) dx = dir.dx;
        if (dir.dy !== 0) dy = dir.dy;
      }
    }
    // One axis at a time in a labyrinth: prefer the axis pressed most
    // recently, which is the tail of the held set.
    const codes = [...held].filter((c) => KEY_DIRS[c]);
    const last = codes[codes.length - 1];
    if (last) {
      const dir = KEY_DIRS[last];
      if (dir.dx !== 0) dy = 0;
      else dx = 0;
    }
    state.dx = dx;
    state.dy = dy;
    state.sprint = held.has('ShiftLeft') || held.has('ShiftRight');
  }

  function onKeyDown(ev) {
    handlers.onAnyGesture();
    if (KEY_DIRS[ev.code] || ev.code === 'Space') ev.preventDefault();
    if (ev.repeat) return;
    held.add(ev.code);
    refreshDirection();
    const action = KEY_ACTIONS[ev.code];
    if (action) handlers.onAction(action);
  }

  function onKeyUp(ev) {
    held.delete(ev.code);
    refreshDirection();
  }

  function canvasPoint(ev) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((ev.clientX - rect.left) / rect.width) * canvas.width,
      y: ((ev.clientY - rect.top) / rect.height) * canvas.height,
    };
  }

  function onPointerDown(ev) {
    handlers.onAnyGesture();
    const point = canvasPoint(ev);
    if (ev.button === 2) {
      handlers.onAction('chalk');
      return;
    }
    const tile = pixelToTile(point.x, point.y);
    handlers.onTile(tile, point);
  }

  function onPointerMove(ev) {
    const point = canvasPoint(ev);
    state.hoverTile = pixelToTile(point.x, point.y);
  }

  function onContextMenu(ev) {
    ev.preventDefault();
  }

  function onBlur() {
    held.clear();
    refreshDirection();
  }

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  window.addEventListener('blur', onBlur);
  canvas.addEventListener('pointerdown', onPointerDown);
  canvas.addEventListener('pointermove', onPointerMove);
  canvas.addEventListener('contextmenu', onContextMenu);

  return {
    state,
    detach() {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
      canvas.removeEventListener('pointerdown', onPointerDown);
      canvas.removeEventListener('pointermove', onPointerMove);
      canvas.removeEventListener('contextmenu', onContextMenu);
    },
  };
}
