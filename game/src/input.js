// Starlight Salvage — keyboard and mouse. One job: turn keys and clicks
// into the game's own input (a thrust vector, a dock request, a start).
export function createInput(canvas) {
  const input = {
    keys: new Set(),
    mouse: { x: 0, y: 0 },
    clicked: null, // {x, y} in canvas pixels, consumed by the game loop
    pressedEnter: false,
    pressedDock: false,
    pressedPause: false,
  };
  const THRUST_KEYS = new Set([
    'KeyW', 'KeyA', 'KeyS', 'KeyD',
    'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight',
  ]);
  window.addEventListener('keydown', (event) => {
    if (THRUST_KEYS.has(event.code) || event.code === 'Space') event.preventDefault();
    if (event.repeat) return;
    input.keys.add(event.code);
    if (event.code === 'Enter' || event.code === 'Space') input.pressedEnter = true;
    if (event.code === 'KeyE') input.pressedDock = true;
    if (event.code === 'KeyP') input.pressedPause = true;
  });
  window.addEventListener('keyup', (event) => {
    input.keys.delete(event.code);
  });
  window.addEventListener('blur', () => input.keys.clear());
  canvas.addEventListener('mousemove', (event) => {
    const rect = canvas.getBoundingClientRect();
    input.mouse.x = (event.clientX - rect.left) * (canvas.width / rect.width);
    input.mouse.y = (event.clientY - rect.top) * (canvas.height / rect.height);
  });
  canvas.addEventListener('mousedown', (event) => {
    const rect = canvas.getBoundingClientRect();
    input.clicked = {
      x: (event.clientX - rect.left) * (canvas.width / rect.width),
      y: (event.clientY - rect.top) * (canvas.height / rect.height),
    };
  });
  return input;
}

/** Thrust vector from the held keys: screen space, length 0..1. */
export function thrustVector(input) {
  let x = 0;
  let y = 0;
  if (input.keys.has('KeyA') || input.keys.has('ArrowLeft')) x -= 1;
  if (input.keys.has('KeyD') || input.keys.has('ArrowRight')) x += 1;
  if (input.keys.has('KeyW') || input.keys.has('ArrowUp')) y -= 1;
  if (input.keys.has('KeyS') || input.keys.has('ArrowDown')) y += 1;
  const mag = Math.hypot(x, y);
  if (mag > 1) {
    x /= mag;
    y /= mag;
  }
  return { x, y };
}

/** Clear the one-shot flags after the game loop has read them. */
export function clearPresses(input) {
  input.pressedEnter = false;
  input.pressedDock = false;
  input.pressedPause = false;
  input.clicked = null;
}
