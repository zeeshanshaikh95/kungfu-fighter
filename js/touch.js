import { TAU, rgba, clamp } from './util.js';
import { txt } from './hud.js';

// On-screen controls drawn in design space (1600x900). Touches are translated
// into the same key codes the keyboard uses, so the fighter logic is untouched.

const PAD = { cx: 214, cy: 744, r: 44, gap: 80 };

const PAD_KEYS = [
  { id: 'up', code: 'KeyW', dx: 0, dy: -PAD.gap, glyph: '\u25B2' },
  { id: 'down', code: 'KeyS', dx: 0, dy: PAD.gap, glyph: '\u25BC' },
  { id: 'left', code: 'KeyA', dx: -PAD.gap, dy: 0, glyph: '\u25C0' },
  { id: 'right', code: 'KeyD', dx: PAD.gap, dy: 0, glyph: '\u25B6' },
];

const ACTIONS = [
  { id: 'attack', code: 'KeyJ', x: 1388, y: 782, r: 64, label: 'ATTACK', color: '#ff6a3d' },
  { id: 'special', code: 'KeyQ', x: 1250, y: 690, r: 52, label: 'SPECIAL', color: '#5fd8ff' },
  { id: 'ultimate', code: 'KeyE', x: 1462, y: 636, r: 48, label: 'ULTIMATE', color: '#ffd166' },
];

export class TouchControls {
  constructor(canvas, game, viewport) {
    this.canvas = canvas;
    this.game = game;
    this.viewport = viewport;
    this.enabled = typeof window.matchMedia === 'function'
      && window.matchMedia('(pointer: coarse)').matches;
    this.pointers = new Map();
    this.held = new Set();
    this.flash = {};
    this.last = performance.now();

    const on = (type, fn) => canvas.addEventListener(type, (e) => fn.call(this, e), { passive: false });
    on('pointerdown', this.onDown);
    on('pointermove', this.onMove);
    on('pointerup', this.onUp);
    on('pointercancel', this.onUp);
    on('lostpointercapture', this.onUp);
  }

  toDesign(e) {
    const rect = this.canvas.getBoundingClientRect();
    const s = this.viewport.scale || 1;
    return {
      x: (e.clientX - rect.left - this.viewport.offX) / s,
      y: (e.clientY - rect.top - this.viewport.offY) / s,
    };
  }

  hitTest(x, y) {
    for (const a of ACTIONS) {
      if (Math.hypot(x - a.x, y - a.y) <= a.r + 12) return { kind: 'action', item: a };
    }
    for (const k of PAD_KEYS) {
      const cx = PAD.cx + k.dx;
      const cy = PAD.cy + k.dy;
      if (Math.hypot(x - cx, y - cy) <= PAD.r + 12) return { kind: 'pad', item: k };
    }
    return null;
  }

  press(code) {
    this.game.input.press(code);
    this.held.add(code);
  }

  release(code) {
    this.game.input.release(code);
    this.held.delete(code);
  }

  tap(code) {
    this.game.input.press(code);
    this.game.input.release(code);
  }

  onDown(e) {
    if (e.pointerType === 'touch' || e.pointerType === 'pen') this.enabled = true;
    if (!this.enabled) return;
    e.preventDefault();

    const match = this.game.match;
    const inFight = this.game.scene === 'fight' && match && !match.paused && !match.finished;
    if (!inFight) {
      this.tap('Enter');
      return;
    }

    const p = this.toDesign(e);
    const hit = this.hitTest(p.x, p.y);
    if (!hit) return;

    if (this.canvas.setPointerCapture) {
      try {
        this.canvas.setPointerCapture(e.pointerId);
      } catch {
        // pointer already gone; the tap still counts
      }
    }

    if (hit.kind === 'action') {
      this.tap(hit.item.code);
      this.flash[hit.item.id] = 1;
      this.pointers.set(e.pointerId, { kind: 'action', id: hit.item.id });
    } else {
      this.press(hit.item.code);
      this.pointers.set(e.pointerId, { kind: 'pad', code: hit.item.code });
    }
  }

  onMove(e) {
    const p = this.pointers.get(e.pointerId);
    if (!p || p.kind !== 'pad') return;
    e.preventDefault();

    const pt = this.toDesign(e);
    const hit = this.hitTest(pt.x, pt.y);
    const next = hit && hit.kind === 'pad' ? hit.item.code : null;
    if (next === p.code) return;

    if (p.code) this.release(p.code);
    p.code = null;
    if (next) {
      this.press(next);
      p.code = next;
    }
  }

