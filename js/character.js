import { TAU, adjust, rgba, clamp, mixHex } from './util.js';

// Every character is drawn from the same skeleton, so all four share
// believable proportions while the palettes, robes and hair set them apart.

function tintPalette(pal, tint) {
  const out = {};
  for (const key of Object.keys(pal)) out[key] = mixHex(pal[key], tint, 0.72);
  return out;
}

function limbPath(ctx, a, b, ra, rb) {
  const ang = Math.atan2(b[1] - a[1], b[0] - a[0]);
  const nx = -Math.sin(ang);
  const ny = Math.cos(ang);
  ctx.beginPath();
  ctx.moveTo(a[0] + nx * ra, a[1] + ny * ra);
  ctx.lineTo(b[0] + nx * rb, b[1] + ny * rb);
  ctx.arc(b[0], b[1], rb, ang + Math.PI / 2, ang - Math.PI / 2, true);
  ctx.lineTo(a[0] - nx * ra, a[1] - ny * ra);
  ctx.arc(a[0], a[1], ra, ang - Math.PI / 2, ang + Math.PI / 2, true);
  ctx.closePath();
}

function limb(ctx, a, b, ra, rb, hex, dim = 1, outline = true) {
  const ang = Math.atan2(b[1] - a[1], b[0] - a[0]);
  const nx = -Math.sin(ang);
  const ny = Math.cos(ang);
  // flat base tone
  limbPath(ctx, a, b, ra, rb);
  ctx.fillStyle = adjust(hex, 1.04 * dim);
  ctx.fill();

  // hard-edged cel shadows on the side away from the moon
  ctx.save();
  limbPath(ctx, a, b, ra, rb);
  ctx.clip();
  ctx.beginPath();
  ctx.moveTo(a[0] + nx * ra * 0.06, a[1] + ny * ra * 0.06);
  ctx.lineTo(a[0] + nx * ra * 2, a[1] + ny * ra * 2);
  ctx.lineTo(b[0] + nx * rb * 2, b[1] + ny * rb * 2);
  ctx.lineTo(b[0] + nx * rb * 0.06, b[1] + ny * rb * 0.06);
  ctx.closePath();
  ctx.fillStyle = rgba('#0b0b16', 0.3 * dim);
  ctx.fill();

  ctx.beginPath();
  ctx.moveTo(a[0] + nx * ra * 0.46, a[1] + ny * ra * 0.46);
  ctx.lineTo(a[0] + nx * ra * 2, a[1] + ny * ra * 2);
  ctx.lineTo(b[0] + nx * rb * 2, b[1] + ny * rb * 2);
  ctx.lineTo(b[0] + nx * rb * 0.46, b[1] + ny * rb * 0.46);
  ctx.closePath();
  ctx.fillStyle = rgba('#0b0b16', 0.24 * dim);
  ctx.fill();
  ctx.restore();

  // warm rim light along the lit edge
  ctx.beginPath();
  ctx.moveTo(a[0] - nx * ra * 0.66, a[1] - ny * ra * 0.66);
  ctx.lineTo(b[0] - nx * rb * 0.66, b[1] - ny * rb * 0.66);
  ctx.strokeStyle = rgba('#fff1d6', 0.3 * dim);
  ctx.lineWidth = Math.max(2, ra * 0.32);
  ctx.lineCap = 'round';
  ctx.stroke();

  if (outline) {
    limbPath(ctx, a, b, ra, rb);
    ctx.strokeStyle = rgba('#06060e', 0.82);
    ctx.lineWidth = 3;
    ctx.lineJoin = 'round';
    ctx.stroke();
  }
}

function smoothClosed(ctx, pts) {
  const n = pts.length;
  const mid = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
  const m0 = mid(pts[n - 1], pts[0]);
  ctx.beginPath();
  ctx.moveTo(m0[0], m0[1]);
  for (let i = 0; i < n; i++) {
    const p = pts[i];
    const q = pts[(i + 1) % n];
    const m = mid(p, q);
    ctx.quadraticCurveTo(p[0], p[1], m[0], m[1]);
  }
  ctx.closePath();
}

function at(hip, f, u, w, h) {
  return [hip[0] + f[0] * w + u[0] * h, hip[1] + f[1] * w + u[1] * h];
}

