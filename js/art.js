import { clamp } from './util.js';

// Hand-drawn key art for the four fighters. The menus use it directly and the
// ultimate cut-in crops the face out of it, so the game and the art match.

const SOURCES = {
  kaze: 'assets/kaze.jpg',
  ren: 'assets/ren.jpg',
  mei: 'assets/mei.jpg',
  bo: 'assets/bo.jpg',
};

const images = {};
const panels = {};

export function preloadArt() {
  for (const id of Object.keys(SOURCES)) {
    const img = new Image();
    img.decoding = 'async';
    img.src = SOURCES[id];
    images[id] = img;
  }
}

function ready(id) {
  const img = images[id];
  return !!(img && img.complete && img.naturalWidth > 0);
}

export function artReady(id) {
  return ready(id);
}

/** Art with soft edges, cached, so it fades into the scene instead of sitting in a box. */
function panel(id) {
  if (panels[id]) return panels[id];
  if (!ready(id)) return null;

  const img = images[id];
  const c = document.createElement('canvas');
  c.width = img.naturalWidth;
  c.height = img.naturalHeight;
  const g = c.getContext('2d');
  g.drawImage(img, 0, 0);

  g.globalCompositeOperation = 'destination-in';
  const v = g.createLinearGradient(0, 0, 0, c.height);
  v.addColorStop(0, 'rgba(0,0,0,0)');
  v.addColorStop(0.05, 'rgba(0,0,0,1)');
  v.addColorStop(0.9, 'rgba(0,0,0,1)');
  v.addColorStop(1, 'rgba(0,0,0,0.15)');
  g.fillStyle = v;
  g.fillRect(0, 0, c.width, c.height);

  const h = g.createLinearGradient(0, 0, c.width, 0);
  h.addColorStop(0, 'rgba(0,0,0,0)');
  h.addColorStop(0.13, 'rgba(0,0,0,1)');
  h.addColorStop(0.87, 'rgba(0,0,0,1)');
  h.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = h;
  g.fillRect(0, 0, c.width, c.height);

  panels[id] = c;
  return c;
}

/** Full-body art anchored at the feet. Returns false while the image loads. */
export function drawArtPanel(ctx, id, cx, bottomY, height, flip = 1, alpha = 1) {
  const c = panel(id);
  if (!c) return false;
  const w = height * (c.width / c.height);
  ctx.save();
  ctx.globalAlpha *= alpha;
  ctx.translate(cx, bottomY);
  ctx.scale(flip, 1);
  ctx.drawImage(c, -w / 2, -height, w, height);
  ctx.restore();
  return true;
}

/** Head-and-shoulders crop, cover-fitted to the box, for the ultimate cut-in. */
export function drawArtFace(ctx, id, x, y, w, h, flip = 1, alpha = 1) {
  const img = images[id];
  if (!ready(id)) return false;

  const iw = img.naturalWidth;
  const ih = img.naturalHeight;
  const sw = iw * 0.62;
  const sh = ih * 0.34;
  const sx = (iw - sw) / 2;
  const sy = ih * 0.005;
  const s = Math.max(w / sw, h / sh);
  const dw = sw * s;
  const dh = sh * s;

  ctx.save();
  ctx.globalAlpha *= alpha;
  ctx.translate(x + w / 2, y + h / 2);
  ctx.scale(flip, 1);
  ctx.drawImage(img, sx, sy, sw, sh, -dw / 2, -dh / 2, dw, dh);
  ctx.restore();
  return true;
}

export function artTint(id, fallback) {
  return fallback || '#ffd27a';
}

export { clamp };
