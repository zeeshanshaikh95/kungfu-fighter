import {
  MOVES, ARENA, GRAVITY, JUMP_V, WALK_SPEED, MAX_POWER,
  ROUND_TIME, WINS_NEEDED, VIEW, getChar,
} from './data.js';
import { clamp, lerp, rand, chance, rgba, boxesOverlap, TAU } from './util.js';
import {
  resolvePose, idlePose, walkPose, crouchPose, blockPose, jumpPose,
  hurtPose, koPose, winPose, attackPose,
} from './pose.js';
import { drawFighterBody } from './character.js';
import { drawSprite, drawHit, drawMove, drawAura } from './sprites.js';
import { fx } from './fx.js';
import { audio } from './audio.js';

const HURT = { standW: 92, standH: 352, crouchW: 104, crouchH: 288 };

const SPRITE_HEIGHT = 374;
const KICK_MOVES = new Set(['lk', 'hk', 'sweep', 'rise']);
const PUNCH_MOVES = new Set(['lp', 'hp', 'fire', 'super']);

const EMPTY = {
  left: false, right: false, up: false, down: false,
  lp: false, lk: false, hp: false, hk: false,
  special: false, super: false, fwd: false, back: false,
};

export function hurtboxOf(f) {
  const crouch = f.crouch && !f.air;
  const w = crouch ? HURT.crouchW : HURT.standW;
  const h = crouch ? HURT.crouchH : HURT.standH;
  return { x: f.x - w / 2, y: f.y, w, h };
}

export function hitboxOf(f, hb) {
  const x = f.facing > 0 ? f.x + hb.x : f.x - hb.x - hb.w;
  return { x, y: f.y + hb.y, w: hb.w, h: hb.h };
}

export class Fighter {
  constructor(charId, side) {
    this.char = getChar(charId);
    this.side = side;
    this.facing = side === 0 ? 1 : -1;
    this.maxHp = this.char.maxHp;
    this.hp = this.maxHp;
    this.power = 0;
    this.x = side === 0 ? -235 : 235;
    this.y = 0;
    this.vx = 0;
    this.vy = 0;
    this.air = false;
    this.crouch = false;
    this.blocking = false;
    this.stun = 0;
    this.stunMax = 0.3;
    this.hitFlash = 0;
    this.action = null;
    this.combo = 0;
    this.comboTimer = 0;
    this.walkPhase = 0;
    this.animTime = 0;
    this.ko = false;
    this.koT = 0;
    this.victory = false;
    this.invuln = 0;
    this.prevUp = false;
    this.joints = resolvePose(idlePose(0));
  }

  resetForRound(x) {
    this.x = x;
    this.y = 0;
    this.vx = 0;
    this.vy = 0;
    this.air = false;
    this.crouch = false;
    this.blocking = false;
    this.stun = 0;
    this.hitFlash = 0;
    this.hp = this.maxHp;
    this.action = null;
    this.combo = 0;
    this.comboTimer = 0;
    this.ko = false;
    this.koT = 0;
    this.victory = false;
    this.invuln = 0;
    this.facing = this.side === 0 ? 1 : -1;
    this.computePose();
  }

  jump() {
    if (this.air || this.action || this.ko) return;
    this.vy = JUMP_V * this.char.jump;
    this.air = true;
    this.crouch = false;
    this.blocking = false;
    audio.jump();
    fx.dust(this.x, 0, 5);
  }

  startMove(key, match) {
    const mv = MOVES[key];
    if (!mv) return false;
    if (mv.cost && this.power < mv.cost) return false;
    const total = (mv.startup + mv.active + mv.recovery) / (key === 'super' ? 1 : this.char.speed);
    this.action = {
      key,
      mv,
      t: 0,
      dur: total,
      hitDone: {},
      spawned: false,
      hits: mv.hits ? new Array(mv.hits.length).fill(false) : [],
    };
    this.blocking = false;
    this.vx = 0;
    if (key === 'super') {
      this.power = 0;
      this.invuln = Math.max(this.invuln, 0.34);
      match.onSuper(this);
    } else if (mv.lunge) {
      this.vx = this.facing * mv.lunge * 2.0;
    } else {
      audio.whoosh();
    }
    return true;
  }