function drawShoe(ctx, foot, P, look, dim, back) {
  ctx.save();
  ctx.translate(foot[0], foot[1]);
  ctx.rotate(-0.05);
  const g = ctx.createLinearGradient(0, 18, 0, 0);
  g.addColorStop(0, adjust(P.shoe, 1.75 * dim));
  g.addColorStop(0.5, adjust(P.shoe, 1.05 * dim));
  g.addColorStop(1, adjust(P.shoe, 0.6 * dim));
  ctx.beginPath();
  ctx.moveTo(-15, 1);
  ctx.quadraticCurveTo(-20, 13, -6, 16);
  ctx.lineTo(7, 17);
  ctx.quadraticCurveTo(23, 15, 27, 6);
  ctx.quadraticCurveTo(25, 1.5, 15, 1);
  ctx.closePath();
  ctx.fillStyle = g;
  ctx.fill();
  ctx.strokeStyle = rgba('#06060e', 0.85);
  ctx.lineWidth = 3;
  ctx.stroke();

  // sole
  ctx.beginPath();
  ctx.moveTo(-15, 2.2);
  ctx.quadraticCurveTo(4, -0.6, 26, 4);
  ctx.strokeStyle = rgba('#0b0c14', 0.75);
  ctx.lineWidth = 3.4;
  ctx.stroke();

  // toe highlight
  ctx.beginPath();
  ctx.moveTo(2, 14);
  ctx.quadraticCurveTo(16, 14, 23, 8);
  ctx.strokeStyle = rgba('#ffffff', 0.24 * dim);
  ctx.lineWidth = 2.4;
  ctx.lineCap = 'round';
  ctx.stroke();
  ctx.restore();
}

function drawLeg(ctx, hip, knee, foot, P, look, back, t) {
  const dim = back ? 0.72 : 1;
  const bare = look.robe === 'qipao';
  const cloth = bare ? P.skin : P.pants || P.clothDark;
  const w = bare ? 15 : look.robe === 'monk' ? 23 : 19;

  limb(ctx, hip, knee, w * 1.12, w * 0.8, cloth, dim);
  limb(ctx, knee, foot, w * 0.8, w * 0.4, cloth, dim);

  // knee crease
  ctx.beginPath();
  ctx.arc(knee[0], knee[1], w * 0.42, -0.4, 0.5);
  ctx.strokeStyle = rgba('#ffffff', 0.1 * dim);
  ctx.lineWidth = 2;
  ctx.stroke();

  if (bare) {
    const mx = knee[0] + (foot[0] - knee[0]) * 0.74;
    const my = knee[1] + (foot[1] - knee[1]) * 0.74;
    ctx.beginPath();
    ctx.arc(mx, my, w * 0.68, 0, TAU);
    ctx.strokeStyle = rgba(P.trim, 0.9 * dim);
    ctx.lineWidth = 4;
    ctx.stroke();
  }
  drawShoe(ctx, foot, P, look, dim, back);
}

function drawArm(ctx, sh, el, hand, P, look, back, t) {
  const dim = back ? 0.74 : 1;
  const suit = look.robe === 'suit';
  limb(ctx, sh, el, 14, 11.5, suit ? P.clothDark : P.cloth, dim);
  limb(ctx, el, hand, 10.6, 6.6, suit ? P.clothDark : P.skin, dim);

  // cuff
  const cx = el[0];
  const cy = el[1];
  ctx.beginPath();
  ctx.arc(cx, cy, 13, 0, TAU);
  ctx.fillStyle = adjust(suit ? P.trim : P.cloth, 0.86 * dim);
  ctx.globalAlpha = 0.55;
  ctx.fill();
  ctx.globalAlpha = 1;

  // fist / glove
  const fistHex = suit ? P.trim : P.skin;
  const g = ctx.createRadialGradient(hand[0] - 4, hand[1] + 5, 1, hand[0], hand[1], 15);
  g.addColorStop(0, adjust(fistHex, 1.2 * dim));
  g.addColorStop(0.7, adjust(fistHex, 0.98 * dim));
  g.addColorStop(1, adjust(suit ? P.trimDark : P.skinDark, 0.9 * dim));
  ctx.beginPath();
  ctx.ellipse(hand[0] + 1, hand[1], 12.5, 11, -0.18, 0, TAU);
  ctx.fillStyle = g;
  ctx.fill();
  ctx.strokeStyle = rgba('#06060e', 0.8);
  ctx.lineWidth = 2.6;
  ctx.stroke();

  // knuckles + thumb
  ctx.beginPath();
  ctx.arc(hand[0] + 5, hand[1] + 1, 6, -1.0, 1.2);
  ctx.strokeStyle = rgba('#ffffff', 0.26 * dim);
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.beginPath();
  ctx.ellipse(hand[0] - 4, hand[1] - 5, 4.5, 3.4, 0.5, 0, TAU);
  ctx.fillStyle = adjust(suit ? P.trimDark : P.skinDark, 1.05 * dim);
  ctx.fill();
}

