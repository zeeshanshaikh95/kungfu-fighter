import { rgba } from './util.js';

// Each sheet is a 2x2 grid of drawn poses on white: idle, punch, kick, hurt.
// At load the white is flood-keyed out and each pose is trimmed to its figure,
// so the fight can draw real hand-drawn characters instead of the vector rig.

const SHEETS = {
  kaze: 'assets/sprites/kaze.jpg',
  ren: 'assets/sprites/ren.jpg',
  mei: 'assets/sprites/mei.jpg',
  bo: 'assets/sprites/bo.jpg',
};

const CELLS = { idle: [0, 0], punch: [1, 0], kick: [0, 1], hurt: [1, 1] };

const sets = {};

export function preloadSprites() {
  for (const id of Object.keys(SHEETS)) {
    const img = new Image();
    img.decoding = 'async';
    img.onload = () => {
      try {
        sets[id] = build(img);
      } catch {
        sets[id] = null;
      }
    };
    img.onerror = () => {
      sets[id] = null;
    };
    img.src = SHEETS[id];
  }
}

export function spriteReady(id) {
  return !!sets[id];
}

function build(img) {
  const W = img.naturalWidth;
  const H = img.naturalHeight;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const g = c.getContext('2d', { willReadFrequently: true });
  g.drawImage(img, 0, 0);

  const data = g.getImageData(0, 0, W, H);
  keyWhite(data, W, H);
  g.putImageData(data, 0, 0);

  const cw = Math.floor(W / 2);
  const ch = Math.floor(H / 2);
  const out = {};
  for (const [name, [col, row]] of Object.entries(CELLS)) {
    out[name] = trim(c, col * cw, row * ch, cw, ch);
  }
  if (!out.idle || !out.idle.h) return null;
  return out;
}

// Flood fill the white studio background in from the border, so white clothing
// inside the silhouette stays opaque.
function keyWhite(img, W, H) {
  const d = img.data;
  const seen = new Uint8Array(W * H);
  const stack = [];
  const light = (i) => d[i * 4] > 236 && d[i * 4 + 1] > 236 && d[i * 4 + 2] > 236;

  const push = (x, y) => {
    if (x < 0 || y < 0 || x >= W || y >= H) return;
    const i = y * W + x;
    if (seen[i] || !light(i)) return;
    seen[i] = 1;
    stack.push(i);
  };

  for (let x = 0; x < W; x++) {
    push(x, 0);
    push(x, H - 1);
  }
  for (let y = 0; y < H; y++) {
    push(0, y);
    push(W - 1, y);
  }

  while (stack.length) {
    const i = stack.pop();
    d[i * 4 + 3] = 0;
    const x = i % W;
    const y = (i / W) | 0;
    push(x + 1, y);
    push(x - 1, y);
    push(x, y + 1);
    push(x, y - 1);
  }

  // knock the pale JPEG fringe off the outline
  for (let y = 1; y < H - 1; y++) {
    for (let x = 1; x < W - 1; x++) {
      const i = y * W + x;
      if (!d[i * 4 + 3]) continue;
      const r = d[i * 4];
      const gg = d[i * 4 + 1];
      const b = d[i * 4 + 2];
      if (r < 214 || gg < 214 || b < 214) continue;
      const clear = (j) => d[j * 4 + 3] === 0;
      let n = 0;
      if (clear(i - 1)) n++;
      if (clear(i + 1)) n++;
      if (clear(i - W)) n++;
      if (clear(i + W)) n++;
      if (n >= 2) d[i * 4 + 3] = 0;
    }
  }
}

function trim(src, x0, y0, w, h) {
  const g = src.getContext('2d', { willReadFrequently: true });
  const img = g.getImageData(x0, y0, w, h);
  const d = img.data;

  let minX = w;
  let minY = h;
  let maxX = -1;
  let maxY = -1;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (d[(y * w + x) * 4 + 3] > 12) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }
  if (maxX < 0) return null;

  const tw = maxX - minX + 1;
  const th = maxY - minY + 1;
  const c = document.createElement('canvas');
  c.width = tw;
  c.height = th;
  c.getContext('2d').putImageData(img, -minX, -minY);
  return { canvas: c, w: tw, h: th };
}

/**
 * Draw a pose with its feet at (x, y) in the fighter's local space.
 * All poses share the idle height so the character never changes size.
 */
export function drawSprite(ctx, id, pose, x, y, targetH, facing, opts = {}) {
  const set = sets[id];
  if (!set) return false;
  const cell = set[pose] || set.idle;
  if (!cell) return false;

  const k = targetH / set.idle.h;
  const w = cell.w * k;
  const h = cell.h * k;

  ctx.save();
  ctx.translate(x, y);
  if (opts.rotate) ctx.rotate(opts.rotate * facing);
  ctx.scale(facing, -1);
  if (opts.squash && opts.squash !== 1) ctx.scale(1 / opts.squash, opts.squash);
  ctx.globalAlpha *= opts.alpha == null ? 1 : opts.alpha;
  ctx.drawImage(cell.canvas, -w / 2, -h, w, h);

  if (opts.flash) {
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = Math.min(1, opts.flash) * 0.75;
    ctx.drawImage(cell.canvas, -w / 2, -h, w, h);
  }
  ctx.restore();
  return true;
}

export function drawAura(ctx, char, t) {
  const pulse = 0.55 + Math.sin(t * 9) * 0.18;
  const g = ctx.createRadialGradient(0, 190, 20, 0, 190, 240);
  g.addColorStop(0, rgba(char.pal.aura, 0.32 * pulse));
  g.addColorStop(0.55, rgba(char.pal.aura, 0.12 * pulse));
  g.addColorStop(1, rgba(char.pal.aura, 0));
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.ellipse(0, 190, 175, 265, 0, 0, Math.PI * 2);
  ctx.fill();
}