  tryStartAction(intent, match) {
    if (intent.super && this.power >= MAX_POWER) return this.startMove('super', match);
    if (intent.special) {
      if (this.crouch && !this.air) return this.startMove('rise', match);
      return this.startMove('fire', match);
    }
    if (this.air) {
      if (intent.hk || intent.hp || intent.lk || intent.lp) return this.startMove('airkick', match);
      return false;
    }
    if (intent.hk && this.crouch) return this.startMove('sweep', match);
    if (intent.hp) return this.startMove('hp', match);
    if (intent.hk) return this.startMove('hk', match);
    if (intent.lp) return this.startMove('lp', match);
    if (intent.lk) return this.startMove('lk', match);
    return false;
  }

  update(dt, intent, opp, match) {
    this.animTime += dt;
    if (this.hitFlash > 0) this.hitFlash = Math.max(0, this.hitFlash - dt * 3.4);
    if (this.comboTimer > 0) {
      this.comboTimer -= dt;
      if (this.comboTimer <= 0) this.combo = 0;
    }
    if (this.invuln > 0) this.invuln -= dt;

    if (!this.action && !this.ko && this.stun <= 0) {
      const want = opp.x >= this.x ? 1 : -1;
      if (want !== this.facing) this.facing = want;
    }

    if (this.ko) {
      this.koT += dt;
      this.vx *= Math.pow(0.02, dt);
      this.x = clamp(this.x + this.vx * dt, ARENA.min, ARENA.max);
      if (this.air) this.stepAir(dt);
      this.computePose();
      return;
    }

    if (this.stun > 0) {
      this.stun -= dt;
      this.vx *= Math.pow(0.03, dt);
      this.x = clamp(this.x + this.vx * dt, ARENA.min, ARENA.max);
      if (this.air) this.stepAir(dt);
      this.computePose();
      return;
    }

    if (this.action) {
      this.updateAction(dt, opp, match);
      this.vx *= Math.pow(0.0025, dt);
      this.x = clamp(this.x + this.vx * dt, ARENA.min, ARENA.max);
      if (this.air) this.stepAir(dt);
      this.computePose();
      return;
    }

    this.victory = this.victory && match.phase !== 'fight';

    const dir = (intent.right ? 1 : 0) - (intent.left ? 1 : 0);
    this.crouch = !this.air && !!intent.down;
    this.blocking = !this.air && !this.crouch && dir !== 0 && dir === -this.facing;

    if (this.tryStartAction(intent, match)) {
      this.computePose();
      return;
    }

    if (this.air) {
      if (intent.left) this.vx = lerp(this.vx, -260, 3 * dt);
      if (intent.right) this.vx = lerp(this.vx, 260, 3 * dt);
    } else if (!this.crouch && dir !== 0) {
      const forward = dir === this.facing;
      this.vx = dir * WALK_SPEED * this.char.speed * (forward ? 1 : 0.6);
      this.walkPhase += dt * (forward ? 12 : -9);
    } else {
      this.vx = 0;
    }

    if (intent.up && !this.prevUp && !this.crouch) this.jump();
    this.prevUp = intent.up;

    this.x = clamp(this.x + this.vx * dt, ARENA.min, ARENA.max);
    if (this.air) this.stepAir(dt);
    this.computePose();
  }

  stepAir(dt) {
    this.vy -= GRAVITY * dt;
    this.y += this.vy * dt;
    if (this.y <= 0) {
      this.y = 0;
      this.vy = 0;
      this.air = false;
      fx.dust(this.x, 0, this.ko ? 12 : 6);
      if (this.ko) audio.heavy();
    }
  }