export function drawFighterBody(ctx, char, j, opts = {}) {
  const { facing = 1, t = 0, tint = null, aura = false, scale = 1, alpha = 1 } = opts;
  const P = tint ? tintPalette(char.pal, tint) : char.pal;
  const look = char.look || {};
  const bs = (char.bodyScale || 1) * scale;

  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.scale(facing * bs, bs);

  if (aura && !tint) {
    const pulse = 0.55 + Math.sin(t * 9) * 0.18;
    const g = ctx.createRadialGradient(0, 190, 20, 0, 190, 230);
    g.addColorStop(0, rgba(P.aura, 0.34 * pulse));
    g.addColorStop(0.55, rgba(P.aura, 0.12 * pulse));
    g.addColorStop(1, rgba(P.aura, 0));
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.ellipse(0, 190, 170, 260, 0, 0, TAU);
    ctx.fill();
  }

  drawSkirt(ctx, P, look, j, t);
  drawLeg(ctx, j.hipB, j.kneeB, j.footB, P, look, true, t);
  drawArm(ctx, j.shoulderB, j.elbowB, j.handB, P, look, true, t);
  drawTorso(ctx, P, look, j, t);
  drawHead(ctx, P, look, j, t, opts);
  drawLeg(ctx, j.hipF, j.kneeF, j.footF, P, look, false, t);
  if (look.robe === 'qipao') drawQipaoSkirt(ctx, P, look, j, t);
  drawArm(ctx, j.shoulderF, j.elbowF, j.handF, P, look, false, t);

  ctx.restore();
}

function drawQipaoSkirt(ctx, P, look, j, t) {
  const { hip, f, u } = j;
  const flap = Math.sin(t * 3.2) * 3;
  const pts = [
    at(hip, f, u, -27, 14),
    at(hip, f, u, -37, -28),
    at(hip, f, u, -27, -74),
    at(hip, f, u, 27, -68 + flap),
    at(hip, f, u, 35, -26),
    at(hip, f, u, 28, 14),
  ];
  const g = ctx.createLinearGradient(pts[0][0], pts[0][1], pts[4][0], pts[4][1]);
  g.addColorStop(0, adjust(P.cloth, 0.55));
  g.addColorStop(0.5, P.cloth);
  g.addColorStop(1, adjust(P.cloth, 1.12));
  smoothClosed(ctx, pts);
  ctx.fillStyle = g;
  ctx.fill();
  ctx.strokeStyle = rgba('#05060b', 0.4);
  ctx.lineWidth = 2;
  ctx.stroke();

  // gold hem and the side slit
  ctx.beginPath();
  ctx.moveTo(at(hip, f, u, -27, -74)[0], at(hip, f, u, -27, -74)[1]);
  ctx.quadraticCurveTo(at(hip, f, u, 0, -64)[0], at(hip, f, u, 0, -64)[1], at(hip, f, u, 27, -68 + flap)[0], at(hip, f, u, 27, -68 + flap)[1]);
  ctx.strokeStyle = rgba(P.trim, 0.85);
  ctx.lineWidth = 4;
  ctx.stroke();

  ctx.beginPath();
  const s0 = at(hip, f, u, 24, -8);
  const s1 = at(hip, f, u, 26, -58);
  ctx.moveTo(s0[0], s0[1]);
  ctx.lineTo(s1[0], s1[1]);
  ctx.strokeStyle = 'rgba(0,0,0,0.25)';
  ctx.lineWidth = 2.4;
  ctx.stroke();
}

