const BIND = [
  {
    left: ['KeyA'], right: ['KeyD'], up: ['KeyW'], down: ['KeyS'],
    lp: ['KeyJ'], lk: ['KeyK'], hp: ['KeyU'], hk: ['KeyI'],
    special: ['KeyQ'], super: ['KeyE'],
  },
  {
    left: ['ArrowLeft'], right: ['ArrowRight'], up: ['ArrowUp'], down: ['ArrowDown'],
    lp: ['Numpad1', 'Digit1'], lk: ['Numpad2', 'Digit2'],
    hp: ['Numpad4', 'Digit4'], hk: ['Numpad5', 'Digit5'],
    special: ['Numpad7', 'Digit7'], super: ['Numpad8', 'Digit8'],
  },
];

export class Input {
  constructor(target = window) {
    this.down = new Set();
    this.pressed = new Set();
    this.hist = [[], []];
    this.onFirstInput = null;

    target.addEventListener('keydown', (e) => {
      if (e.repeat) return;
      this.down.add(e.code);
      this.pressed.add(e.code);
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space', 'Tab'].includes(e.code)) {
        e.preventDefault();
      }
      if (this.onFirstInput) {
        const cb = this.onFirstInput;
        this.onFirstInput = null;
        cb();
      }
    });
    target.addEventListener('keyup', (e) => this.down.delete(e.code));
    target.addEventListener('blur', () => {
      this.down.clear();
      this.pressed.clear();
    });
  }

  isDown(codes) {
    for (const c of codes) if (this.down.has(c)) return true;
    return false;
  }

  wasPressed(codes) {
    for (const c of codes) if (this.pressed.has(c)) return true;
    return false;
  }

  endFrame() {
    this.pressed.clear();
  }

  /** Virtual key press, used by the on-screen touch controls. */
  press(code) {
    this.down.add(code);
    this.pressed.add(code);
  }

  release(code) {
    this.down.delete(code);
  }

  motion(p, down, fwd, back) {
    const now = performance.now() / 1000;
    const code = down ? (fwd ? 3 : back ? 1 : 2) : fwd ? 6 : back ? 4 : 5;
    const h = this.hist[p];
    if (!h.length || h[h.length - 1].d !== code) h.push({ d: code, t: now });
    while (h.length && now - h[0].t > 0.7) h.shift();

    let sawDown = false;
    for (const e of h) {
      if (e.d === 1 || e.d === 2) sawDown = true;
      if (sawDown && (e.d === 6 || e.d === 3) && now - e.t < 0.45) return true;
    }
    return false;
  }

  intent(p, facing) {
    const b = BIND[p];
    const left = this.isDown(b.left);
    const right = this.isDown(b.right);
    const up = this.isDown(b.up);
    const down = this.isDown(b.down);
    const fwd = facing > 0 ? right : left;
    const back = facing > 0 ? left : right;

    let lp = this.wasPressed(b.lp);
    let lk = this.wasPressed(b.lk);
    let hp = this.wasPressed(b.hp);
    let hk = this.wasPressed(b.hk);
    let special = this.wasPressed(b.special);
    const ultimate = this.wasPressed(b.super);

    if (this.motion(p, down, fwd, back) && (lp || lk || hp || hk)) {
      special = true;
      lp = lk = hp = hk = false;
    }

    return { left, right, up, down, lp, lk, hp, hk, special, super: ultimate, fwd, back };
  }
}