  updateAction(dt, opp, match) {
    const a = this.action;
    const mv = a.mv;
    a.t += dt;
    const u = a.t / a.dur;

    if (mv.projectile && !a.spawned && u >= (mv.spawnAt || 0.5)) {
      a.spawned = true;
      match.spawnProjectile(this);
    }

    if (mv.hits) {
      for (let i = 0; i < mv.hits.length; i++) {
        if (!a.hits[i] && u >= mv.hits[i].at) {
          a.hits[i] = true;
          this.tryHit(opp, { ...mv, ...mv.hits[i] }, match);
        }
      }
    } else if (mv.hitbox && mv.hitbox.w > 0) {
      const total = mv.startup + mv.active + mv.recovery;
      const s0 = mv.startup / total;
      const s1 = (mv.startup + mv.active) / total;
      if (!a.hitDone.main && u >= s0 * 0.85 && u <= Math.min(1, s1 + 0.07)) {
        if (this.tryHit(opp, mv, match)) a.hitDone.main = true;
      }
    }

    if (u >= 1) this.action = null;
  }

  tryHit(opp, mv, match) {
    if (opp.ko || opp.invuln > 0) return false;
    const box = hitboxOf(this, mv.hitbox);
    if (!boxesOverlap(box, hurtboxOf(opp))) return false;
    match.resolveHit(this, opp, mv, box);
    return true;
  }

  computePose() {
    let p;
    if (this.ko) p = koPose(this.koT);
    else if (this.action) p = attackPose(this.action.mv.pose, this.action.t / this.action.dur);
    else if (this.stun > 0) p = hurtPose(clamp(1 - this.stun / Math.max(0.001, this.stunMax), 0, 1));
    else if (this.victory) p = winPose(this.animTime);
    else if (this.air) p = jumpPose(this.vy, this.animTime);
    else if (this.blocking) p = blockPose(this.animTime, false);
    else if (this.crouch) p = crouchPose(this.animTime);
    else if (Math.abs(this.vx) > 30) p = walkPose(this.walkPhase, Math.sign(this.vx) === this.facing ? 1 : -1);
    else p = idlePose(this.animTime);
    this.joints = resolvePose(p);
  }

  /** Which drawn pose to show, and how to lean it. */
  spritePose() {
    if (this.ko) {
      const k = clamp(this.koT * 3, 0, 1);
      return k < 0.4
        ? { name: 'hit', set: 'hit', rotate: -1.2 * (k / 0.4), squash: 1 }
        : { name: 'ko', set: 'hit', squash: 1 };
    }
    if (this.stun > 0) return { name: 'hit', set: 'hit', squash: 1 };

    if (this.action) {
      const a = this.action;
      const hit = a.mv.startup + a.mv.active;
      const strike = hit / (hit + a.mv.recovery);
      const u = a.t / a.dur;
      if (KICK_MOVES.has(a.key) && u <= strike + 0.06) return { name: 'kick', squash: 1 };
      if (PUNCH_MOVES.has(a.key) && u <= strike + 0.06) return { name: 'punch', squash: 1 };
      return { name: 'idle', squash: 1 };
    }

    if (this.air) return { name: 'air', set: 'move', squash: 1 };
    if (this.crouch) return { name: 'idle', squash: 0.87 };
    if (Math.abs(this.vx) > 30) {
      const step = Math.floor(this.walkPhase / Math.PI);
      const even = ((step % 2) + 2) % 2 === 0;
      return {
        name: even ? 'walkA' : 'walkB',
        set: 'move',
        squash: 1 + Math.sin(this.walkPhase * 2) * 0.018,
      };
    }
    return { name: 'idle', squash: 1 + Math.sin(this.animTime * 2.4) * 0.012 };
  }