function drawSkirt(ctx, P, look, j, t) {
  if (look.robe !== 'gi' && look.robe !== 'monk') return;
  const { hip, f, u } = j;
  const len = look.robe === 'monk' ? 104 : 86;
  const flap = Math.sin(t * 4) * 4;
  const pts = [
    at(hip, f, u, -30, 6),
    at(hip, f, u, -34, -len * 0.45),
    at(hip, f, u, -22, -len),
    at(hip, f, u, 14, -len + flap),
    at(hip, f, u, 34, -len * 0.4),
    at(hip, f, u, 30, 6),
  ];
  const base = look.robe === 'monk' ? P.clothDark : P.cloth;
  const g = ctx.createLinearGradient(pts[0][0], pts[0][1], pts[5][0], pts[5][1]);
  g.addColorStop(0, adjust(base, 0.5));
  g.addColorStop(0.6, adjust(base, 0.86));
  g.addColorStop(1, adjust(base, 1.08));
  smoothClosed(ctx, pts);
  ctx.fillStyle = g;
  ctx.fill();
  ctx.strokeStyle = rgba('#05060b', 0.45);
  ctx.lineWidth = 2.2;
  ctx.stroke();

  // hem
  ctx.beginPath();
  const h0 = at(hip, f, u, -22, -len);
  const h1 = at(hip, f, u, 14, -len + flap);
  ctx.moveTo(h0[0], h0[1]);
  ctx.quadraticCurveTo((h0[0] + h1[0]) / 2, (h0[1] + h1[1]) / 2 - 6, h1[0], h1[1]);
  ctx.strokeStyle = rgba(P.trim, 0.55);
  ctx.lineWidth = 3;
  ctx.stroke();
}

