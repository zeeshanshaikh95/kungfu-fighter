import { VIEW } from './data.js';
import { TAU, clamp, rgba, adjust, seeded, lerp } from './util.js';

const STARS = (() => {
  const r = seeded(9);
  const out = [];
  for (let i = 0; i < 150; i++) out.push({ x: r() * 1600, y: r() * 520, s: r() * 1.7 + 0.4, p: r() * TAU });
  return out;
})();

function makeRidge(seed, baseY, amp) {
  const r = seeded(seed);
  const pts = [];
  let y = baseY;
  for (let x = -240; x <= 1840; x += 60) {
    y += (r() - 0.5) * amp * 0.55;
    y = clamp(y, baseY - amp, baseY + amp * 0.3);
    pts.push([x, y]);
  }
  return pts;
}

const RIDGE_FAR = makeRidge(3, 486, 110);
const RIDGE_MID = makeRidge(17, 540, 80);
const RIDGE_NEAR = makeRidge(41, 596, 54);

const PETALS = (() => {
  const r = seeded(77);
  const out = [];
  for (let i = 0; i < 40; i++) {
    out.push({
      x: r() * 1600,
      y: r() * 900,
      vy: 22 + r() * 42,
      vx: -14 - r() * 26,
      spin: (r() - 0.5) * 3,
      a: r() * TAU,
      s: 3 + r() * 4,
      o: 0.25 + r() * 0.5,
    });
  }
  return out;
})();

let lastT = 0;

export function drawStage(ctx, cam, t) {
  const dt = Math.min(0.05, Math.max(0, t - lastT));
  lastT = t;
  const cx = cam.x || 0;
  const zoom = cam.zoom || 1;

  drawSky(ctx);
  drawStars(ctx, t);
  drawMoon(ctx, cx);
  drawMountains(ctx, cx);
  drawSkyline(ctx, cx, t);
  drawWall(ctx, cx, t);
  drawGround(ctx, cx, zoom, t);
  drawFog(ctx, t);
  drawPetals(ctx, cx, t, dt);
  drawForeground(ctx, t);
  drawVignette(ctx);
}

function drawSky(ctx) {
  const g = ctx.createLinearGradient(0, 0, 0, 600);
  g.addColorStop(0, '#070a1b');
  g.addColorStop(0.36, '#151538');
  g.addColorStop(0.68, '#3d2149');
  g.addColorStop(0.88, '#74304a');
  g.addColorStop(1, '#a4474c');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, VIEW.w, 610);

  // horizon haze
  const h = ctx.createLinearGradient(0, 470, 0, 640);
  h.addColorStop(0, rgba('#ff8a5c', 0));
  h.addColorStop(0.7, rgba('#ff9a62', 0.16));
  h.addColorStop(1, rgba('#7b3aa0', 0));
  ctx.fillStyle = h;
  ctx.fillRect(0, 470, VIEW.w, 190);
}

function drawStars(ctx, t) {
  for (const s of STARS) {
    const a = 0.35 + Math.sin(t * 1.6 + s.p) * 0.3;
    ctx.fillStyle = rgba('#dce8ff', a);
    ctx.beginPath();
    ctx.arc(s.x, s.y, s.s, 0, TAU);
    ctx.fill();
  }
}

function drawMoon(ctx, cx) {
  const x = 1240 - cx * 0.02;
  const y = 168;
  const glow = ctx.createRadialGradient(x, y, 40, x, y, 300);
  glow.addColorStop(0, rgba('#ffe9c8', 0.4));
  glow.addColorStop(0.35, rgba('#ffc98f', 0.14));
  glow.addColorStop(1, rgba('#ff9a6a', 0));
  ctx.fillStyle = glow;
  ctx.fillRect(x - 320, y - 320, 640, 640);

  const disc = ctx.createRadialGradient(x - 24, y - 26, 8, x, y, 82);
  disc.addColorStop(0, '#fff8ec');
  disc.addColorStop(0.55, '#ffe8c4');
  disc.addColorStop(1, '#f0c49b');
  ctx.beginPath();
  ctx.arc(x, y, 78, 0, TAU);
  ctx.fillStyle = disc;
  ctx.fill();

  ctx.save();
  ctx.beginPath();
  ctx.arc(x, y, 78, 0, TAU);
  ctx.clip();
  ctx.fillStyle = rgba('#c99a76', 0.28);
  const craters = [[-26, 16, 13], [18, -22, 9], [30, 26, 7], [-8, -38, 5], [4, 30, 11]];
  for (const [dx, dy, r] of craters) {
    ctx.beginPath();
    ctx.arc(x + dx, y + dy, r, 0, TAU);
    ctx.fill();
  }
  ctx.restore();

  // thin clouds drifting across the moon
  for (let i = 0; i < 3; i++) {
    const cy = y + 20 + i * 34;
    const cw = 300 - i * 60;
    const g = ctx.createLinearGradient(x - cw / 2, cy, x + cw / 2, cy);
    g.addColorStop(0, rgba('#311f47', 0));
    g.addColorStop(0.45, rgba('#311f47', 0.5));
    g.addColorStop(1, rgba('#311f47', 0));
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.ellipse(x - 40, cy, cw / 2, 12 + i * 4, 0, 0, TAU);
    ctx.fill();
  }
}

