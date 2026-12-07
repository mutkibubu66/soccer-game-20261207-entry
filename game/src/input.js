// input.js — keyboard and mouse state for Striker's Cup.
// The game polls this each frame; clicks are queued so a fast click during a
// busy frame is never lost. Buttons on the menu and end screens register
// their rectangles here and answer "was I clicked?" themselves.

export class Input {
  constructor(canvas) {
    this.keys = new Set();
    this.pressed = new Set(); // keys pressed since the last frame was read
    this.mouseX = 0;
    this.mouseY = 0;
    this.clickQueue = []; // {x, y} clicks since the last frame was read
    this.buttons = new Map(); // id -> {x, y, w, h}

    window.addEventListener('keydown', (event) => {
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(event.key)) {
        event.preventDefault();
      }
      if (!event.repeat) this.pressed.add(event.key.toLowerCase());
      this.keys.add(event.key.toLowerCase());
    });
    window.addEventListener('keyup', (event) => {
      this.keys.delete(event.key.toLowerCase());
    });
    canvas.addEventListener('mousemove', (event) => {
      const rect = canvas.getBoundingClientRect();
      this.mouseX = (event.clientX - rect.left) * (canvas.width / rect.width);
      this.mouseY = (event.clientY - rect.top) * (canvas.height / rect.height);
    });
    canvas.addEventListener('mousedown', (event) => {
      const rect = canvas.getBoundingClientRect();
      this.clickQueue.push({
        x: (event.clientX - rect.left) * (canvas.width / rect.width),
        y: (event.clientY - rect.top) * (canvas.height / rect.height),
      });
    });
    canvas.addEventListener('contextmenu', (event) => event.preventDefault());
  }

  // Movement keys: WASD or the arrow keys, read as a unit vector.
  moveVector() {
    let x = 0;
    let y = 0;
    if (this.keys.has('a') || this.keys.has('arrowleft')) x -= 1;
    if (this.keys.has('d') || this.keys.has('arrowright')) x += 1;
    if (this.keys.has('w') || this.keys.has('arrowup')) y -= 1;
    if (this.keys.has('s') || this.keys.has('arrowdown')) y += 1;
    if (x !== 0 && y !== 0) {
      const len = Math.hypot(x, y);
      x /= len;
      y /= len;
    }
    return { x, y };
  }

  get moving() {
    const v = this.moveVector();
    return v.x !== 0 || v.y !== 0;
  }

  get sprinting() {
    return this.keys.has('shift');
  }

  wasPressed(key) {
    return this.pressed.has(key.toLowerCase());
  }

  // A button drawn this frame answers whether any queued click landed in it.
  registerButton(id, x, y, w, h) {
    this.buttons.set(id, { x, y, w, h });
  }

  clickedButton(id) {
    const rect = this.buttons.get(id);
    if (!rect) return false;
    return this.clickQueue.some(
      (c) => c.x >= rect.x && c.x <= rect.x + rect.w && c.y >= rect.y && c.y <= rect.y + rect.h,
    );
  }

  clickedPoint() {
    return this.clickQueue.length > 0 ? this.clickQueue[0] : null;
  }

  // Call once per frame, after the game has read the input, so a press is
  // seen by exactly one frame. Buttons are NOT cleared here: they are drawn
  // after the update, and the next frame's update reads them, so clearing
  // them here would swallow every menu click. drawScene clears them before
  // it registers the new frame's buttons.
  endFrame() {
    this.pressed.clear();
    this.clickQueue.length = 0;
  }
}