  draw(ctx) {
    const tint = this.hitFlash > 0.35 ? '#ffffff' : null;
    const alpha = this.ko ? clamp(1.1 - this.koT * 0.12, 0.62, 1) : 1;
    const pose = this.spritePose();

    ctx.save();
    ctx.translate(this.x, this.y);

    if (this.power >= MAX_POWER && !this.ko) drawAura(ctx, this.char, this.animTime);
    const opts = {
      squash: pose.squash,
      rotate: pose.rotate || 0,
      alpha,
      flash: this.hitFlash > 0 ? this.hitFlash : 0,
    };
    let drawn = false;
    if (pose.set === 'hit') {
      drawn = drawHit(ctx, this.char.id, pose.name, 0, 0, SPRITE_HEIGHT, this.facing, opts)
        || drawSprite(ctx, this.char.id, 'hurt', 0, 0, SPRITE_HEIGHT, this.facing, opts);
    } else if (pose.set === 'move') {
      drawn = drawMove(ctx, this.char.id, pose.name, 0, 0, SPRITE_HEIGHT, this.facing, opts)
        || drawSprite(ctx, this.char.id, 'idle', 0, 0, SPRITE_HEIGHT, this.facing, opts);
    } else {
      drawn = drawSprite(ctx, this.char.id, pose.name, 0, 0, SPRITE_HEIGHT, this.facing, opts);
    }

    if (!drawn) {
      drawFighterBody(ctx, this.char, this.joints, {
        facing: this.facing,
        t: this.animTime,
        tint,
        aura: this.power >= MAX_POWER && !this.ko,
        alpha,
      });
    }
    ctx.restore();
  }
}

export class Projectile {
  constructor(owner) {
    const mv = MOVES.fire;
    this.owner = owner;
    this.dir = owner.facing;
    this.x = owner.x + owner.facing * 88;
    this.y = owner.y + 282;
    this.vx = owner.facing * 680;
    this.r = 35;
    this.dmg = mv.damage;
    this.life = 2.2;
    this.t = 0;
    this.dead = false;
    this.color = owner.char.pal.aura;
    this.glow = owner.char.pal.glow;
    this.style = owner.char.projectile;
  }

  update(dt, match) {
    this.t += dt;
    this.life -= dt;
    this.x += this.vx * dt;
    if (this.life <= 0 || this.x < ARENA.min - 80 || this.x > ARENA.max + 80) this.dead = true;

    fx.chi(this.x - this.dir * 16, this.y, this.color, 2);

    const opp = match.opponentOf(this.owner);
    if (opp && !opp.ko) {
      const box = { x: this.x - this.r, y: this.y - this.r, w: this.r * 2, h: this.r * 2 };
      if (boxesOverlap(box, hurtboxOf(opp))) {
        match.resolveHit(this.owner, opp, {
          ...MOVES.fire,
          damage: this.dmg,
          push: 160,
          hitstun: 0.34,
          hitstop: 0.075,
          knockdown: false,
        }, box);
        this.dead = true;
        fx.burst(this.x, this.y, this.color, 16, 0.7);
        fx.hit(this.x, this.y, 0.8, this.glow);
      }
    }

    for (const p of match.projectiles) {
      if (p !== this && !p.dead && p.owner !== this.owner) {
        if (Math.abs(p.x - this.x) < this.r + p.r) {
          p.dead = true;
          this.dead = true;
          fx.burst((this.x + p.x) / 2, this.y, '#ffffff', 26, 0.9);
          audio.block();
        }
      }
    }
  }

  draw(ctx) {
    const wob = Math.sin(this.t * 15) * 3;
    ctx.save();
    ctx.translate(this.x, this.y + wob);

    const g = ctx.createRadialGradient(0, 0, 3, 0, 0, this.r * 2.2);
    g.addColorStop(0, rgba('#ffffff', 0.95));
    g.addColorStop(0.28, rgba(this.glow, 0.85));
    g.addColorStop(0.6, rgba(this.color, 0.4));
    g.addColorStop(1, rgba(this.color, 0));
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(0, 0, this.r * 2.2, 0, TAU);
    ctx.fill();

    if (this.style === 'shuriken') {
      ctx.rotate(this.t * 22 * this.dir);
      ctx.beginPath();
      for (let i = 0; i < 4; i++) {
        const a = (i / 4) * TAU;
        const bx = Math.cos(a) * this.r;
        const by = Math.sin(a) * this.r;
        const cx = Math.cos(a + 0.7) * this.r * 0.3;
        const cy = Math.sin(a + 0.7) * this.r * 0.3;
        const dx = Math.cos(a - 0.7) * this.r * 0.3;
        const dy = Math.sin(a - 0.7) * this.r * 0.3;
        if (i === 0) ctx.moveTo(bx, by);
        else ctx.lineTo(bx, by);
        ctx.lineTo(cx, cy);
        ctx.lineTo(dx, dy);
      }
      ctx.closePath();
      ctx.fillStyle = '#dfe9ff';
      ctx.fill();
      ctx.strokeStyle = rgba(this.color, 0.9);
      ctx.lineWidth = 2;
      ctx.stroke();
    } else if (this.style === 'ring') {
      for (let i = 0; i < 3; i++) {
        const rr = this.r * (0.4 + i * 0.28);
        ctx.beginPath();
        ctx.arc(0, 0, rr, this.t * 6 + i, this.t * 6 + i + 2.2);
        ctx.strokeStyle = rgba(i === 1 ? '#ffffff' : this.color, 0.85);
        ctx.lineWidth = 5;
        ctx.stroke();
      }
    } else {
      const core = ctx.createRadialGradient(-4, 6, 1, 0, 0, this.r * 0.9);
      core.addColorStop(0, '#ffffff');
      core.addColorStop(0.6, this.glow);
      core.addColorStop(1, this.color);
      ctx.beginPath();
      ctx.arc(0, 0, this.r * 0.78, 0, TAU);
      ctx.fillStyle = core;
      ctx.fill();
      ctx.beginPath();
      ctx.arc(0, 0, this.r * 0.78, this.t * 8, this.t * 8 + 2.6);
      ctx.strokeStyle = rgba('#ffffff', 0.8);
      ctx.lineWidth = 3;
      ctx.stroke();
    }
    ctx.restore();
  }
}