function drawMountains(ctx, cx) {
  const layers = [
    { pts: RIDGE_FAR, f: 0.05, color: '#241f42', base: 640 },
    { pts: RIDGE_MID, f: 0.09, color: '#1b1834', base: 680 },
    { pts: RIDGE_NEAR, f: 0.15, color: '#141227', base: 720 },
  ];
  for (const layer of layers) {
    const off = -cx * layer.f;
    ctx.beginPath();
    ctx.moveTo(layer.pts[0][0] + off, layer.base);
    for (let i = 0; i < layer.pts.length - 1; i++) {
      const p = layer.pts[i];
      const q = layer.pts[i + 1];
      ctx.quadraticCurveTo(p[0] + off, p[1], (p[0] + q[0]) / 2 + off, (p[1] + q[1]) / 2);
    }
    ctx.lineTo(layer.pts[layer.pts.length - 1][0] + off, layer.base);
    ctx.closePath();
    ctx.fillStyle = layer.color;
    ctx.fill();
  }
}

function roof(ctx, x, y, w, h, color) {
  ctx.beginPath();
  ctx.moveTo(x - w / 2 - w * 0.08, y);
  ctx.quadraticCurveTo(x - w * 0.3, y - h * 0.95, x, y - h);
  ctx.quadraticCurveTo(x + w * 0.3, y - h * 0.95, x + w / 2 + w * 0.08, y);
  ctx.quadraticCurveTo(x + w * 0.2, y - h * 0.22, x, y - h * 0.16);
  ctx.quadraticCurveTo(x - w * 0.2, y - h * 0.22, x - w / 2 - w * 0.08, y);
  ctx.closePath();
  ctx.fillStyle = color;
  ctx.fill();
}

function pagoda(ctx, x, baseY, s, color, lit) {
  for (let i = 0; i < 4; i++) {
    const w = 112 * s * (1 - i * 0.15);
    const y = baseY - i * 58 * s;
    // body
    ctx.fillStyle = color;
    ctx.fillRect(x - w * 0.3, y - 44 * s, w * 0.6, 46 * s);
    // lit windows
    ctx.fillStyle = lit;
    ctx.globalAlpha = 0.5;
    for (let k = 0; k < 2; k++) ctx.fillRect(x - 8 * s + k * 14 * s, y - 34 * s, 6 * s, 9 * s);
    ctx.globalAlpha = 1;
    roof(ctx, x, y, w, 31 * s, adjust(color, 0.78));
  }
  // finial
  ctx.beginPath();
  ctx.moveTo(x, baseY - 4 * 58 * s - 26 * s);
  ctx.lineTo(x - 4 * s, baseY - 4 * 58 * s - 10 * s);
  ctx.lineTo(x + 4 * s, baseY - 4 * 58 * s - 10 * s);
  ctx.closePath();
  ctx.fillStyle = color;
  ctx.fill();
}