function drawTorso(ctx, P, look, j, t) {
  const { hip, f, u } = j;
  const b0 = at(hip, f, u, -25, 1);
  const b1 = at(hip, f, u, -19, 50);
  const b2 = at(hip, f, u, -33, 90);
  const b3 = at(hip, f, u, -31, 108);
  const top = at(hip, f, u, 1, 118);
  const f3 = at(hip, f, u, 31, 108);
  const f2 = at(hip, f, u, 37, 90);
  const f1 = at(hip, f, u, 21, 50);
  const f0 = at(hip, f, u, 26, 1);
  const shape = [b0, b1, b2, b3, top, f3, f2, f1, f0];

  const g = ctx.createLinearGradient(b0[0], b0[1], f0[0], f0[1]);
  g.addColorStop(0, adjust(P.cloth, 0.48));
  g.addColorStop(0.33, adjust(P.cloth, 0.84));
  g.addColorStop(0.7, P.cloth);
  g.addColorStop(1, adjust(P.cloth, 1.2));
  smoothClosed(ctx, shape);
  ctx.fillStyle = g;
  ctx.fill();
  ctx.strokeStyle = rgba('#06060e', 0.8);
  ctx.lineWidth = 3.2;
  ctx.lineJoin = 'round';
  ctx.stroke();

  ctx.save();
  smoothClosed(ctx, shape);
  ctx.clip();

  // form light on the chest
  const lx = (f2[0] + f3[0]) / 2;
  const ly = (f2[1] + f3[1]) / 2;
  const lg = ctx.createRadialGradient(lx, ly, 2, lx, ly, 96);
  lg.addColorStop(0, rgba(P.clothLight || '#ffffff', 0.42));
  lg.addColorStop(0.55, rgba(P.clothLight || '#ffffff', 0.1));
  lg.addColorStop(1, rgba(P.clothLight || '#ffffff', 0));
  smoothClosed(ctx, shape);
  ctx.fillStyle = lg;
  ctx.fill();

  // shadow down the back edge
  const sg = ctx.createLinearGradient(b0[0], b0[1], f0[0], f0[1]);
  sg.addColorStop(0, 'rgba(0,0,0,0.32)');
  sg.addColorStop(0.38, 'rgba(0,0,0,0.05)');
  sg.addColorStop(1, 'rgba(0,0,0,0)');
  smoothClosed(ctx, shape);
  ctx.fillStyle = sg;
  ctx.fill();

  // chest / abdomen shading
  ctx.strokeStyle = rgba('#14141e', 0.2);
  ctx.lineWidth = 3;
  const c0 = at(hip, f, u, -14, 88);
  const c1 = at(hip, f, u, 6, 96);
  const c2 = at(hip, f, u, 28, 84);
  ctx.beginPath();
  ctx.moveTo(c0[0], c0[1]);
  ctx.quadraticCurveTo(c1[0], c1[1], c2[0], c2[1]);
  ctx.stroke();
  ctx.beginPath();
  const a0 = at(hip, f, u, 2, 78);
  const a1 = at(hip, f, u, 22, 70);
  ctx.moveTo(a0[0], a0[1]);
  ctx.lineTo(a1[0], a1[1]);
  ctx.strokeStyle = rgba('#14141e', 0.13);
  ctx.lineWidth = 2.4;
  ctx.stroke();

  // cloth folds
  ctx.strokeStyle = rgba('#14141e', 0.15);
  ctx.lineWidth = 2.6;
  for (const seg of [
    [-12, 100, -4, 62, 10, 34],
    [16, 98, 13, 62, 17, 30],
  ]) {
    const p0 = at(hip, f, u, seg[0], seg[1]);
    const p1 = at(hip, f, u, seg[2], seg[3]);
    const p2 = at(hip, f, u, seg[4], seg[5]);
    ctx.beginPath();
    ctx.moveTo(p0[0], p0[1]);
    ctx.quadraticCurveTo(p1[0], p1[1], p2[0], p2[1]);
    ctx.stroke();
  }
  ctx.restore();

  if (look.robe === 'gi') {
    // dark V at the throat
    ctx.beginPath();
    const v0 = at(hip, f, u, -17, 114);
    const v1 = at(hip, f, u, 17, 114);
    const v2 = at(hip, f, u, 0, 80);
    ctx.moveTo(v0[0], v0[1]);
    ctx.lineTo(v2[0], v2[1]);
    ctx.lineTo(v1[0], v1[1]);
    ctx.closePath();
    ctx.fillStyle = 'rgba(0,0,0,0.34)';
    ctx.fill();

    // crossed lapels
    ctx.beginPath();
    const p = [at(hip, f, u, -10, 116), at(hip, f, u, 17, 116), at(hip, f, u, 11, 44), at(hip, f, u, 1, 44)];
    ctx.moveTo(p[0][0], p[0][1]);
    ctx.lineTo(p[1][0], p[1][1]);
    ctx.lineTo(p[2][0], p[2][1]);
    ctx.lineTo(p[3][0], p[3][1]);
    ctx.closePath();
    const lg2 = ctx.createLinearGradient(p[0][0], p[0][1], p[3][0], p[3][1]);
    lg2.addColorStop(0, adjust(P.cloth, 1.18));
    lg2.addColorStop(1, adjust(P.cloth, 0.88));
    ctx.fillStyle = lg2;
    ctx.fill();
    ctx.strokeStyle = rgba(P.trim, 0.6);
    ctx.lineWidth = 2.2;
    ctx.stroke();
  } else if (look.robe === 'suit') {
    // tactical straps
    ctx.beginPath();
    const p = [at(hip, f, u, -26, 104), at(hip, f, u, 28, 78), at(hip, f, u, 30, 92), at(hip, f, u, -22, 118)];
    ctx.moveTo(p[0][0], p[0][1]);
    for (let i = 1; i < p.length; i++) ctx.lineTo(p[i][0], p[i][1]);
    ctx.closePath();
    ctx.fillStyle = rgba(P.clothDark, 0.9);
    ctx.fill();
    ctx.strokeStyle = rgba(P.trim, 0.5);
    ctx.lineWidth = 1.6;
    ctx.stroke();
  } else if (look.robe === 'monk') {
    // one-shoulder robe
    ctx.beginPath();
    const p = [at(hip, f, u, -30, 112), at(hip, f, u, 6, 122), at(hip, f, u, 30, 96), at(hip, f, u, 6, 100)];
    ctx.moveTo(p[0][0], p[0][1]);
    for (let i = 1; i < p.length; i++) ctx.lineTo(p[i][0], p[i][1]);
    ctx.closePath();
    ctx.fillStyle = rgba(P.clothLight || '#ffffff', 0.35);
    ctx.fill();
    // beads across the chest
    for (let i = 0; i < 7; i++) {
      const q = at(hip, f, u, -18 + i * 8, 96 - Math.sin((i / 6) * Math.PI) * 16);
      ctx.beginPath();
      ctx.arc(q[0], q[1], 4.6, 0, TAU);
      ctx.fillStyle = adjust(P.trim, 0.85);
      ctx.fill();
      ctx.strokeStyle = rgba('#000000', 0.35);
      ctx.lineWidth = 1;
      ctx.stroke();
    }
  } else if (look.robe === 'qipao') {
    // gold placket + collar
    ctx.beginPath();
    const p = [at(hip, f, u, 4, 118), at(hip, f, u, 12, 118), at(hip, f, u, 16, 30), at(hip, f, u, 8, 30)];
    ctx.moveTo(p[0][0], p[0][1]);
    ctx.lineTo(p[1][0], p[1][1]);
    ctx.lineTo(p[2][0], p[2][1]);
    ctx.lineTo(p[3][0], p[3][1]);
    ctx.closePath();
    ctx.fillStyle = rgba(P.trim, 0.85);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(at(hip, f, u, 9, 20)[0], at(hip, f, u, 9, 20)[1], 5, 0, TAU);
    ctx.fillStyle = rgba(P.clothLight || '#ffffff', 0.9);
    ctx.fill();
  }

  // belt / sash
  const belt = [at(hip, f, u, -28, 32), at(hip, f, u, 29, 32), at(hip, f, u, 29, 50), at(hip, f, u, -28, 50)];
  const bg = ctx.createLinearGradient(belt[0][0], belt[0][1], belt[1][0], belt[1][1]);
  bg.addColorStop(0, adjust(P.trimDark, 0.9));
  bg.addColorStop(0.4, P.trim);
  bg.addColorStop(1, adjust(P.trim, 1.1));
  ctx.beginPath();
  ctx.moveTo(belt[0][0], belt[0][1]);
  for (let i = 1; i < belt.length; i++) ctx.lineTo(belt[i][0], belt[i][1]);
  ctx.closePath();
  ctx.fillStyle = bg;
  ctx.fill();
  ctx.strokeStyle = rgba('#05060b', 0.35);
  ctx.lineWidth = 1.4;
  ctx.stroke();

  // knot + hanging ends
  const knot = at(hip, f, u, 14, 40);
  ctx.beginPath();
  ctx.arc(knot[0], knot[1], 9, 0, TAU);
  ctx.fillStyle = adjust(P.trim, 1.05);
  ctx.fill();
  const t0 = at(hip, f, u, 18, 34);
  const t1 = at(hip, f, u, 26, 2 + Math.sin(t * 3) * 3);
  const t2 = at(hip, f, u, 8, 6 + Math.cos(t * 3) * 3);
  ctx.beginPath();
  ctx.moveTo(t0[0], t0[1]);
  ctx.quadraticCurveTo(t1[0], t1[1], t2[0], t2[1]);
  ctx.lineTo(t0[0], t0[1]);
  ctx.fillStyle = rgba(P.trim, 0.85);
  ctx.fill();
}