export class Match {
  constructor(p1Char, p2Char, opts = {}) {
    this.p1 = new Fighter(p1Char, 0);
    this.p2 = new Fighter(p2Char, 1);
    this.mode = opts.mode || 'arcade';
    this.difficulty = opts.difficulty ?? 1;
    this.cam = { x: 0, zoom: 1.16, shake: 0, shakeX: 0, shakeY: 0 };
    this.round = 1;
    this.wins = [0, 0];
    this.time = ROUND_TIME;
    this.phase = 'intro';
    this.phaseT = 0;
    this.hitstop = 0;
    this.projectiles = [];
    this.superFlash = 0;
    this.banner = { text: '', sub: '', color: '#f6c75a', t: 0, dur: 0 };
    this.paused = false;
    this.finished = false;
    this.winner = null;
    this.koWinner = null;
    fx.clear();
    this.startRound();
  }

  opponentOf(f) {
    return f === this.p1 ? this.p2 : this.p1;
  }

  setBanner(text, sub, color, dur) {
    this.banner = { text, sub, color, t: 0, dur };
  }

  startRound() {
    this.time = ROUND_TIME;
    this.phase = 'intro';
    this.phaseT = 0;
    this.hitstop = 0;
    this.projectiles = [];
    this.koWinner = null;
    fx.clear();
    this.p1.resetForRound(-235);
    this.p2.resetForRound(235);
    this.setBanner(`ROUND ${this.round}`, '', '#f6c75a', 1.5);
    this.cam.x = 0;
    this.cam.zoom = 1.18;
    this.cam.shake = 0;
  }

  update(dt, intents) {
    if (this.paused) return;
    const scale = this.phase === 'ko' ? 0.55 : 1;
    const sdt = Math.min(0.05, dt * scale);
    this.phaseT += sdt;
    this.banner.t += sdt;
    this.cam.shake *= Math.pow(0.04, sdt);
    if (this.cam.shake < 0.5) this.cam.shake = 0;
    this.superFlash = Math.max(0, this.superFlash - sdt * 2.2);

    if (this.hitstop > 0) {
      this.hitstop -= sdt;
      fx.update(sdt);
      this.updateCamera(sdt);
      return;
    }
    fx.update(sdt);

    if (this.phase === 'intro') {
      this.p1.update(sdt, EMPTY, this.p2, this);
      this.p2.update(sdt, EMPTY, this.p1, this);
      this.separate();
      this.updateCamera(sdt);
      if (this.phaseT > 1.45) {
        this.phase = 'fight';
        this.phaseT = 0;
        this.setBanner('FIGHT!', '', '#ff4b3a', 0.95);
        audio.bell();
      }
      return;
    }

    if (this.phase === 'fight') {
      this.time = Math.max(0, this.time - sdt);
      if (this.time <= 0) this.timeOver();
      this.p1.update(sdt, (intents && intents[0]) || EMPTY, this.p2, this);
      this.p2.update(sdt, (intents && intents[1]) || EMPTY, this.p1, this);
      this.separate();
      this.updateProjectiles(sdt);
      this.updateCamera(sdt);
      return;
    }

    if (this.phase === 'ko') {
      this.p1.update(sdt, EMPTY, this.p2, this);
      this.p2.update(sdt, EMPTY, this.p1, this);
      this.separate();
      this.updateProjectiles(sdt);
      this.updateCamera(sdt);
      if (this.phaseT > 2.7) this.advance();
      return;
    }

    // matchend: keep the scene alive under the result overlay
    this.p1.animTime += sdt;
    this.p2.animTime += sdt;
    fx.update(sdt);
    this.updateCamera(sdt);
  }