function drawSkyline(ctx, cx, t) {
  const off = -cx * 0.12;
  const color = '#100e1e';
  const lit = '#ffb15c';
  const towers = [
    [170, 690, 1.0],
    [430, 700, 0.72],
    [700, 682, 1.18],
    [1120, 694, 0.86],
    [1370, 686, 1.05],
    [1600, 700, 0.7],
  ];
  for (const [x, y, s] of towers) pagoda(ctx, x + off, y, s, color, lit);

  // low city silhouette
  ctx.fillStyle = '#0d0b18';
  ctx.beginPath();
  ctx.moveTo(0, 720);
  for (let x = 0; x <= 1700; x += 100) {
    const hh = 26 + ((x * 37) % 40);
    ctx.lineTo(x + off * 0.6, 720 - hh);
    ctx.lineTo(x + 70 + off * 0.6, 720 - hh);
  }
  ctx.lineTo(1700, 760);
  ctx.lineTo(0, 760);
  ctx.closePath();
  ctx.fill();

  // hanging lantern string
  const ly = 548;
  ctx.beginPath();
  ctx.moveTo(-120, ly - 26);
  ctx.quadraticCurveTo(800 + off, ly + 46, 1720, ly - 26);
  ctx.strokeStyle = rgba('#2a1a14', 0.9);
  ctx.lineWidth = 2;
  ctx.stroke();

  for (let i = 0; i <= 16; i++) {
    const p = i / 16;
    const x = lerp(-120, 1720, p) + off * 0.4;
    const y = lerp(ly - 26, ly - 26, 0) + Math.sin(p * Math.PI) * 46;
    const swing = Math.sin(t * 1.2 + i) * 2;
    lantern(ctx, x + swing, y + 20, 0.5, t + i);
  }
}

function lantern(ctx, x, y, s, seed) {
  const flicker = 0.85 + Math.sin(seed * 3.1) * 0.12;
  const glow = ctx.createRadialGradient(x, y, 2, x, y, 54 * s);
  glow.addColorStop(0, rgba('#ffd79a', 0.5 * flicker));
  glow.addColorStop(0.4, rgba('#ff9a3c', 0.22 * flicker));
  glow.addColorStop(1, rgba('#ff7a2a', 0));
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(x, y, 54 * s, 0, TAU);
  ctx.fill();

  const body = ctx.createRadialGradient(x - 3 * s, y - 4 * s, 1, x, y, 14 * s);
  body.addColorStop(0, '#fff0cd');
  body.addColorStop(0.6, '#ffb457');
  body.addColorStop(1, '#e0642a');
  ctx.beginPath();
  ctx.ellipse(x, y, 11 * s, 14 * s, 0, 0, TAU);
  ctx.fillStyle = body;
  ctx.fill();

  ctx.beginPath();
  ctx.moveTo(x, y - 15 * s);
  ctx.lineTo(x, y - 22 * s);
  ctx.strokeStyle = rgba('#4a2a18', 0.8);
  ctx.lineWidth = 2 * s;
  ctx.stroke();
}

function banner(ctx, x, y, w, h, t) {
  const wave = Math.sin(t * 1.4 + x * 0.013) * 3.5;
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(x + w, y);
  ctx.lineTo(x + w + wave, y + h);
  ctx.quadraticCurveTo(x + w / 2, y + h + 16, x - wave, y + h);
  ctx.closePath();
  const g = ctx.createLinearGradient(x, y, x + w, y + h);
  g.addColorStop(0, '#5c1b26');
  g.addColorStop(0.5, '#8e2431');
  g.addColorStop(1, '#4a1520');
  ctx.fillStyle = g;
  ctx.fill();
  ctx.strokeStyle = rgba('#f2c169', 0.5);
  ctx.lineWidth = 2;
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(x + w / 2, y + h * 0.42, 17, 0, TAU);
  ctx.strokeStyle = rgba('#f2c169', 0.75);
  ctx.lineWidth = 2.4;
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(x + w / 2 - 8, y + h * 0.42);
  ctx.lineTo(x + w / 2 + 8, y + h * 0.42);
  ctx.moveTo(x + w / 2, y + h * 0.42 - 8);
  ctx.lineTo(x + w / 2, y + h * 0.42 + 8);
  ctx.strokeStyle = rgba('#f2c169', 0.65);
  ctx.lineWidth = 2;
  ctx.stroke();
}

