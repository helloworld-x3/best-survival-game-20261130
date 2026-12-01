// Keyboard and mouse state for the game. Callers read plain fields;
// this module only listens and remembers. Movement is WASD or arrows,
// actions are single key presses queued so a tap is never lost between
// frames, and the mouse aims the swing and places buildings.

export function createInput(canvas) {
  const held = new Set();
  const pressed = [];
  const mouse = { x: 640, y: 360, down: false, clicked: false, worldX: 0, worldY: 0 };

  const GAME_KEYS = new Set([
    'KeyW', 'KeyA', 'KeyS', 'KeyD',
    'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight',
    'Space', 'ShiftLeft', 'ShiftRight',
  ]);

  addEventListener('keydown', (event) => {
    if (GAME_KEYS.has(event.code)) event.preventDefault();
    if (!event.repeat) {
      held.add(event.code);
      pressed.push(event.code);
    }
  });
  addEventListener('keyup', (event) => held.delete(event.code));
  addEventListener('blur', () => held.clear());

  canvas.addEventListener('mousemove', (event) => {
    const rect = canvas.getBoundingClientRect();
    mouse.x = ((event.clientX - rect.left) / rect.width) * canvas.width;
    mouse.y = ((event.clientY - rect.top) / rect.height) * canvas.height;
  });
  canvas.addEventListener('mousedown', (event) => {
    if (event.button === 0) {
      mouse.down = true;
      mouse.clicked = true;
    }
  });
  addEventListener('mouseup', (event) => {
    if (event.button === 0) mouse.down = false;
  });
  canvas.addEventListener('contextmenu', (event) => event.preventDefault());

  return {
    mouse,
    isDown: (code) => held.has(code),
    /** Drain the queue of fresh key presses made since the last frame. */
    takePresses() {
      const out = pressed.slice();
      pressed.length = 0;
      return out;
    },
    wasClicked() {
      return mouse.clicked;
    },
    clearClick() {
      mouse.clicked = false;
    },
    moveAxis() {
      const x = (held.has('KeyD') || held.has('ArrowRight') ? 1 : 0)
        - (held.has('KeyA') || held.has('ArrowLeft') ? 1 : 0);
      const y = (held.has('KeyS') || held.has('ArrowDown') ? 1 : 0)
        - (held.has('KeyW') || held.has('ArrowUp') ? 1 : 0);
      return { x, y };
    },
    sprinting() {
      return held.has('ShiftLeft') || held.has('ShiftRight');
    },
  };
}