  timeOver() {
    if (this.phase !== 'fight') return;
    const a = this.p1.hp / this.p1.maxHp;
    const b = this.p2.hp / this.p2.maxHp;
    const winner = a >= b ? 0 : 1;
    this.finishRound(winner, 'TIME UP', false);
  }

  finishRound(winnerSide, label, ko) {
    if (this.phase !== 'fight') return;
    this.phase = 'ko';
    this.phaseT = 0;
    this.wins[winnerSide]++;
    this.koWinner = winnerSide;
    const wf = winnerSide === 0 ? this.p1 : this.p2;
    wf.victory = true;
    const perfect = wf.hp >= wf.maxHp;
    this.setBanner(label, perfect ? 'PERFECT' : '', ko ? '#ff3b30' : '#f6c75a', 2.4);
    this.cam.shake = Math.max(this.cam.shake, ko ? 26 : 10);
    if (ko) audio.ko();
    else audio.bell();
  }

  advance() {
    if (this.wins[this.koWinner] >= WINS_NEEDED) {
      this.phase = 'matchend';
      this.finished = true;
      this.winner = this.koWinner;
      this.setBanner('', '', '#ffffff', 0);
      return;
    }
    this.round++;
    this.startRound();
  }

  spawnProjectile(owner) {
    this.projectiles.push(new Projectile(owner));
    audio.fire();
    fx.burst(owner.x + owner.facing * 84, owner.y + 282, owner.char.pal.aura, 9, 0.5);
  }

  onSuper(f) {
    this.superBy = f;
    this.superFlash = 1;
    this.hitstop = Math.max(this.hitstop, 0.26);
    this.cam.shake = Math.max(this.cam.shake, 18);
    fx.burst(f.x + f.facing * 40, f.y + 208, f.char.pal.aura, 26, 1.3);
    audio.super();
  }

