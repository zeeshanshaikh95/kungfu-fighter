import { TAU, rand, rgba, clamp, easeOut } from './util.js';

// Everything here lives in world space (y up) and is drawn under the camera
// transform, so effects stay glued to the fighters while the camera moves.

class FX {
  constructor() {
    this.parts = [];
    this.flashes = [];
    this.rings = [];
    this.lines = [];
  }

  clear() {
    this.parts.length = 0;
    this.flashes.length = 0;
    this.rings.length = 0;
    this.lines.length = 0;
  }

  hit(x, y, strength, color = '#ffd27a') {
    const n = Math.round(9 + strength * 13);
    for (let i = 0; i < n; i++) {
      const a = rand(0, TAU);
      const sp = rand(280, 1000) * (0.55 + strength * 0.55);
      this.parts.push({
        x, y,
        vx: Math.cos(a) * sp,
        vy: Math.sin(a) * sp,
        life: rand(0.16, 0.42),
        max: 0.42,
        size: rand(1.8, 4.6),
        color: i % 3 === 0 ? '#ffffff' : color,
        type: 'spark',
        grav: 900,
        drag: 2.4,
        rot: 0,
        spin: 0,
      });
    }
    this.flashes.push({ x, y, t: 0, dur: 0.24, size: 44 + strength * 46, color, rot: rand(-0.5, 0.5) });
    this.rings.push({ x, y, t: 0, dur: 0.34, r0: 10, r1: 52 + strength * 44, color, width: 7 });
  }

  block(x, y, color = '#7fd8ff') {
    for (let i = 0; i < 10; i++) {
      const a = rand(-1.1, 1.1);
      const sp = rand(180, 520);
      this.parts.push({
        x, y,
        vx: Math.cos(a) * sp,
        vy: Math.sin(a) * sp,
        life: rand(0.14, 0.3),
        max: 0.3,
        size: rand(1.6, 3.4),
        color,
        type: 'spark',
        grav: 700,
        drag: 2.6,
        rot: 0,
        spin: 0,
      });
    }
    this.rings.push({ x, y, t: 0, dur: 0.26, r0: 14, r1: 44, color, width: 5 });
    this.flashes.push({ x, y, t: 0, dur: 0.16, size: 30, color, rot: 0 });
  }

  dust(x, y, n = 8, color = '#d6c4b2') {
    for (let i = 0; i < n; i++) {
      this.parts.push({
        x: x + rand(-22, 22),
        y: y + rand(0, 6),
        vx: rand(-140, 140),
        vy: rand(30, 150),
        life: rand(0.3, 0.7),
        max: 0.7,
        size: rand(6, 16),
        color,
        type: 'dot',
        grav: -40,
        drag: 2.2,
        rot: 0,
        spin: 0,
      });
    }
  }

  chi(x, y, color, n = 2) {
    for (let i = 0; i < n; i++) {
      this.parts.push({
        x: x + rand(-10, 10),
        y: y + rand(-12, 12),
        vx: rand(-60, 20),
        vy: rand(-30, 60),
        life: rand(0.2, 0.5),
        max: 0.5,
        size: rand(3, 9),
        color,
        type: 'dot',
        grav: -20,
        drag: 1.4,
        rot: 0,
        spin: 0,
      });
    }
  }

  burst(x, y, color, n = 24, power = 1) {
    for (let i = 0; i < n; i++) {
      const a = rand(0, TAU);
      const sp = rand(200, 900) * power;
      this.parts.push({
        x, y,
        vx: Math.cos(a) * sp,
        vy: Math.sin(a) * sp,
        life: rand(0.3, 0.8),
        max: 0.8,
        size: rand(2, 6),
        color,
        type: 'spark',
        grav: 600,
        drag: 1.6,
        rot: 0,
        spin: 0,
      });
    }
    this.rings.push({ x, y, t: 0, dur: 0.5, r0: 16, r1: 84 * power, color, width: 9 });
  }

  /** Horizontal streak used for dashes and super start-ups. */
  speedLine(x, y, dir, color = '#ffffff') {
    this.lines.push({ x, y: y + rand(-90, 120), len: rand(120, 320), t: 0, dur: 0.28, dir, color });
  }

