import { CHARACTERS, VIEW, DIFFICULTIES, MAX_POWER } from './data.js';
import { clamp, lerp, rgba, easeOut, easeOutBack, TAU } from './util.js';
import { resolvePose, idlePose } from './pose.js';
import { drawFighterBody } from './character.js';
import { drawArtPanel, drawArtFace } from './art.js';

const FONT = '"Arial Black", "Segoe UI Black", Impact, system-ui, sans-serif';

export function txt(ctx, str, x, y, o = {}) {
  const {
    size = 32, weight = 900, color = '#ffffff', stroke = null, lw = 6,
    align = 'center', italic = true, alpha = 1, glow = null, spacing = null,
  } = o;
  ctx.save();
  ctx.globalAlpha *= alpha;
  ctx.font = `${italic ? 'italic ' : ''}${weight} ${size}px ${FONT}`;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  if (spacing !== null && 'letterSpacing' in ctx) ctx.letterSpacing = `${spacing}px`;
  if (glow) {
    ctx.shadowColor = glow;
    ctx.shadowBlur = 26;
  }
  if (stroke) {
    ctx.lineJoin = 'round';
    ctx.strokeStyle = stroke;
    ctx.lineWidth = lw;
    ctx.strokeText(str, x, y);
    ctx.shadowBlur = 0;
  }
  ctx.fillStyle = color;
  ctx.fillText(str, x, y);
  ctx.restore();
}

export function drawPortrait(ctx, char, x, y, scale, t, facing = 1, alpha = 1) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, -scale);
  const j = resolvePose(idlePose(t * 0.9 + char.name.length));
  drawFighterBody(ctx, char, j, { facing, t, alpha });
  ctx.restore();
}

// ---------------------------------------------------------------- title ----

