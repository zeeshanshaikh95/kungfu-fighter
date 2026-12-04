import { CHARACTERS, VIEW, DIFFICULTIES } from './data.js';
import { Input } from './input.js';
import { drawStage } from './stage.js';
import { Match } from './fight.js';
import { drawTitle, drawSelect, drawHUD, drawResult, drawPause } from './hud.js';
import { aiIntent, makeAI } from './ai.js';
import { audio } from './audio.js';
import { TouchControls } from './touch.js';
import { preloadArt } from './art.js';
import { preloadSprites } from './sprites.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d', { alpha: false });

// design-space -> screen mapping, shared with the touch controls
const viewport = { scale: 1, offX: 0, offY: 0 };

let dpr = 1;
let viewScale = 1;
let offX = 0;
let offY = 0;
let cssW = 0;
let cssH = 0;

function resize() {
  dpr = Math.min(2, window.devicePixelRatio || 1);
  cssW = window.innerWidth;
  cssH = window.innerHeight;
  canvas.width = Math.floor(cssW * dpr);
  canvas.height = Math.floor(cssH * dpr);
  canvas.style.width = `${cssW}px`;
  canvas.style.height = `${cssH}px`;
  viewScale = Math.min(cssW / VIEW.w, cssH / VIEW.h);
  offX = (cssW - VIEW.w * viewScale) / 2;
  offY = (cssH - VIEW.h * viewScale) / 2;
  viewport.scale = viewScale;
  viewport.offX = offX;
  viewport.offY = offY;
}

class Game {
  constructor() {
    this.ctx = ctx;
    this.input = new Input(window);
    this.scene = 'title';
    this.t = 0;
    this.mode = 'arcade';
    this.difficulty = 1;
    this.sel = { p1: 0, p2: 1, phase: 'p1' };
    this.match = null;
    this.ai = null;
    this.cam = { x: 0, zoom: 0.94, shake: 0, shakeX: 0, shakeY: 0 };
    this.muted = false;

    this.input.onFirstInput = () => {
      audio.init();
      audio.resume();
    };
  }

  startSelect() {
    this.scene = 'select';
    this.sel = {
      p1: this.sel.p1,
      p2: (this.sel.p1 + 1) % CHARACTERS.length,
      phase: 'p1',
    };
    audio.confirm();
  }

  /** Enter on the title starts a match immediately, no pick screen. */
  quickMatch() {
    const me = CHARACTERS[this.sel.p1] || CHARACTERS[0];
    const opponent = CHARACTERS[(CHARACTERS.indexOf(me) + 1) % CHARACTERS.length];
    this.startMatch(me.id, opponent.id);
  }

  startMatch(p1Id, p2Id) {
    this.match = new Match(p1Id, p2Id, { mode: this.mode, difficulty: DIFFICULTIES[this.difficulty] });
    this.ai = makeAI(DIFFICULTIES[this.difficulty]);
    this.scene = 'fight';
    audio.confirm();
  }

  update(dt) {
    this.t += dt;
    const input = this.input;

    if (input.wasPressed(['KeyM'])) {
      audio.init();
      audio.toggle();
      this.muted = !audio.enabled;
    }

    if (this.scene === 'title') {
      if (input.wasPressed(['ArrowLeft', 'KeyA'])) {
        this.difficulty = (this.difficulty + DIFFICULTIES.length - 1) % DIFFICULTIES.length;
        audio.select();
      }
      if (input.wasPressed(['ArrowRight', 'KeyD'])) {
        this.difficulty = (this.difficulty + 1) % DIFFICULTIES.length;
        audio.select();
      }
      if (input.wasPressed(['Enter', 'KeyJ'])) {
        this.mode = 'arcade';
        this.quickMatch();
      } else if (input.wasPressed(['KeyC'])) {
        this.mode = 'arcade';
        this.startSelect();
      } else if (input.wasPressed(['KeyV'])) {
        this.mode = 'versus';
        this.startSelect();
      }
      return;
    }

    if (this.scene === 'select') {
      this.updateSelect(dt);
      return;
    }

    const m = this.match;
    if (!m) return;

    if (m.finished) {
      if (input.wasPressed(['Enter', 'KeyJ'])) this.startMatch(m.p1.char.id, m.p2.char.id);
      else if (input.wasPressed(['Escape'])) this.scene = 'title';
      m.update(dt, null);
      return;
    }

    if (input.wasPressed(['Escape', 'KeyP'])) {
      m.paused = !m.paused;
      audio.select();
    }
    if (m.paused) {
      if (input.wasPressed(['Enter'])) this.scene = 'select';
      return;
    }

    const p1Intent = input.intent(0, m.p1.facing);
    const p2Intent = this.mode === 'versus'
      ? input.intent(1, m.p2.facing)
      : aiIntent(this.ai, m.p2, m.p1, m, dt);

    m.update(dt, [p1Intent, p2Intent]);
  }