function drawWall(ctx, cx, t) {
  const off = -cx * 0.5;
  const top = 636;
  const g = ctx.createLinearGradient(0, top, 0, 762);
  g.addColorStop(0, '#2a1d2a');
  g.addColorStop(0.45, '#1c1522');
  g.addColorStop(1, '#0f0c16');
  ctx.fillStyle = g;
  ctx.fillRect(0, top, VIEW.w, 762 - top + 2);

  // stone courses
  ctx.strokeStyle = rgba('#08070e', 0.55);
  ctx.lineWidth = 2;
  for (let i = 0; i < 3; i++) {
    const y = top + 40 + i * 34;
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(VIEW.w, y);
    ctx.stroke();
    for (let x = -120 + (i % 2) * 70; x < 1800; x += 140) {
      ctx.beginPath();
      ctx.moveTo(x + off, y);
      ctx.lineTo(x + off, y + 34);
      ctx.stroke();
    }
  }

  // tiled eave cap
  ctx.fillStyle = '#1a1220';
  ctx.fillRect(0, top - 22, VIEW.w, 24);
  for (let x = -40; x < 1800; x += 42) {
    ctx.beginPath();
    ctx.arc(x + off, top - 22, 21, Math.PI, TAU);
    ctx.fillStyle = '#221729';
    ctx.fill();
    ctx.strokeStyle = rgba('#05040a', 0.6);
    ctx.lineWidth = 1.6;
    ctx.stroke();
  }
  ctx.fillStyle = rgba('#ffb066', 0.1);
  ctx.fillRect(0, top - 26, VIEW.w, 3);

  // pillars
  for (let x = -120; x < 1800; x += 300) {
    const px = x + off;
    const pg = ctx.createLinearGradient(px, 0, px + 36, 0);
    pg.addColorStop(0, '#2f2030');
    pg.addColorStop(0.35, '#3b2739');
    pg.addColorStop(1, '#1d1424');
    ctx.fillStyle = pg;
    ctx.fillRect(px, top - 18, 36, 762 - top + 18);
    ctx.fillStyle = rgba('#ffb066', 0.14);
    ctx.fillRect(px + 31, top - 18, 4, 762 - top + 18);
    ctx.fillStyle = '#120d18';
    ctx.fillRect(px - 6, top - 26, 48, 14);
  }

  // banners on the wall
  const banners = [-150, 240, 700, 1120, 1540];
  for (const bx of banners) banner(ctx, bx + off * 1.02, top + 26, 62, 96, t);

  // wall lanterns
  for (let x = 60; x < 1700; x += 300) {
    lantern(ctx, x + off * 1.05, top + 58, 0.62, x + 4);
  }
}

function drawGround(ctx, cx, zoom, t) {
  const gy = VIEW.ground;
  const g = ctx.createLinearGradient(0, gy - 4, 0, VIEW.h);
  g.addColorStop(0, '#2f2026');
  g.addColorStop(0.16, '#1d1519');
  g.addColorStop(1, '#08070c');
  ctx.fillStyle = g;
  ctx.fillRect(0, gy - 3, VIEW.w, VIEW.h - gy + 3);

  // warm pool of light on the plaza
  const pool = ctx.createRadialGradient(800, gy + 30, 20, 800, gy + 30, 640);
  pool.addColorStop(0, rgba('#ffb26b', 0.22));
  pool.addColorStop(0.45, rgba('#ff8a4a', 0.08));
  pool.addColorStop(1, rgba('#ff7a3a', 0));
  ctx.fillStyle = pool;
  ctx.fillRect(0, gy, VIEW.w, VIEW.h - gy);

  const vpx = 800 - cx * 0.5;
  const vpy = 556;
  ctx.strokeStyle = rgba('#ffd7a8', 0.06);
  ctx.lineWidth = 1.6;
  for (let i = -15; i <= 15; i++) {
    ctx.beginPath();
    ctx.moveTo(vpx + i * 24, vpy);
    ctx.lineTo(vpx + i * 200, VIEW.h);
    ctx.stroke();
  }
  for (let i = 1; i <= 8; i++) {
    const k = i / 8;
    const y = gy + (VIEW.h - gy) * k * k;
    ctx.strokeStyle = rgba('#ffd7a8', 0.04 + (1 - k) * 0.07);
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(VIEW.w, y);
    ctx.stroke();
  }

  // wet reflections of the lanterns
  for (let i = 0; i < 6; i++) {
    const x = -60 + i * 330 - cx * 0.55;
    const rg = ctx.createLinearGradient(x, gy, x, gy + 130);
    rg.addColorStop(0, rgba('#ff9a4a', 0.2));
    rg.addColorStop(1, rgba('#ff9a4a', 0));
    ctx.fillStyle = rg;
    ctx.beginPath();
    ctx.ellipse(x, gy + 56, 24, 56, 0, 0, TAU);
    ctx.fill();
  }

  // front edge shadow
  const fd = ctx.createLinearGradient(0, VIEW.h - 100, 0, VIEW.h);
  fd.addColorStop(0, rgba('#04040a', 0));
  fd.addColorStop(1, rgba('#04040a', 0.88));
  ctx.fillStyle = fd;
  ctx.fillRect(0, VIEW.h - 100, VIEW.w, 100);
}