export function drawTitle(ctx, game) {
  const t = game.t;
  const cx = 800;

  // flanking fighters — hand-drawn key art once the images are in
  if (!drawArtPanel(ctx, CHARACTERS[0].id, 222, 946, 720, 1, 0.98)) {
    drawPortrait(ctx, CHARACTERS[0], 205, 842, 1.18, t, 1, 0.96);
  }
  if (!drawArtPanel(ctx, CHARACTERS[1].id, 1378, 946, 720, -1, 0.98)) {
    drawPortrait(ctx, CHARACTERS[1], 1395, 842, 1.18, t + 1.4, -1, 0.96);
  }

  ctx.save();
  ctx.translate(cx, 196);
  ctx.rotate(-0.035);

  // slash behind the wordmark
  const slash = ctx.createLinearGradient(-260, -70, 260, 70);
  slash.addColorStop(0, rgba('#ff3b2f', 0));
  slash.addColorStop(0.5, rgba('#ff3b2f', 0.55));
  slash.addColorStop(1, rgba('#ff3b2f', 0));
  ctx.fillStyle = slash;
  ctx.beginPath();
  ctx.moveTo(-330, -18);
  ctx.lineTo(330, -46);
  ctx.lineTo(330, -24);
  ctx.lineTo(-330, 4);
  ctx.closePath();
  ctx.fill();

  txt(ctx, 'KUNGFU', 0, -76, {
    size: 58, color: '#f4f7ff', stroke: '#0a0a14', lw: 12, spacing: 16,
    glow: '#ff5b3a', italic: true,
  });

  const g = ctx.createLinearGradient(0, -56, 0, 62);
  g.addColorStop(0, '#fff6cf');
  g.addColorStop(0.42, '#f7cd63');
  g.addColorStop(0.56, '#e9922f');
  g.addColorStop(1, '#c22d33');

  ctx.font = `italic 900 148px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineJoin = 'round';
  ctx.strokeStyle = '#120811';
  ctx.lineWidth = 18;
  ctx.strokeText('BATTLE', 0, 24);
  ctx.shadowColor = '#ff6a2a';
  ctx.shadowBlur = 44;
  ctx.fillStyle = g;
  ctx.fillText('BATTLE', 0, 24);
  ctx.shadowBlur = 0;

  txt(ctx, 'HD EDITION', 0, 106, {
    size: 19, color: '#ffd9a1', stroke: '#1a0c14', lw: 5, spacing: 10, italic: true,
  });
  ctx.restore();

  txt(ctx, 'A 2D MARTIAL ARTS FIGHTER', cx, 330, {
    size: 17, color: rgba('#ffd9a1', 0.85), spacing: 7, stroke: '#100810', lw: 4,
  });

  const blink = 0.62 + Math.sin(t * 4) * 0.38;
  const bar = ctx.createLinearGradient(cx - 260, 0, cx + 260, 0);
  bar.addColorStop(0, rgba('#ff4b2f', 0));
  bar.addColorStop(0.5, rgba('#ff4b2f', 0.3));
  bar.addColorStop(1, rgba('#ff4b2f', 0));
  ctx.fillStyle = bar;
  ctx.fillRect(cx - 270, 418, 540, 66);

  const touch = !!(game.touch && game.touch.enabled);
  txt(ctx, touch ? 'TAP  TO  START' : 'PRESS  ENTER  TO START', cx, 450, {
    size: 42, color: rgba('#fff6d6', blink), stroke: '#0c0810', lw: 10, spacing: 4, glow: '#ff6a2a',
  });

  txt(ctx, touch
    ? 'PAD  \u00b7  ATTACK  \u00b7  SPECIAL  \u00b7  ULTIMATE'
    : 'C   CHOOSE FIGHTER          V   2 PLAYERS', cx, 516, {
    size: 16, color: rgba('#e6d9ef', 0.92), stroke: '#0c0810', lw: 4, spacing: 4,
  });

  const diff = DIFFICULTIES[game.difficulty];
  txt(ctx, '\u25C0   DIFFICULTY: ' + diff.label + '   \u25B6', cx, 566, {
    size: 18, color: '#dcd6ea', stroke: '#0c0810', lw: 4, spacing: 3,
  });

  controlsPanel(ctx, cx, 700);
}

function controlsPanel(ctx, cx, y) {
  const lines = [
    'MOVE  A  D      JUMP  W      CROUCH  S      GUARD  hold away',
    'JAB  J    LOW KICK  K    STRAIGHT  U    ROUNDHOUSE  I    SWEEP  S + I',
    'CHI BLAST  Q    RISING FIST  S + Q    ULTIMATE  E  (needs a full meter)',
  ];
  ctx.save();
  const g = ctx.createLinearGradient(cx - 460, 0, cx + 460, 0);
  g.addColorStop(0, 'rgba(10,8,16,0)');
  g.addColorStop(0.5, 'rgba(10,8,16,0.62)');
  g.addColorStop(1, 'rgba(10,8,16,0)');
  ctx.fillStyle = g;
  ctx.fillRect(cx - 470, y - 26, 940, 82);
  ctx.restore();

  for (let i = 0; i < lines.length; i++) {
    txt(ctx, lines[i], cx, y + i * 22, {
      size: 14, color: rgba('#c9c2d8', 0.92), spacing: 2.4, stroke: '#08060c', lw: 3,
    });
  }
  txt(ctx, 'P2  arrow keys + Numpad 1 2 4 5 attacks, 7 chi blast, 8 ultimate', cx, y + 82, {
    size: 12, color: rgba('#9d95ae', 0.9), spacing: 2, stroke: '#08060c', lw: 3,
  });
}

// --------------------------------------------------------------- select ----

const CARD_W = 296;
const CARD_H = 396;
const CARD_Y = 234;

export function drawSelect(ctx, game) {
  const t = game.t;
  const sel = game.sel;

  const head = sel.phase === 'p2' ? 'PLAYER 2  \u2014  CHOOSE YOUR FIGHTER' : 'CHOOSE YOUR FIGHTER';
  txt(ctx, head, 800, 96, {
    size: 34, color: '#fff4cf', stroke: '#0d0812', lw: 9, spacing: 4, glow: '#ff6a2a',
  });
  txt(ctx, 'FIRST TO 2 ROUNDS WINS', 800, 140, {
    size: 14, color: rgba('#ffd9a1', 0.9), spacing: 6, stroke: '#0d0812', lw: 3,
  });

  const total = CHARACTERS.length * CARD_W + (CHARACTERS.length - 1) * 28;
  const startX = 800 - total / 2;

  for (let i = 0; i < CHARACTERS.length; i++) {
    const c = CHARACTERS[i];
    const x = startX + i * (CARD_W + 28);
    const hue = c.pal.aura;
    const hover1 = sel.p1 === i;
    const hover2 = game.mode === 'versus' && sel.p2 === i && sel.phase === 'p2';
    const lift = hover1 || hover2 ? -10 : 0;

    ctx.save();
    ctx.translate(x, CARD_Y + lift);

    // card body
    const bg = ctx.createLinearGradient(0, 0, 0, CARD_H);
    bg.addColorStop(0, 'rgba(24,20,34,0.92)');
    bg.addColorStop(0.55, 'rgba(14,12,22,0.94)');
    bg.addColorStop(1, 'rgba(8,7,14,0.96)');
    ctx.fillStyle = bg;
    ctx.beginPath();
    ctx.moveTo(14, 0);
    ctx.lineTo(CARD_W, 0);
    ctx.lineTo(CARD_W - 14, CARD_H);
    ctx.lineTo(0, CARD_H);
    ctx.closePath();
    ctx.fill();

    // aura glow inside
    const ag = ctx.createRadialGradient(CARD_W / 2, CARD_H * 0.6, 10, CARD_W / 2, CARD_H * 0.6, 200);
    ag.addColorStop(0, rgba(hue, 0.22));
    ag.addColorStop(1, rgba(hue, 0));
    ctx.fillStyle = ag;
    ctx.fill();

    // portrait
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(14, 0);
    ctx.lineTo(CARD_W, 0);
    ctx.lineTo(CARD_W - 14, CARD_H - 96);
    ctx.lineTo(0, CARD_H - 96);
    ctx.closePath();
    ctx.clip();
    if (!drawArtPanel(ctx, c.id, CARD_W / 2, CARD_H - 60, 330, 1, 1)) {
      drawPortrait(ctx, c, CARD_W / 2 - 6, CARD_H - 84, 0.72, t * 1.0 + i, c.look.hair === 'buns' ? -1 : 1);
    }
    ctx.restore();

    // name plate
    ctx.fillStyle = 'rgba(6,5,10,0.72)';
    ctx.fillRect(0, CARD_H - 96, CARD_W, 96);
    txt(ctx, c.name, CARD_W / 2, CARD_H - 74, {
      size: 30, color: '#fff6d6', stroke: '#08060c', lw: 7, spacing: 3,
    });
    txt(ctx, c.epithet.toUpperCase(), CARD_W / 2, CARD_H - 50, {
      size: 11, color: rgba(hue, 0.95), spacing: 3,
    });

    // stats
    const stats = [
      ['POW', c.stats.power],
      ['SPD', c.stats.speed],
      ['RCH', c.stats.reach],
    ];
    for (let s = 0; s < stats.length; s++) {
      const sy = CARD_H - 32 + s * 11;
      txt(ctx, stats[s][0], 22, sy, { size: 8.5, color: '#8a8298', align: 'left', spacing: 1 });
      for (let b = 0; b < 10; b++) {
        ctx.fillStyle = b < stats[s][1] ? rgba(hue, 0.9) : 'rgba(255,255,255,0.08)';
        ctx.fillRect(58 + b * 22, sy - 3.5, 18, 6);
      }
    }

    // cursor frames
    if (hover1) frame(ctx, 0, 0, CARD_W, CARD_H, '#ff4b2f', '1P', t);
    if (hover2) frame(ctx, 0, 0, CARD_W, CARD_H, '#5fd8ff', '2P', t);

    ctx.restore();
  }

  const hint = game.mode === 'versus'
    ? sel.phase === 'p2'
      ? 'PLAYER 2:  \u2190 \u2192  select      NUMPAD 1  confirm'
      : 'PLAYER 1:  A  D  select      J  confirm      ESC  back'
    : 'A  D  select      J or ENTER  to fight      ESC  back';

  txt(ctx, hint, 800, CARD_Y + CARD_H + 62, {
    size: 18, color: rgba('#f4efdf', 0.9), stroke: '#0a0710', lw: 5, spacing: 3,
  });

  txt(ctx, game.mode === 'arcade' ? `CPU DIFFICULTY: ${DIFFICULTIES[game.difficulty].label}` : 'LOCAL VERSUS', 800, CARD_Y + CARD_H + 96, {
    size: 13, color: rgba('#c3bad2', 0.9), spacing: 4,
  });
}

function frame(ctx, x, y, w, h, color, tag, t) {
  const pulse = 0.65 + Math.sin(t * 6) * 0.35;
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = 4;
  ctx.shadowColor = color;
  ctx.shadowBlur = 22 * pulse;
  ctx.beginPath();
  ctx.moveTo(x + 14, y);
  ctx.lineTo(x + w, y);
  ctx.lineTo(x + w - 14, y + h);
  ctx.lineTo(x, y + h);
  ctx.closePath();
  ctx.stroke();

  // corner ticks
  ctx.shadowBlur = 0;
  ctx.lineWidth = 6;
  const corners = [
    [x + 18, y + 26, x + 18, y + 4, x + 54, y + 4],
    [x + w - 46, y + h - 4, x + w - 16, y + h - 4, x + w - 16, y + h - 28],
  ];
  for (const c of corners) {
    ctx.beginPath();
    ctx.moveTo(c[0], c[1]);
    ctx.lineTo(c[2], c[3]);
    ctx.lineTo(c[4], c[5]);
    ctx.stroke();
  }

  ctx.fillStyle = color;
  const tagW = 46;
  ctx.beginPath();
  ctx.moveTo(x + 10, y - 22);
  ctx.lineTo(x + 10 + tagW, y - 22);
  ctx.lineTo(x + 4 + tagW, y);
  ctx.lineTo(x, y);
  ctx.closePath();
  ctx.fill();
  txt(ctx, tag, x + 10 + tagW / 2, y - 11, { size: 13, color: '#0b0810', stroke: null, italic: false });
  ctx.restore();
}

// ------------------------------------------------------------------ hud ----

let hudLast = 0;

export function drawHUD(ctx, match, touchMode = false) {
  const now = performance.now() / 1000;
  const dt = hudLast ? Math.min(0.06, Math.max(0, now - hudLast)) : 0;
  hudLast = now;
  const t = now;

  for (const f of [match.p1, match.p2]) {
    if (f.displayHp === undefined) f.displayHp = f.hp;
    if (f.hp > f.displayHp) f.displayHp = f.hp;
    else f.displayHp = Math.max(f.hp, f.displayHp - f.maxHp * dt * 0.85);
  }

  // super start-up flash
  if (match.superFlash > 0) {
    const k = match.superFlash;
    ctx.fillStyle = rgba('#ffd9a1', 0.34 * k);
    ctx.fillRect(0, 0, VIEW.w, VIEW.h);
    ctx.save();
    ctx.translate(800, 450);
    for (let i = 0; i < 26; i++) {
      const a = (i / 26) * TAU + t * 0.6;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * 240 * (1 - k), Math.sin(a) * 240 * (1 - k));
      ctx.lineTo(Math.cos(a) * 1200, Math.sin(a) * 1200);
      ctx.lineTo(Math.cos(a + 0.03) * 1200, Math.sin(a + 0.03) * 1200);
      ctx.closePath();
      ctx.fillStyle = rgba('#ffffff', 0.14 * k);
      ctx.fill();
    }
    ctx.restore();
  }

  superCutIn(ctx, match);

  healthBar(ctx, 84, 44, 596, 34, match.p1, false, match.wins[0]);
  healthBar(ctx, 920, 44, 596, 34, match.p2, true, match.wins[1]);

  // timer
  timerPlate(ctx, 800, 62, Math.ceil(match.time));

  // power meters — lifted under the health bars when the touch pad owns the corners
  if (touchMode) {
    powerMeter(ctx, 84, 148, 300, match.p1, false, t);
    powerMeter(ctx, 1216, 148, 300, match.p2, true, t);
  } else {
    powerMeter(ctx, 92, 846, 470, match.p1, false, t);
    powerMeter(ctx, 1038, 846, 470, match.p2, true, t);
  }

  // combos
  combo(ctx, match.p1, 560, 300, -1);
  combo(ctx, match.p2, 1040, 300, 1);

  // banner
  if (match.banner && match.banner.dur > 0) {
    const b = match.banner;
    const k = b.t / b.dur;
    if (k < 1) {
      const inK = easeOut(Math.min(1, k * 6));
      const outK = 1 - clamp((k - 0.78) / 0.22, 0, 1);
      const alpha = Math.min(inK, outK);
      const scale = 0.72 + inK * 0.28;
      ctx.save();
      ctx.translate(800, 430);
      ctx.scale(scale, scale);
      ctx.rotate(-0.03);
      txt(ctx, b.text, 0, 0, {
        size: 108, color: '#fff4cf', stroke: '#12070f', lw: 16, alpha,
        glow: b.color, spacing: 6,
      });
      if (b.sub) {
        txt(ctx, b.sub, 0, 72, {
          size: 26, color: b.color, stroke: '#12070f', lw: 8, alpha, spacing: 8,
        });
      }
      ctx.restore();
    }
  }
}

// KOF-style super art: the attacker's face slides in from their side.
function superCutIn(ctx, match) {
  const f = match.superBy;
  if (!f || match.superFlash <= 0) return;

  const k = clamp(match.superFlash, 0, 1);
  const slide = easeOut(clamp((1 - k) * 4.6, 0, 1));
  const fade = clamp(k * 3, 0, 1);
  const left = f.side === 0;
  const w = 430;
  const h = 466;
  const y = 254;
  const x0 = left ? -w + slide * (w + 58) : VIEW.w - slide * (w + 58);

  ctx.save();
  ctx.globalAlpha = fade;
  ctx.beginPath();
  if (left) {
    ctx.moveTo(x0, y);
    ctx.lineTo(x0 + w, y);
    ctx.lineTo(x0 + w + 72, y + h);
    ctx.lineTo(x0, y + h);
  } else {
    ctx.moveTo(x0 + 72, y);
    ctx.lineTo(x0 + w, y);
    ctx.lineTo(x0 + w, y + h);
    ctx.lineTo(x0, y + h);
  }
  ctx.closePath();

  ctx.save();
  ctx.clip();
  ctx.fillStyle = 'rgba(6,5,12,0.9)';
  ctx.fillRect(x0 - 24, y - 24, w + 140, h + 48);
  drawArtFace(ctx, f.char.id, x0 - 24, y - 26, w + 96, h + 48, left ? 1 : -1, 1);

  const wash = ctx.createLinearGradient(0, y, 0, y + h);
  wash.addColorStop(0, rgba(f.char.pal.aura, 0.1));
  wash.addColorStop(0.55, 'rgba(5,4,10,0.25)');
  wash.addColorStop(1, 'rgba(5,4,10,0.88)');
  ctx.fillStyle = wash;
  ctx.fillRect(x0 - 24, y - 24, w + 140, h + 48);
  ctx.restore();

  ctx.strokeStyle = rgba(f.char.pal.aura, 0.9);
  ctx.lineWidth = 4;
  ctx.stroke();
  ctx.restore();

  const nx = left ? x0 + 148 : x0 + w - 66;
  txt(ctx, f.char.name, nx, y + h - 58, {
    size: 38, color: '#fff6d6', stroke: '#0a0710', lw: 8, spacing: 3, alpha: fade,
  });
  txt(ctx, 'ULTIMATE ART', nx, y + h - 24, {
    size: 12, color: f.char.pal.aura, stroke: '#0a0710', lw: 4, spacing: 5, alpha: fade,
  });
}

function barPath(ctx, x, y, w, h, skew) {
  ctx.beginPath();
  ctx.moveTo(x + skew, y);
  ctx.lineTo(x + w + skew, y);
  ctx.lineTo(x + w, y + h);
  ctx.lineTo(x, y + h);
  ctx.closePath();
}

function healthBar(ctx, x, y, w, h, f, mirror, wins) {
  const skew = mirror ? -16 : 16;
  const ratio = clamp(f.hp / f.maxHp, 0, 1);
  const trail = clamp(f.displayHp / f.maxHp, 0, 1);

  // plate
  ctx.save();
  ctx.fillStyle = 'rgba(6,5,12,0.82)';
  ctx.strokeStyle = 'rgba(246,199,90,0.55)';
  ctx.lineWidth = 2;
  barPath(ctx, x - 4, y - 4, w + 8, h + 8, skew);
  ctx.fill();
  ctx.stroke();

  // trail (recent damage)
  ctx.save();
  barPath(ctx, x, y, w, h, skew);
  ctx.clip();
  if (mirror) {
    const tw = w * trail;
    ctx.fillStyle = 'rgba(255,120,80,0.85)';
    ctx.fillRect(x + w - tw, y, tw, h);
    ctx.fillStyle = 'rgba(20,10,16,0.55)';
  } else {
    ctx.fillStyle = 'rgba(255,120,80,0.85)';
    ctx.fillRect(x, y, w * trail, h);
  }

  const g = ctx.createLinearGradient(0, y, 0, y + h);
  if (ratio < 0.25) {
    g.addColorStop(0, '#ff8858');
    g.addColorStop(0.42, '#d81f22');
    g.addColorStop(1, '#570a0e');
  } else {
    g.addColorStop(0, '#ffd47a');
    g.addColorStop(0.26, '#f0902e');
    g.addColorStop(0.7, '#d33a28');
    g.addColorStop(1, '#6f1114');
  }
  const fw = w * ratio;
  ctx.fillStyle = g;
  if (mirror) ctx.fillRect(x + w - fw, y, fw, h);
  else ctx.fillRect(x, y, fw, h);

  // gloss
  ctx.fillStyle = 'rgba(255,255,255,0.18)';
  if (mirror) ctx.fillRect(x + w - fw, y + 2, fw, h * 0.2);
  else ctx.fillRect(x, y + 2, fw, h * 0.2);

  // segment notches
  ctx.fillStyle = 'rgba(0,0,0,0.22)';
  for (let i = 1; i < 10; i++) {
    const nx = mirror ? x + w - (w * i) / 10 : x + (w * i) / 10;
    ctx.fillRect(nx, y, 1.5, h);
  }
  ctx.restore();

  // name + round pips
  ctx.textBaseline = 'middle';
  txt(ctx, f.char.name, mirror ? x + w - 6 : x + 6, y + h + 22, {
    size: 24, color: '#fff6d6', stroke: '#08060c', lw: 6, align: mirror ? 'right' : 'left', spacing: 3,
  });
  txt(ctx, f.char.style, mirror ? x + w - 8 : x + 8, y + h + 46, {
    size: 11, color: rgba('#c7bdd8', 0.9), align: mirror ? 'right' : 'left', spacing: 2.5,
  });

  for (let i = 0; i < 2; i++) {
    const px = mirror ? x - 12 - i * 22 : x + w + 12 + i * 22;
    const py = y + h / 2;
    ctx.beginPath();
    ctx.moveTo(px, py - 9);
    ctx.lineTo(px + 8, py);
    ctx.lineTo(px, py + 9);
    ctx.lineTo(px - 8, py);
    ctx.closePath();
    ctx.fillStyle = i < (wins || 0) ? '#ffcf5a' : 'rgba(255,255,255,0.14)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,0.5)';
    ctx.lineWidth = 1.5;
    ctx.stroke();
  }
  ctx.restore();
}

function timerPlate(ctx, x, y, value) {
  ctx.save();
  const w = 124;
  const h = 92;
  const g = ctx.createLinearGradient(0, y - h / 2, 0, y + h / 2);
  g.addColorStop(0, 'rgba(30,24,40,0.95)');
  g.addColorStop(1, 'rgba(8,6,14,0.95)');
  ctx.fillStyle = g;
  ctx.strokeStyle = 'rgba(246,199,90,0.8)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(x - w / 2 + 18, y - h / 2);
  ctx.lineTo(x + w / 2, y - h / 2);
  ctx.lineTo(x + w / 2 - 18, y + h / 2);
  ctx.lineTo(x - w / 2, y + h / 2);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();

  txt(ctx, String(value).padStart(2, '0'), x, y + 2, {
    size: 60, color: value <= 10 ? '#ff6a58' : '#fff6d6', stroke: '#100810', lw: 8, italic: true,
  });
  txt(ctx, 'TIME', x, y + 40, { size: 10, color: 'rgba(246,199,90,0.85)', spacing: 4 });
}

function powerMeter(ctx, x, y, w, f, mirror, t) {
  const h = 20;
  const ratio = clamp(f.power / MAX_POWER, 0, 1);
  const full = ratio >= 1;

  ctx.save();
  ctx.fillStyle = 'rgba(6,5,12,0.8)';
  ctx.strokeStyle = full ? 'rgba(255,214,120,0.95)' : 'rgba(255,255,255,0.18)';
  ctx.lineWidth = 2;
  barPath(ctx, x, y, w, h, mirror ? -14 : 14);
  ctx.fill();
  ctx.stroke();

  barPath(ctx, x, y, w, h, mirror ? -14 : 14);
  ctx.clip();
  const fw = w * ratio;
  const g = ctx.createLinearGradient(x, y, x + w, y);
  g.addColorStop(0, '#59e6ff');
  g.addColorStop(0.55, '#6d7dff');
  g.addColorStop(1, '#ff5f9e');
  ctx.fillStyle = g;
  if (mirror) ctx.fillRect(x + w - fw, y, fw, h);
  else ctx.fillRect(x, y, fw, h);

  ctx.fillStyle = 'rgba(255,255,255,0.22)';
  if (mirror) ctx.fillRect(x + w - fw, y + 2, fw, 5);
  else ctx.fillRect(x, y + 2, fw, 5);

  if (full) {
    ctx.fillStyle = rgba('#ffffff', 0.18 + Math.sin(t * 8) * 0.12);
    ctx.fillRect(x, y, w, h);
  }
  ctx.restore();

  txt(ctx, 'POWER', mirror ? x + w : x, y + h + 14, {
    size: 10, color: rgba('#9fe8ff', 0.85), align: mirror ? 'right' : 'left', spacing: 3,
  });
  if (full) {
    const pulse = 0.6 + Math.sin(t * 9) * 0.4;
    txt(ctx, 'MAX', mirror ? x - 12 : x + w + 12, y + h / 2, {
      size: 18, color: rgba('#ffe9a8', pulse), stroke: '#12070f', lw: 4, align: mirror ? 'right' : 'left',
      glow: '#ff9a3c',
    });
  }
}

function combo(ctx, f, x, y, dir) {
  if (f.combo < 2 || f.comboTimer <= 0) return;
  const k = clamp(f.comboTimer, 0, 1);
  const pop = 1 + Math.sin(Math.min(1, (1.5 - f.comboTimer) * 8) * Math.PI) * 0.18;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(pop, pop);
  txt(ctx, `${f.combo}`, 0, 0, {
    size: 62, color: '#ffe27a', stroke: '#160a10', lw: 10, align: dir < 0 ? 'left' : 'right', glow: '#ff8a3c',
  });
  txt(ctx, 'HIT COMBO', 0, 44, {
    size: 17, color: rgba('#ffd9a1', 0.92 * k), align: dir < 0 ? 'left' : 'right', stroke: '#160a10', lw: 5, spacing: 3,
  });
  ctx.restore();
}

export function drawResult(ctx, match) {
  const t = performance.now() / 1000;
  ctx.fillStyle = 'rgba(4,3,9,0.76)';
  ctx.fillRect(0, 0, VIEW.w, VIEW.h);

  const p1Win = match.winner === 0;
  const win = p1Win ? match.p1 : match.p2;
  const lose = p1Win ? match.p2 : match.p1;
  const headline = match.mode === 'versus'
    ? (p1Win ? 'PLAYER 1 WINS' : 'PLAYER 2 WINS')
    : (p1Win ? 'YOU WIN' : 'YOU LOSE');

  const winFlip = p1Win ? 1 : -1;
  if (!drawArtPanel(ctx, win.char.id, 300, 916, 720, winFlip, 1)) {
    drawPortrait(ctx, win.char, 320, 792, 1.3, t, 1, 0.95);
  }
  if (!drawArtPanel(ctx, lose.char.id, 1300, 916, 720, -winFlip, 0.3)) {
    drawPortrait(ctx, lose.char, 1290, 792, 1.3, t + 1, -1, 0.4);
  }

  const band = ctx.createLinearGradient(0, 236, 0, 470);
  band.addColorStop(0, 'rgba(12,8,18,0)');
  band.addColorStop(0.4, 'rgba(12,8,18,0.82)');
  band.addColorStop(0.6, 'rgba(12,8,18,0.82)');
  band.addColorStop(1, 'rgba(12,8,18,0)');
  ctx.fillStyle = band;
  ctx.fillRect(0, 236, VIEW.w, 234);

  txt(ctx, headline, 800, 306, {
    size: 86, color: '#fff4cf', stroke: '#12070f', lw: 15, spacing: 4,
    glow: p1Win ? '#ffb347' : '#ff5b6a',
  });
  txt(ctx, `${win.char.name}  ·  ${win.char.epithet.toUpperCase()}`, 800, 372, {
    size: 26, color: win.char.pal.aura, stroke: '#12070f', lw: 7, spacing: 4,
  });
  txt(ctx, `ROUNDS  ${match.wins[match.winner]} – ${match.wins[1 - match.winner]}`, 800, 414, {
    size: 18, color: rgba('#d9d1e6', 0.9), stroke: '#12070f', lw: 4, spacing: 5,
  });

  const blink = 0.55 + Math.sin(t * 4) * 0.45;
  txt(ctx, 'ENTER  rematch          ESC  main menu', 800, 524, {
    size: 20, color: rgba('#ffe9b5', blink), stroke: '#12070f', lw: 6, spacing: 3,
  });
}

export function drawPause(ctx) {
  ctx.fillStyle = 'rgba(4,3,9,0.62)';
  ctx.fillRect(0, 0, VIEW.w, VIEW.h);
  txt(ctx, 'PAUSED', 800, 388, {
    size: 92, color: '#fff4cf', stroke: '#12070f', lw: 14, spacing: 8, glow: '#ff8a3c',
  });
  txt(ctx, 'ESC  resume          ENTER  quit to character select', 800, 492, {
    size: 19, color: rgba('#ffe9b5', 0.92), stroke: '#12070f', lw: 5, spacing: 3,
  });
}