  onUp(e) {
    const p = this.pointers.get(e.pointerId);
    if (!p) return;
    if (p.kind === 'pad' && p.code) this.release(p.code);
    this.pointers.delete(e.pointerId);
  }

  draw(ctx, game) {
    if (!this.enabled) return;
    const now = performance.now();
    const dt = Math.min(0.05, (now - this.last) / 1000);
    this.last = now;
    for (const id of Object.keys(this.flash)) {
      this.flash[id] = Math.max(0, this.flash[id] - dt * 4);
    }

    if (!game.match || game.scene !== 'fight') return;
    this.drawPad(ctx);
    this.drawActions(ctx, game);
  }

  drawPad(ctx) {
    ctx.save();
    const halo = ctx.createRadialGradient(PAD.cx, PAD.cy, 8, PAD.cx, PAD.cy, PAD.r * 2.3);
    halo.addColorStop(0, 'rgba(12,9,18,0.52)');
    halo.addColorStop(1, 'rgba(12,9,18,0)');
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(PAD.cx, PAD.cy, PAD.r * 2.3, 0, TAU);
    ctx.fill();

    for (const k of PAD_KEYS) {
      const cx = PAD.cx + k.dx;
      const cy = PAD.cy + k.dy;
      const held = this.held.has(k.code);
      ctx.beginPath();
      ctx.arc(cx, cy, PAD.r, 0, TAU);
      ctx.fillStyle = held ? 'rgba(255,154,60,0.55)' : 'rgba(14,11,20,0.55)';
      ctx.fill();
      ctx.lineWidth = held ? 4 : 3;
      ctx.strokeStyle = held ? 'rgba(255,236,196,0.95)' : 'rgba(255,217,161,0.45)';
      ctx.stroke();
      txt(ctx, k.glyph, cx, cy + 3, {
        size: 32,
        color: held ? '#fff8e6' : 'rgba(255,242,208,0.85)',
        stroke: '#0a0710',
        lw: 5,
        italic: false,
      });
    }
    ctx.restore();
  }

  drawActions(ctx, game) {
    const power = clamp((game.match.p1.power || 0) / 100, 0, 1);

    for (const a of ACTIONS) {
      const flash = this.flash[a.id] || 0;
      const ready = a.id === 'ultimate' && power >= 1;
      const scale = 1 + flash * 0.06;

      ctx.save();
      ctx.translate(a.x, a.y);
      ctx.scale(scale, scale);

      const halo = ctx.createRadialGradient(0, 0, a.r * 0.4, 0, 0, a.r * 1.5);
      halo.addColorStop(0, rgba(a.color, 0.28 + flash * 0.4 + (ready ? 0.22 : 0)));
      halo.addColorStop(1, rgba(a.color, 0));
      ctx.fillStyle = halo;
      ctx.beginPath();
      ctx.arc(0, 0, a.r * 1.5, 0, TAU);
      ctx.fill();

      const body = ctx.createRadialGradient(0, -a.r * 0.4, 4, 0, 0, a.r);
      body.addColorStop(0, rgba(a.color, 0.5 + flash * 0.35));
      body.addColorStop(1, 'rgba(12,9,18,0.74)');
      ctx.beginPath();
      ctx.arc(0, 0, a.r, 0, TAU);
      ctx.fillStyle = body;
      ctx.fill();
      ctx.lineWidth = 4;
      ctx.strokeStyle = rgba(a.color, 0.9);
      ctx.stroke();

      if (flash > 0) {
        ctx.beginPath();
        ctx.arc(0, 0, a.r + (1 - flash) * 18, 0, TAU);
        ctx.strokeStyle = rgba('#ffffff', flash * 0.45);
        ctx.lineWidth = 3;
        ctx.stroke();
      }

      txt(ctx, a.label, 0, 3, {
        size: a.r > 56 ? 17 : 12,
        color: '#fff7e6',
        stroke: '#0a0710',
        lw: 4,
        italic: false,
        spacing: 0.5,
      });

      if (a.id === 'ultimate') {
        ctx.beginPath();
        ctx.arc(0, 0, a.r + 8, -Math.PI / 2, -Math.PI / 2 + TAU * power);
        ctx.strokeStyle = ready ? '#ffe9a8' : rgba('#ffd166', 0.75);
        ctx.lineWidth = 5;
        ctx.lineCap = 'round';
        ctx.stroke();
        if (ready) {
          txt(ctx, 'READY', 0, a.r + 26, {
            size: 12,
            color: '#ffe9a8',
            stroke: '#0a0710',
            lw: 4,
            italic: false,
            spacing: 2,
          });
        }
      }

      ctx.restore();
    }
  }
}