function drawFog(ctx, t) {
  for (let i = 0; i < 3; i++) {
    const y = 620 + i * 52;
    const x = Math.sin(t * 0.22 + i * 1.7) * 100;
    const g = ctx.createLinearGradient(0, y, 0, y + 76);
    g.addColorStop(0, rgba('#c79ae0', 0));
    g.addColorStop(0.5, rgba('#c79ae0', 0.055));
    g.addColorStop(1, rgba('#c79ae0', 0));
    ctx.fillStyle = g;
    ctx.fillRect(x - 140, y, VIEW.w + 280, 76);
  }
}

function drawPetals(ctx, cx, t, dt) {
  for (const p of PETALS) {
    p.y += p.vy * dt;
    p.x += p.vx * dt;
    p.a += p.spin * dt;
    if (p.y > 950) {
      p.y = -30;
      p.x = Math.random() * 1600;
    }
    if (p.x < -50) p.x = 1650;
    ctx.save();
    ctx.translate(p.x - cx * 0.95, p.y);
    ctx.rotate(p.a);
    ctx.fillStyle = rgba('#ffc0d4', p.o);
    ctx.beginPath();
    ctx.ellipse(0, 0, p.s, p.s * 0.52, 0, 0, TAU);
    ctx.fill();
    ctx.restore();
  }
}

function blossom(ctx, x, y, r, seed) {
  const rnd = seeded(seed);
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * TAU;
    ctx.beginPath();
    ctx.ellipse(x + Math.cos(a) * r * 0.7, y + Math.sin(a) * r * 0.7, r * 0.55, r * 0.42, a, 0, TAU);
    ctx.fillStyle = rgba('#ffb8cd', 0.55 + rnd() * 0.3);
    ctx.fill();
  }
  ctx.beginPath();
  ctx.arc(x, y, r * 0.28, 0, TAU);
  ctx.fillStyle = rgba('#ffe4ee', 0.9);
  ctx.fill();
}

function drawForeground(ctx, t) {
  ctx.save();
  ctx.strokeStyle = '#08060d';
  ctx.lineCap = 'round';

  const branch = (x0, y0, x1, y1, x2, y2, w) => {
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.quadraticCurveTo(x1, y1, x2, y2);
    ctx.lineWidth = w;
    ctx.stroke();
  };

  // upper-left branch
  branch(-60, 20, 120, 110, 330, 86, 17);
  branch(150, 96, 250, 40, 360, 16, 10);
  branch(250, 78, 300, 150, 250, 214, 7);
  branch(-30, 78, 40, 130, 120, 128, 6);

  // upper-right branch
  branch(1680, 8, 1500, 96, 1290, 62, 15);
  branch(1470, 84, 1380, 26, 1270, -10, 8);
  branch(1400, 70, 1350, 140, 1400, 200, 6);

  const buds = [
    [92, 108, 9], [150, 90, 7], [232, 96, 8], [300, 44, 9], [338, 22, 7],
    [268, 160, 7], [252, 208, 8], [352, 92, 6], [46, 122, 6],
    [1450, 88, 8], [1388, 40, 7], [1306, 62, 9], [1360, 150, 7], [1400, 196, 6],
  ];
  for (const [x, y, r] of buds) blossom(ctx, x, y, r, x + y);

  ctx.restore();
}

function drawVignette(ctx) {
  const g = ctx.createRadialGradient(800, 480, 330, 800, 480, 1010);
  g.addColorStop(0, 'rgba(0,0,0,0)');
  g.addColorStop(0.68, 'rgba(0,0,0,0.26)');
  g.addColorStop(1, 'rgba(0,0,0,0.82)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, VIEW.w, VIEW.h);

  const top = ctx.createLinearGradient(0, 0, 0, 160);
  top.addColorStop(0, 'rgba(4,4,12,0.55)');
  top.addColorStop(1, 'rgba(4,4,12,0)');
  ctx.fillStyle = top;
  ctx.fillRect(0, 0, VIEW.w, 160);
}
