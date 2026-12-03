// Keyboard and mouse input: WASD/arrows drive, SPACE drifts, SHIFT nitro,
// number keys pick a circuit, ENTER advances menu and results.
export function makeInput(onAction) {
  const keys = new Set();
  const input = { up: false, down: false, steer: 0, handbrake: false, nitro: false };
  const refresh = () => {
    input.up = keys.has('KeyW') || keys.has('ArrowUp');
    input.down = keys.has('KeyS') || keys.has('ArrowDown');
    input.steer = (keys.has('KeyA') || keys.has('ArrowLeft') ? -1 : 0)
      + (keys.has('KeyD') || keys.has('ArrowRight') ? 1 : 0);
    input.handbrake = keys.has('Space');
    input.nitro = keys.has('ShiftLeft') || keys.has('ShiftRight') || keys.has('KeyN');
  };
  addEventListener('keydown', (event) => {
    if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(event.code)) event.preventDefault();
    if (!event.repeat) onAction(event.code);
    keys.add(event.code); refresh();
  });
  addEventListener('keyup', (event) => { keys.delete(event.code); refresh(); });
  addEventListener('blur', () => { keys.clear(); refresh(); });
  return input;
}

export function bindCanvasClick(canvas, onClick) {
  canvas.addEventListener('pointerdown', (event) => {
    const rect = canvas.getBoundingClientRect();
    onClick((event.clientX - rect.left) * canvas.width / rect.width,
      (event.clientY - rect.top) * canvas.height / rect.height);
  });
}
