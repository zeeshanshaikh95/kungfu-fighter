import { rand, chance, clamp } from './util.js';

export function makeAI(difficulty) {
  return {
    diff: difficulty,
    think: 0,
    cool: 0,
    blockT: 0,
    plan: 'approach',
    jumpCool: 0,
  };
}

function neutral() {
  return {
    left: false, right: false, up: false, down: false,
    lp: false, lk: false, hp: false, hk: false,
    special: false, super: false, fwd: false, back: false,
  };
}

export function aiIntent(ai, self, opp, match, dt) {
  const out = neutral();
  const d = ai.diff;
  if (match.phase !== 'fight' || self.ko || self.victory) return out;

  ai.cool = Math.max(0, ai.cool - dt);
  ai.jumpCool = Math.max(0, ai.jumpCool - dt);
  ai.think -= dt;

  const dist = Math.abs(opp.x - self.x);
  const toward = opp.x > self.x ? 1 : -1;
  const fwdKey = toward > 0 ? 'right' : 'left';
  const backKey = toward > 0 ? 'left' : 'right';

  // duck under an incoming fireball
  const incoming = match.projectiles.find((p) => p.owner === opp);
  if (incoming && Math.abs(incoming.x - self.x) < 260 && ai.jumpCool <= 0 && chance(0.09)) {
    out.up = true;
    ai.jumpCool = 0.9;
  }

  if (ai.think <= 0) {
    ai.think = d.think * rand(0.65, 1.35);
    const r = Math.random();
    const hpFrac = self.hp / self.maxHp;

    if (opp.air && dist < 250 && r < 0.6) ai.plan = 'antiair';
    else if (self.power >= 100 && dist < 300 && r < d.superChance) ai.plan = 'super';
    else if (dist > 560) ai.plan = r < 0.28 ? 'fireball' : 'approach';
    else if (dist > 300) ai.plan = r < d.aggression ? 'approach' : r < 0.6 ? 'fireball' : 'wait';
    else if (dist > 165) ai.plan = r < d.aggression ? 'approach' : r < 0.82 ? 'attack' : 'block';
    else ai.plan = r < d.aggression ? 'attack' : r < 0.86 ? 'block' : 'retreat';

    if (hpFrac < 0.22 && hpFrac < opp.hp / opp.maxHp && r < 0.35) ai.plan = 'retreat';
  }

  // guard when the opponent commits to something
  if (opp.action && dist < 300 && !self.action && !self.air && chance(d.block * dt * 16)) {
    ai.blockT = 0.3;
  }
  if (ai.blockT > 0) {
    ai.blockT -= dt;
    out[backKey] = true;
    return out;
  }

  switch (ai.plan) {
    case 'approach':
      if (dist > 112) out[fwdKey] = true;
      if (dist > 340 && ai.jumpCool <= 0 && chance(dt * 0.55)) {
        out.up = true;
        ai.jumpCool = 1.6;
      }
      break;
    case 'retreat':
      out[backKey] = true;
      break;
    case 'block':
      out[backKey] = true;
      break;
    case 'antiair':
      out.down = true;
      if (ai.cool <= 0) {
        out.special = true;
        ai.cool = 0.9;
        ai.plan = 'approach';
      }
      break;
    case 'fireball':
      if (ai.cool <= 0 && dist > 280) {
        out.special = true;
        ai.cool = rand(0.8, 1.4);
      } else {
        out[fwdKey] = true;
      }
      break;
    case 'super':
      if (ai.cool <= 0) {
        out.super = true;
        ai.cool = 1.4;
        ai.plan = 'approach';
      }
      break;
    case 'attack':
      if (ai.cool <= 0 && dist < 250) {
        const r = Math.random();
        if (dist < 148) {
          if (r < 0.24) out.lp = true;
          else if (r < 0.46) out.hp = true;
          else if (r < 0.62) out.lk = true;
          else if (r < 0.82) out.hk = true;
          else {
            out.down = true;
            out.hk = true;
          }
        } else if (r < 0.34) out.hk = true;
        else if (r < 0.62) out.lk = true;
        else if (r < 0.82) out.hp = true;
        else {
          out.down = true;
          out.hk = true;
        }
        ai.cool = rand(0.26, 0.58) / (0.7 + d.aggression * 0.5);
        ai.plan = Math.random() < 0.45 ? 'approach' : 'wait';
      } else if (dist > 130) {
        out[fwdKey] = true;
      }
      break;
    default:
      if (dist > 320 && chance(dt * 0.4)) out[fwdKey] = true;
  }

  // jump-in attack
  if (self.air && !self.action && dist < 260 && chance(dt * 5)) out.hk = true;

  return out;
}
