// Keyboard and mouse: arrows/WASD drive, Shift/Space drifts, E or Ctrl
// fires the item, P pauses, M mutes, and mouse buttons run the menus.
// One clear job: turn devices into a control state the race can read.

export class Input {
  constructor(canvas, hooks) {
    this.keys = new Set();
    this.hooks = hooks; // { onAnyGesture, onPause, onMute, onConfirm }
    this.mouse = { x: 0, y: 0, down: false, clicked: false };
    window.addEventListener('keydown', (e) => this.keyDown(e));
    window.addEventListener('keyup', (e) => this.keys.delete(e.code));
    canvas.addEventListener('mousemove', (e) => this.trackMouse(canvas, e));
    canvas.addEventListener('mousedown', (e) => {
      this.trackMouse(canvas, e);
      this.mouse.down = true;
      this.mouse.clicked = true;
      this.hooks.onAnyGesture();
    });
    window.addEventListener('mouseup', () => { this.mouse.down = false; });
    canvas.addEventListener('touchstart', (e) => {
      const t = e.touches[0];
      this.trackMouse(canvas, t);
      this.mouse.clicked = true;
      this.hooks.onAnyGesture();
    }, { passive: true });
  }

  trackMouse(canvas, e) {
    const rect = canvas.getBoundingClientRect();
    this.mouse.x = (e.clientX - rect.left) / rect.width * canvas.width;
    this.mouse.y = (e.clientY - rect.top) / rect.height * canvas.height;
  }

  keyDown(e) {
    const driving = ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'];
    if (driving.includes(e.code)) e.preventDefault();
    if (!e.repeat) {
      this.hooks.onAnyGesture();
      if (e.code === 'KeyP' || e.code === 'Escape') this.hooks.onPause();
      if (e.code === 'KeyM') this.hooks.onMute();
      if (e.code === 'Enter') this.hooks.onConfirm();
    }
    this.keys.add(e.code);
  }

  // The per-frame control state for the player kart.
  read() {
    const k = this.keys;
    const left = k.has('ArrowLeft') || k.has('KeyA');
    const right = k.has('ArrowRight') || k.has('KeyD');
    return {
      steer: (right ? 1 : 0) - (left ? 1 : 0),
      throttle: k.has('ArrowUp') || k.has('KeyW'),
      brake: k.has('ArrowDown') || k.has('KeyS'),
      drift: k.has('ShiftLeft') || k.has('ShiftRight') || k.has('Space'),
      useItem: k.has('KeyE') || k.has('ControlLeft') || k.has('ControlRight'),
    };
  }

  consumeClick() {
    const was = this.mouse.clicked;
    this.mouse.clicked = false;
    return was;
  }
}

export function pointInRect(x, y, r) {
  return x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h;
}