  resolveHit(attacker, defender, mv, box) {
    if (defender.ko || defender.invuln > 0 || this.phase === 'matchend') return;
    const dir = attacker.facing;
    const cx = box.x + box.w / 2;
    const cy = clamp(defender.y + 250, box.y + 12, box.y + Math.max(16, box.h - 12));
    const blocked = defender.blocking && !defender.air && !defender.action;
    const meter = mv.meter || 8;

    if (blocked) {
      defender.hp = Math.max(1, defender.hp - mv.damage * 0.1 * attacker.char.power);
      defender.vx = dir * (mv.push || 80) * 0.55;
      this.hitstop = Math.max(this.hitstop, (mv.hitstop || 0.06) * 0.6);
      this.cam.shake = Math.max(this.cam.shake, 5);
      fx.block(cx, cy, '#9fe8ff');
      audio.block();
      attacker.power = Math.min(MAX_POWER, attacker.power + meter * 0.5);
      defender.power = Math.min(MAX_POWER, defender.power + meter * 0.55);
      return;
    }

    const wasStunned = defender.stun > 0.02;
    defender.hp = Math.max(0, defender.hp - mv.damage * attacker.char.power);
    defender.hitFlash = 1;
    defender.stun = mv.hitstun || 0.3;
    defender.stunMax = defender.stun;
    defender.action = null;
    defender.blocking = false;
    defender.crouch = false;
    defender.combo = 0;
    defender.victory = false;
    defender.vx = dir * (mv.push || 90);
    defender.facing = -dir;

    if (mv.launch) {
      defender.air = true;
      defender.vy = mv.launch;
      defender.y = Math.max(defender.y, 4);
    } else if (mv.knockdown) {
      defender.stun = 0.95;
      defender.stunMax = 0.95;
      defender.vx = dir * 260;
    }

    attacker.combo = wasStunned ? attacker.combo + 1 : 1;
    attacker.comboTimer = 1.5;
    attacker.power = Math.min(MAX_POWER, attacker.power + meter);
    defender.power = Math.min(MAX_POWER, defender.power + meter * 0.45);

    const strength = clamp((mv.damage || 60) / 110, 0.4, 1.7);
    fx.hit(cx, cy, strength, attacker.char.pal.glow);
    this.hitstop = Math.max(this.hitstop, mv.hitstop || 0.06);
    this.cam.shake = Math.max(this.cam.shake, 7 + strength * 12);
    if (mv.damage >= 95) audio.heavy();
    else if (mv.damage >= 65) audio.kick();
    else audio.jab();

    if (defender.hp <= 0) {
      defender.ko = true;
      defender.air = true;
      defender.vy = 760;
      defender.vx = dir * 330;
      defender.stun = 0;
      defender.action = null;
      this.finishRound(attacker.side, 'K.O.', true);
    }
  }

  updateProjectiles(dt) {
    for (const p of this.projectiles) if (!p.dead) p.update(dt, this);
    this.projectiles = this.projectiles.filter((p) => !p.dead);
  }

  separate() {
    const minD = 124;
    const d = this.p2.x - this.p1.x;
    const ad = Math.abs(d);
    if (ad < minD) {
      const push = (minD - ad) / 2 + 0.01;
      const s = d >= 0 ? 1 : -1;
      this.p1.x = clamp(this.p1.x - s * push, ARENA.min, ARENA.max);
      this.p2.x = clamp(this.p2.x + s * push, ARENA.min, ARENA.max);
    }
  }

  updateCamera(dt) {
    const mid = (this.p1.x + this.p2.x) / 2;
    const sep = Math.abs(this.p1.x - this.p2.x);
    let zoom = lerp(1.14, 0.9, clamp((sep - 200) / 900, 0, 1));
    if (this.superFlash > 0) zoom += 0.14 * this.superFlash;
    const target = clamp(mid, ARENA.camMin, ARENA.camMax);
    const kx = 1 - Math.pow(0.0012, dt);
    const kz = 1 - Math.pow(0.006, dt);
    this.cam.x += (target - this.cam.x) * kx;
    this.cam.zoom += (zoom - this.cam.zoom) * kz;
    this.cam.shakeX = (Math.random() - 0.5) * this.cam.shake * 2;
    this.cam.shakeY = (Math.random() - 0.5) * this.cam.shake * 2;
  }

  drawShadow(ctx, f) {
    const k = clamp(1 - f.y / 780, 0.42, 1);
    ctx.save();
    ctx.translate(f.x, 0);
    ctx.scale(1, 0.4);
    const g = ctx.createRadialGradient(0, 0, 2, 0, 0, 74 * k);
    g.addColorStop(0, 'rgba(0,0,0,0.5)');
    g.addColorStop(0.65, 'rgba(0,0,0,0.2)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(0, 0, 74 * k, 0, TAU);
    ctx.fill();
    ctx.restore();
  }

  drawWorld(ctx) {
    ctx.save();
    ctx.translate(VIEW.w / 2 + this.cam.shakeX, VIEW.ground + this.cam.shakeY);
    ctx.scale(this.cam.zoom, -this.cam.zoom);
    ctx.translate(-this.cam.x, 0);

    this.drawShadow(ctx, this.p1);
    this.drawShadow(ctx, this.p2);

    const order = [this.p1, this.p2].sort((a, b) => a.y - b.y);
    for (const f of order) f.draw(ctx);
    for (const p of this.projectiles) p.draw(ctx);
    fx.draw(ctx);

    ctx.restore();
  }
}