function drawHairBack(ctx, P, look, t) {
  const style = look.hair;
  if (style === 'buns') {
    ctx.beginPath();
    ctx.ellipse(-11, 2, 25, 28, 0, 0, TAU);
    ctx.fillStyle = adjust(P.hair, 0.85);
    ctx.fill();
    const buns = [[-18, 26, 11], [-34, 10, 9]];
    for (const [bx, by, br] of buns) {
      const g = ctx.createRadialGradient(bx + 3, by + 4, 1, bx, by, br);
      g.addColorStop(0, adjust(P.hair, 1.5));
      g.addColorStop(1, P.hair);
      ctx.beginPath();
      ctx.arc(bx, by, br, 0, TAU);
      ctx.fillStyle = g;
      ctx.fill();
    }
  } else if (style === 'mask') {
    ctx.beginPath();
    ctx.ellipse(-3, 0, 25, 29, 0, 0, TAU);
    ctx.fillStyle = P.hair;
    ctx.fill();
  } else if (style === 'spiky') {
    ctx.beginPath();
    ctx.ellipse(-14, 3, 17, 21, 0, 0, TAU);
    ctx.fillStyle = adjust(P.hair, 0.9);
    ctx.fill();
  }
}

function drawFace(ctx, P) {
  // brow
  ctx.beginPath();
  ctx.moveTo(5, 11);
  ctx.quadraticCurveTo(12, 14, 19, 12);
  ctx.strokeStyle = adjust(P.hair, 1.15);
  ctx.lineWidth = 3;
  ctx.lineCap = 'round';
  ctx.stroke();

  // eye
  ctx.beginPath();
  ctx.ellipse(13.5, 4, 5.2, 3.6, -0.12, 0, TAU);
  ctx.fillStyle = '#f7f4f0';
  ctx.fill();
  ctx.beginPath();
  ctx.arc(15, 3.6, 2.4, 0, TAU);
  ctx.fillStyle = P.eye;
  ctx.fill();
  ctx.beginPath();
  ctx.arc(16, 4.4, 0.9, 0, TAU);
  ctx.fillStyle = rgba('#ffffff', 0.9);
  ctx.fill();

  // nose + jaw
  ctx.beginPath();
  ctx.moveTo(21, 1);
  ctx.quadraticCurveTo(24, -3, 20, -5);
  ctx.strokeStyle = rgba(P.skinDark, 0.85);
  ctx.lineWidth = 1.8;
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(12, -11);
  ctx.quadraticCurveTo(17, -12, 20, -10);
  ctx.strokeStyle = rgba(P.skinDark, 0.95);
  ctx.lineWidth = 2;
  ctx.stroke();
}

