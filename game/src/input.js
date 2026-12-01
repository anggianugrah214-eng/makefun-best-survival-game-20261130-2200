// Emberfall Vale — input. One clear job: turn keyboard and mouse events into
// a small state object (which keys are held, where the mouse is, what was
// just clicked) that main.js reads once per frame. No gameplay decisions here.

export function createInput(canvas, callbacks) {
  const input = {
    keys: new Set(),
    mouse: { x: 0, y: 0, wx: 0, wy: 0 }, // screen px, and world px after camera
    clicked: null, // {x, y} in screen px, consumed by main.js each frame
    pressedKeys: [], // keys pressed since last frame, consumed by main.js
  };

  const rectOf = () => canvas.getBoundingClientRect();

  window.addEventListener('keydown', (e) => {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) {
      e.preventDefault();
    }
    if (!e.repeat) {
      input.keys.add(e.code);
      input.pressedKeys.push(e.code);
    }
    if (callbacks.onKey) callbacks.onKey(e.code);
  });
  window.addEventListener('keyup', (e) => {
    input.keys.delete(e.code);
  });
  window.addEventListener('blur', () => input.keys.clear());

  canvas.addEventListener('mousemove', (e) => {
    const r = rectOf();
    input.mouse.x = ((e.clientX - r.left) / r.width) * canvas.width;
    input.mouse.y = ((e.clientY - r.top) / r.height) * canvas.height;
  });
  canvas.addEventListener('mousedown', (e) => {
    const r = rectOf();
    input.mouse.x = ((e.clientX - r.left) / r.width) * canvas.width;
    input.mouse.y = ((e.clientY - r.top) / r.height) * canvas.height;
    input.clicked = { x: input.mouse.x, y: input.mouse.y };
    if (callbacks.onMouseDown) callbacks.onMouseDown();
  });
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());

  return input;
}