  updateSelect(dt) {
    const input = this.input;
    const s = this.sel;
    const n = CHARACTERS.length;

    if (input.wasPressed(['Escape'])) {
      if (s.phase === 'p2') s.phase = 'p1';
      else this.scene = 'title';
      return;
    }

    if (s.phase === 'p1') {
      if (input.wasPressed(['KeyA', 'ArrowLeft'])) {
        s.p1 = (s.p1 + n - 1) % n;
        audio.select();
      }
      if (input.wasPressed(['KeyD', 'ArrowRight'])) {
        s.p1 = (s.p1 + 1) % n;
        audio.select();
      }
      if (input.wasPressed(['KeyJ', 'Enter'])) {
        if (this.mode === 'versus') {
          s.phase = 'p2';
          s.p2 = (s.p1 + 1) % n;
          audio.confirm();
        } else {
          // deterministic pairing, no roulette
          this.startMatch(CHARACTERS[s.p1].id, CHARACTERS[(s.p1 + 1) % n].id);
        }
      }
      return;
    }

    if (s.phase === 'p2') {
      if (input.wasPressed(['ArrowLeft'])) {
        s.p2 = (s.p2 + n - 1) % n;
        audio.select();
      }
      if (input.wasPressed(['ArrowRight'])) {
        s.p2 = (s.p2 + 1) % n;
        audio.select();
      }
      if (input.wasPressed(['Numpad1', 'Digit1', 'Enter'])) {
        this.startMatch(CHARACTERS[s.p1].id, CHARACTERS[s.p2].id);
      }
    }
  }

  draw() {
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const bg = ctx.createLinearGradient(0, 0, 0, cssH);
    bg.addColorStop(0, '#08060f');
    bg.addColorStop(1, '#020205');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, cssW, cssH);

    ctx.save();
    ctx.translate(offX, offY);
    ctx.scale(viewScale, viewScale);
    ctx.beginPath();
    ctx.rect(0, 0, VIEW.w, VIEW.h);
    ctx.clip();

    if (this.scene === 'title') {
      this.cam.x = Math.sin(this.t * 0.15) * 160;
      this.cam.zoom = 0.94;
      drawStage(ctx, this.cam, this.t);
      drawTitle(ctx, this);
    } else if (this.scene === 'select') {
      this.cam.x = Math.sin(this.t * 0.12) * 130;
      this.cam.zoom = 0.9;
      drawStage(ctx, this.cam, this.t);
      ctx.fillStyle = 'rgba(5,4,11,0.58)';
      ctx.fillRect(0, 0, VIEW.w, VIEW.h);
      drawSelect(ctx, this);
    } else if (this.match) {
      const m = this.match;
      drawStage(ctx, m.cam, this.t, true);
      m.drawWorld(ctx);
      const touchMode = !!(this.touch && this.touch.enabled);
      drawHUD(ctx, m, touchMode);
      if (m.finished) drawResult(ctx, m);
      else if (m.paused) drawPause(ctx);
      else if (touchMode) this.touch.draw(ctx, this);
    }

    ctx.restore();
  }
}

const game = new Game();
window.kungfu = game;
game.touch = new TouchControls(canvas, game, viewport);
preloadArt();
preloadSprites();

resize();
window.addEventListener('resize', resize);

let last = performance.now();
function loop(now) {
  const dt = Math.min(1 / 30, Math.max(0, (now - last) / 1000));
  last = now;
  game.update(dt);
  game.draw();
  game.input.endFrame();
  requestAnimationFrame(loop);
}

requestAnimationFrame(loop);