function drawHairFront(ctx, P, look, t) {
  const style = look.hair;
  if (style === 'spiky') {
    const pts = [];
    const start = Math.PI * 1.02;
    const end = Math.PI * 0.02;
    const n = 9;
    for (let i = 0; i <= n; i++) {
      const a = start + (end - start) * (i / n);
      const r = i % 2 === 0 ? 1.03 : 1.4;
      pts.push([Math.cos(a) * 23 * r, Math.sin(a) * 27 * r + 2]);
    }
    pts.push([21, 12], [7, 20], [-11, 19], [-24, 2]);
    const g = ctx.createLinearGradient(-20, 30, 10, 6);
    g.addColorStop(0, adjust(P.hair, 1.5));
    g.addColorStop(0.5, P.hair);
    g.addColorStop(1, adjust(P.hair, 0.8));
    ctx.beginPath();
    ctx.moveTo(pts[0][0], pts[0][1]);
    for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
    ctx.closePath();
    ctx.fillStyle = g;
    ctx.fill();
    ctx.strokeStyle = rgba('#05060b', 0.35);
    ctx.lineWidth = 1.4;
    ctx.stroke();
    // sheen
    ctx.beginPath();
    ctx.moveTo(-16, 20);
    ctx.quadraticCurveTo(-2, 30, 12, 20);
    ctx.strokeStyle = rgba('#ffffff', 0.16);
    ctx.lineWidth = 3;
    ctx.stroke();
  } else if (style === 'mask') {
    ctx.beginPath();
    ctx.ellipse(-1, 2, 24, 29, 0, 0, TAU);
    ctx.fillStyle = P.hair;
    ctx.fill();
    ctx.save();
    ctx.beginPath();
    ctx.ellipse(-1, 2, 24, 29, 0, 0, TAU);
    ctx.clip();
    ctx.fillStyle = rgba(P.skin, 0.96);
    ctx.fillRect(-11, -2, 38, 11);
    ctx.restore();
    // eyes
    ctx.beginPath();
    ctx.ellipse(12, 3, 5, 3.2, 0, 0, TAU);
    ctx.fillStyle = '#0a0d14';
    ctx.fill();
    ctx.beginPath();
    ctx.arc(13.5, 3, 2.4, 0, TAU);
    ctx.fillStyle = P.eye;
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(5, 10);
    ctx.quadraticCurveTo(12, 12, 19, 10);
    ctx.strokeStyle = rgba(P.trim, 0.9);
    ctx.lineWidth = 2.2;
    ctx.stroke();
    // hood crease
    ctx.beginPath();
    ctx.moveTo(-8, 24);
    ctx.quadraticCurveTo(6, 30, 18, 18);
    ctx.strokeStyle = rgba('#ffffff', 0.1);
    ctx.lineWidth = 2;
    ctx.stroke();
  } else if (style === 'buns') {
    const g = ctx.createLinearGradient(-18, 28, 12, 8);
    g.addColorStop(0, adjust(P.hair, 1.4));
    g.addColorStop(1, P.hair);
    ctx.beginPath();
    ctx.moveTo(-24, 6);
    ctx.quadraticCurveTo(-22, 28, -4, 27);
    ctx.quadraticCurveTo(14, 27, 20, 15);
    ctx.quadraticCurveTo(4, 21, -12, 13);
    ctx.quadraticCurveTo(-18, 10, -24, 6);
    ctx.closePath();
    ctx.fillStyle = g;
    ctx.fill();
  } else {
    // bald with a topknot
    ctx.beginPath();
    ctx.ellipse(-4, 28, 9, 7, 0.2, 0, TAU);
    ctx.fillStyle = adjust(P.hair, 1.2);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(-18, 22);
    ctx.quadraticCurveTo(-2, 34, 14, 22);
    ctx.strokeStyle = rgba(P.trim, 0.9);
    ctx.lineWidth = 2.4;
    ctx.stroke();
    ctx.beginPath();
    ctx.ellipse(8, 16, 7, 10, -0.4, 0, TAU);
    ctx.fillStyle = rgba('#ffffff', 0.14);
    ctx.fill();
  }
}

