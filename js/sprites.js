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

// Side-by-side hit art: hard recoil on the left, knocked out on the right.
const HIT_SHEETS = {
  kaze: 'assets/sprites/kaze-hit.jpg',
  ren: 'assets/sprites/ren-hit.jpg',
  mei: 'assets/sprites/mei-hit.jpg',
  bo: 'assets/sprites/bo-hit.jpg',
};

// Locomotion art: two walk frames, a sprint lean and an airborne tuck.
const MOVE_SHEETS = {
  kaze: 'assets/sprites/kaze-move.jpg',
  ren: 'assets/sprites/ren-move.jpg',
  mei: 'assets/sprites/mei-move.jpg',
  bo: 'assets/sprites/bo-move.jpg',
};

const CELLS = { idle: [0, 0], punch: [1, 0], kick: [0, 1], hurt: [1, 1] };
const MOVE_CELLS = { walkA: [0, 0], walkB: [1, 0], run: [0, 1], air: [1, 1] };

const sets = {};
const hits = {};
const movesets = {};

// Recoil art is drawn leaning, so its bounding box is shorter than a standing
// figure; these keep every fighter at the same on-screen size.
const HIT_SCALE = 1.12;
const HIT_TUNE = { kaze: 1, ren: 1, mei: 1.06, bo: 0.95 };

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

  for (const id of Object.keys(MOVE_SHEETS)) {
    const img = new Image();
    img.decoding = 'async';
    img.onload = () => {
      try {
        movesets[id] = build(img, MOVE_CELLS);
      } catch {
        movesets[id] = null;
      }
    };
    img.onerror = () => {
      movesets[id] = null;
    };
    img.src = MOVE_SHEETS[id];
  }

  for (const id of Object.keys(HIT_SHEETS)) {
    const img = new Image();
    img.decoding = 'async';
    img.onload = () => {
      try {
        hits[id] = buildHit(img);
      } catch {
        hits[id] = null;
      }
    };
    img.onerror = () => {
      hits[id] = null;
    };
    img.src = HIT_SHEETS[id];
  }
}

export function hitReady(id) {
  return !!hits[id];
}

export function moveReady(id) {
  return !!movesets[id];
}

function buildHit(img) {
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
  const hit = trim(c, 0, 0, cw, H);
  const ko = trim(c, cw, 0, W - cw, H);
  if (!hit) return null;
  return { hit, ko: ko || hit, refH: hit.h };
}

export function spriteReady(id) {
  return !!sets[id];
}

function build(img, cells = CELLS) {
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
  for (const [name, [col, row]] of Object.entries(cells)) {
    out[name] = trim(c, col * cw, row * ch, cw, ch);
  }
  const ref = out.idle || out.walkA;
  if (!ref || !ref.h) return null;
  return out;
}

// Flood fill the white studio background in from the border, so white clothing
// inside the silhouette stays opaque.
function keyWhite(img, W, H) {
  const d = img.data;
  const seen = new Uint8Array(W * H);
  const stack = [];
  // background is flat white; neutral light greys are the studio shadow and
  // go too, while warm skin and outlined white cloth stay (their saturation
  // or their ink outline keeps them out of the fill)
  const light = (i) => {
    const r = d[i * 4];
    const g = d[i * 4 + 1];
    const b = d[i * 4 + 2];
    const mx = Math.max(r, g, b);
    const mn = Math.min(r, g, b);
    return mx > 223 && mx - mn < 17;
  };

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

function dropStrays(d, w, h) {
  const seen = new Uint8Array(w * h);
  const stack = [];
  let best = null;
  let bestSize = 0;

  for (let i = 0; i < w * h; i++) {
    if (seen[i] || d[i * 4 + 3] <= 12) continue;
    const cells = [];
    seen[i] = 1;
    stack.push(i);
    while (stack.length) {
      const j = stack.pop();
      cells.push(j);
      const x = j % w;
      const y = (j / w) | 0;
      if (x > 0 && !seen[j - 1] && d[(j - 1) * 4 + 3] > 12) { seen[j - 1] = 1; stack.push(j - 1); }
      if (x < w - 1 && !seen[j + 1] && d[(j + 1) * 4 + 3] > 12) { seen[j + 1] = 1; stack.push(j + 1); }
      if (y > 0 && !seen[j - w] && d[(j - w) * 4 + 3] > 12) { seen[j - w] = 1; stack.push(j - w); }
      if (y < h - 1 && !seen[j + w] && d[(j + w) * 4 + 3] > 12) { seen[j + w] = 1; stack.push(j + w); }
    }
    if (cells.length > bestSize) {
      bestSize = cells.length;
      best = cells;
    }
  }

  if (!best) return;
  const keep = new Uint8Array(w * h);
  for (const j of best) keep[j] = 1;
  for (let i = 0; i < w * h; i++) {
    if (!keep[i]) d[i * 4 + 3] = 0;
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

  // keep only the figure itself: stray floating fragments (a detached fist,
  // a fleck of background) are separate blobs and get dropped here
  dropStrays(d, w, h);
  minX = w;
  minY = h;
  maxX = -1;
  maxY = -1;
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

  return blit(ctx, cell, targetH / set.idle.h, x, y, facing, opts);
}

function blit(ctx, cell, k, x, y, facing, opts) {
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

/** Walk / jump frames, scaled off the first walk frame. */
export function drawMove(ctx, id, pose, x, y, targetH, facing, opts = {}) {
  const set = movesets[id];
  if (!set) return false;
  const cell = set[pose] || set.walkA;
  if (!cell) return false;
  return blit(ctx, cell, targetH / set.walkA.h, x, y, facing, opts);
}

/** Recoil / knockout art, scaled off the recoil figure so both poses match. */
export function drawHit(ctx, id, pose, x, y, targetH, facing, opts = {}) {
  const set = hits[id];
  if (!set) return false;
  const cell = set[pose] || set.hit;
  if (!cell) return false;
  const tune = HIT_TUNE[id] || 1;
  return blit(ctx, cell, (targetH * HIT_SCALE * tune) / set.refH, x, y, facing, opts);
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
