// Keyboard + mouse/touch input. Held keys live in `keys`; one-shot presses
// (item, pause, restart) are queued so the game loop consumes them once.
export const keys = { left: false, right: false, up: false, down: false, drift: false };
const pressedQueue = [];

const MAP = {
  ArrowLeft: 'left', KeyA: 'left',
  ArrowRight: 'right', KeyD: 'right',
  ArrowUp: 'up', KeyW: 'up',
  ArrowDown: 'down', KeyS: 'down',
  ShiftLeft: 'drift', ShiftRight: 'drift',
};

export function initInput(onFirstGesture) {
  window.addEventListener('keydown', (e) => {
    onFirstGesture();
    if (MAP[e.code]) { keys[MAP[e.code]] = true; e.preventDefault(); }
    if (!e.repeat) {
      if (e.code === 'Space' || e.code === 'KeyE') { pressedQueue.push('item'); e.preventDefault(); }
      if (e.code === 'Enter') pressedQueue.push('confirm');
      if (e.code === 'KeyR') pressedQueue.push('restart');
      if (e.code === 'KeyP' || e.code === 'Escape') pressedQueue.push('pause');
      if (e.code === 'KeyM') pressedQueue.push('mute');
    }
  });
  window.addEventListener('keyup', (e) => {
    if (MAP[e.code]) keys[MAP[e.code]] = false;
  });
  window.addEventListener('blur', () => {
    for (const k of Object.keys(keys)) keys[k] = false;
  });
}

// On-screen buttons (drawn by render.js) feed the same state.
export function setTouch(name, down) {
  if (name in keys) keys[name] = down;
  if (down && name === 'item') pressedQueue.push('item');
  if (down && name === 'confirm') pressedQueue.push('confirm');
}

export function takePresses() {
  return pressedQueue.splice(0, pressedQueue.length);
}