  update(dt) {
    for (let i = this.parts.length - 1; i >= 0; i--) {
      const p = this.parts[i];
      p.life -= dt;
      if (p.life <= 0) {
        this.parts.splice(i, 1);
        continue;
      }
      p.vy -= (p.grav || 0) * dt;
      const d = Math.max(0, 1 - (p.drag || 0) * dt);
      p.vx *= d;
      p.vy *= d;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      if (p.y < 0) {
        p.y = 0;
        p.vy *= -0.3;
      }
    }
    for (let i = this.flashes.length - 1; i >= 0; i--) {
      const f = this.flashes[i];
      f.t += dt;
      if (f.t >= f.dur) this.flashes.splice(i, 1);
    }
    for (let i = this.rings.length - 1; i >= 0; i--) {
      const r = this.rings[i];
      r.t += dt;
      if (r.t >= r.dur) this.rings.splice(i, 1);
    }
    for (let i = this.lines.length - 1; i >= 0; i--) {
      const l = this.lines[i];
      l.t += dt;
      if (l.t >= l.dur) this.lines.splice(i, 1);
    }
  }

  draw(ctx) {
    // speed lines
    for (const l of this.lines) {
      const k = 1 - l.t / l.dur;
      const g = ctx.createLinearGradient(l.x - l.len * l.dir, 0, l.x, 0);
      g.addColorStop(0, rgba(l.color, 0));
      g.addColorStop(1, rgba(l.color, 0.5 * k));
      ctx.strokeStyle = g;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(l.x - l.len * l.dir, l.y);
      ctx.lineTo(l.x, l.y);
      ctx.stroke();
    }

    // rings
    for (const r of this.rings) {
      const k = r.t / r.dur;
      const rad = r.r0 + (r.r1 - r.r0) * easeOut(k);
      ctx.beginPath();
      ctx.arc(r.x, r.y, rad, 0, TAU);
      ctx.strokeStyle = rgba(r.color, (1 - k) * 0.8);
      ctx.lineWidth = r.width * (1 - k) + 1;
      ctx.stroke();
    }

    // particles
    for (const p of this.parts) {
      const a = clamp(p.life / p.max, 0, 1);
      if (p.type === 'spark') {
        const len = Math.min(48, Math.hypot(p.vx, p.vy) * 0.035);
        const ang = Math.atan2(p.vy, p.vx);
        ctx.beginPath();
        ctx.moveTo(p.x, p.y);
        ctx.lineTo(p.x - Math.cos(ang) * len, p.y - Math.sin(ang) * len);
        ctx.strokeStyle = rgba(p.color, a);
        ctx.lineWidth = p.size;
        ctx.lineCap = 'round';
        ctx.stroke();
      } else {
        const g = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, p.size);
        g.addColorStop(0, rgba(p.color, a * 0.85));
        g.addColorStop(1, rgba(p.color, 0));
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size, 0, TAU);
        ctx.fill();
      }
    }

    // impact stars
    for (const f of this.flashes) {
      const k = f.t / f.dur;
      const alpha = 1 - k;
      const s = f.size * (0.65 + easeOut(k) * 0.55);
      ctx.save();
      ctx.translate(f.x, f.y);
      ctx.rotate(f.rot);

      const g = ctx.createRadialGradient(0, 0, 0, 0, 0, s);
      g.addColorStop(0, rgba('#ffffff', 0.95 * alpha));
      g.addColorStop(0.32, rgba(f.color, 0.7 * alpha));
      g.addColorStop(1, rgba(f.color, 0));
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(0, 0, s, 0, TAU);
      ctx.fill();

      ctx.beginPath();
      const spikes = 11;
      for (let i = 0; i < spikes * 2; i++) {
        const a = (i / (spikes * 2)) * TAU;
        const r = i % 2 === 0 ? s * 0.92 : s * 0.24;
        const px = Math.cos(a) * r;
        const py = Math.sin(a) * r;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fillStyle = rgba('#ffffff', 0.75 * alpha);
      ctx.fill();
      ctx.restore();
    }
  }
}

export const fx = new FX();