function drawAccessory(ctx, P, look, t) {
  if (look.accessory === 'ribbon') {
    ctx.save();
    ctx.beginPath();
    ctx.ellipse(0, 0, 22.5, 27, 0, 0, TAU);
    ctx.clip();
    const g = ctx.createLinearGradient(0, 18, 0, 8);
    g.addColorStop(0, adjust(P.trim, 1.15));
    g.addColorStop(1, adjust(P.trimDark, 0.95));
    ctx.fillStyle = g;
    ctx.fillRect(-25, 9, 50, 11);
    ctx.restore();
    for (let i = 0; i < 2; i++) {
      const wob = Math.sin(t * 5.5 + i * 1.7) * 9;
      ctx.beginPath();
      ctx.moveTo(-18, 15 - i * 4);
      ctx.quadraticCurveTo(-46, 8 + wob, -80 - i * 8, -8 + wob * 1.5);
      ctx.strokeStyle = rgba(P.trim, 0.9 - i * 0.2);
      ctx.lineWidth = 8 - i * 2.5;
      ctx.lineCap = 'round';
      ctx.stroke();
    }
  } else if (look.accessory === 'scarf') {
    const wob = Math.sin(t * 4) * 10;
    ctx.beginPath();
    ctx.moveTo(2, -20);
    ctx.quadraticCurveTo(-34, -4 + wob * 0.4, -76, -26 + wob);
    ctx.strokeStyle = rgba(P.trim, 0.95);
    ctx.lineWidth = 13;
    ctx.lineCap = 'round';
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(-30, -10 + wob * 0.4);
    ctx.quadraticCurveTo(-58, -30 + wob, -88, -46 + wob * 1.2);
    ctx.strokeStyle = rgba(P.trimDark, 0.9);
    ctx.lineWidth = 8;
    ctx.stroke();
  } else if (look.accessory === 'tails') {
    for (let i = 0; i < 2; i++) {
      const wob = Math.sin(t * 3.4 + i * 1.2) * 7;
      ctx.beginPath();
      ctx.moveTo(-13 - i * 7, 20);
      ctx.quadraticCurveTo(-36 - i * 9, -6 + wob, -50 - i * 12, -56 + wob);
      ctx.strokeStyle = rgba(P.hair, 0.95 - i * 0.15);
      ctx.lineWidth = 10 - i * 3.5;
      ctx.lineCap = 'round';
      ctx.stroke();
    }
  }
}

function drawHead(ctx, P, look, j, t, opts) {
  const h = j.head;
  const tilt = (j.lean - 0.14) * 0.5;
  ctx.save();
  ctx.translate(h[0], h[1]);
  ctx.rotate(tilt);
  ctx.scale(1.1, 1.1);

  limb(ctx, [4, -40], [6, -12], 14, 15.5, P.skin, 0.88);
  drawHairBack(ctx, P, look, t);

  ctx.beginPath();
  ctx.ellipse(-11, -3, 6.4, 9, 0.25, 0, TAU);
  ctx.fillStyle = adjust(P.skin, 0.86);
  ctx.fill();

  const g = ctx.createRadialGradient(7, 9, 2, 0, 0, 34);
  g.addColorStop(0, adjust(P.skin, 1.16));
  g.addColorStop(0.62, P.skin);
  g.addColorStop(1, adjust(P.skin, 0.76));
  ctx.beginPath();
  ctx.ellipse(0, 0, 22.5, 27, 0, 0, TAU);
  ctx.fillStyle = g;
  ctx.fill();
  ctx.strokeStyle = rgba('#06060e', 0.8);
  ctx.lineWidth = 2.8;
  ctx.stroke();

  if (look.hair !== 'mask') drawFace(ctx, P);

  drawHairFront(ctx, P, look, t);
  drawAccessory(ctx, P, look, t);

  if (opts && opts.rim) {
    ctx.beginPath();
    ctx.ellipse(0, 0, 22.5, 27, 0, -1.2, 1.2);
    ctx.strokeStyle = rgba(opts.rim, 0.5);
    ctx.lineWidth = 2.6;
    ctx.stroke();
  }
  ctx.restore();
}
