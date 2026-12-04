// World is measured in "design units": a fighter is roughly 370 units tall,
// the ground line sits at VIEW.ground and y points up.

export const VIEW = { w: 1600, h: 900, ground: 762 };

export const ARENA = { min: -680, max: 680, camMin: -250, camMax: 250 };

export const GRAVITY = 2650;
export const JUMP_V = 1180;
export const WALK_SPEED = 300;
export const MAX_POWER = 100;
export const ROUND_TIME = 99;
export const WINS_NEEDED = 2;
export const MAX_HP_BAR = 1000;

export const CHARACTERS = [
  {
    id: 'kaze',
    name: 'KAZE',
    epithet: 'The Wind Blade',
    style: 'Shotokan Karate',
    origin: 'Japan',
    blurb: 'Balanced striker. Fast jabs, clean roundhouse, honest damage.',
    speed: 1.05,
    power: 1.0,
    jump: 1.02,
    bodyScale: 1.0,
    maxHp: 1000,
    projectile: 'orb',
    stats: { power: 7, speed: 8, reach: 7 },
    pal: {
      skin: '#f2c6a0', skinDark: '#c68f68', hair: '#1b1c26',
      cloth: '#f8faff', clothDark: '#c2cbdd', clothLight: '#ffffff', pants: '#2c3448',
      trim: '#e03a33', trimDark: '#8f1d1a', shoe: '#242938',
      eye: '#22232c', aura: '#ff8a3d', glow: '#ffd27a',
    },
    look: { robe: 'gi', hair: 'spiky', band: '#e03a33', accessory: 'ribbon' },
  },
  {
    id: 'ren',
    name: 'REN',
    epithet: 'Shadow Fang',
    style: 'Ninjutsu',
    origin: 'China',
    blurb: 'Fast and slippery. Best mobility, weak armour, bleeds meter quickly.',
    speed: 1.13,
    power: 0.92,
    jump: 1.1,
    bodyScale: 0.98,
    maxHp: 920,
    projectile: 'shuriken',
    stats: { power: 6, speed: 10, reach: 6 },
    pal: {
      skin: '#e3b28c', skinDark: '#b07c56', hair: '#101018',
      cloth: '#3a4276', clothDark: '#232a4e', clothLight: '#5a63a8', pants: '#1e2544',
      trim: '#e0423a', trimDark: '#8c1f1c', shoe: '#141726',
      eye: '#9bf2ff', aura: '#5fd8ff', glow: '#a8f2ff',
    },
    look: { robe: 'suit', hair: 'mask', band: '#e0423a', accessory: 'scarf' },
  },
  {
    id: 'mei',
    name: 'MEI',
    epithet: 'Crimson Lotus',
    style: 'Yiquan',
    origin: 'China',
    blurb: 'Long legs, long range. Whiff a kick and you will pay for it.',
    speed: 1.07,
    power: 0.97,
    jump: 1.05,
    bodyScale: 0.95,
    maxHp: 960,
    projectile: 'ring',
    stats: { power: 7, speed: 8, reach: 9 },
    pal: {
      skin: '#f6cdaa', skinDark: '#cf9a72', hair: '#171420',
      cloth: '#c82a44', clothDark: '#8c1529', clothLight: '#ef5b71', pants: '#f0bd97',
      trim: '#f7c95f', trimDark: '#b98a25', shoe: '#2a1a22',
      eye: '#2a1c22', aura: '#ff5b8a', glow: '#ffb3c9',
    },
    look: { robe: 'qipao', hair: 'buns', band: '#f7c95f', accessory: 'tails' },
  },
  {
    id: 'bo',
    name: 'BO',
    epithet: 'Iron Mountain',
    style: 'Shaolin',
    origin: 'China',
    blurb: 'Heavy hitter. Slow start-up, huge health, launches on contact.',
    speed: 0.9,
    power: 1.16,
    jump: 0.9,
    bodyScale: 1.12,
    maxHp: 1120,
    projectile: 'orb',
    stats: { power: 10, speed: 5, reach: 8 },
    pal: {
      skin: '#c98f63', skinDark: '#9a6238', hair: '#1a1410',
      cloth: '#e08a2e', clothDark: '#a45a15', clothLight: '#f6b25c', pants: '#b9691f',
      trim: '#f2cf7a', trimDark: '#a98324', shoe: '#3a2416',
      eye: '#20140d', aura: '#ffb43d', glow: '#ffe0a0',
    },
    look: { robe: 'monk', hair: 'bald', band: '#f2cf7a', accessory: 'beads' },
  },
];

export function getChar(id) {
  return CHARACTERS.find((c) => c.id === id) || CHARACTERS[0];
}

// hitbox x is measured forward from the fighter centre, y up from the feet.
// Timings are in seconds at speed 1.0 and are scaled by the fighter's speed.
export const MOVES = {
  lp: {
    id: 'lp', name: 'Jab', pose: 'lp',
    startup: 0.07, active: 0.06, recovery: 0.15,
    damage: 46, hitstun: 0.24, blockstun: 0.12, hitstop: 0.05,
    push: 70, meter: 8, sfx: 'jab', lunge: 40,
    hitbox: { x: 30, y: 292, w: 98, h: 46 },
  },
  hp: {
    id: 'hp', name: 'Straight', pose: 'hp',
    startup: 0.12, active: 0.08, recovery: 0.22,
    damage: 92, hitstun: 0.34, blockstun: 0.18, hitstop: 0.085,
    push: 140, meter: 13, sfx: 'heavy', lunge: 110,
    hitbox: { x: 34, y: 288, w: 116, h: 62 },
  },
  lk: {
    id: 'lk', name: 'Low Kick', pose: 'lk',
    startup: 0.09, active: 0.07, recovery: 0.17,
    damage: 54, hitstun: 0.26, blockstun: 0.12, hitstop: 0.055,
    push: 85, meter: 9, sfx: 'kick', lunge: 60,
    hitbox: { x: 30, y: 148, w: 106, h: 80 },
  },
  hk: {
    id: 'hk', name: 'Roundhouse', pose: 'hk',
    startup: 0.15, active: 0.09, recovery: 0.26,
    damage: 106, hitstun: 0.38, blockstun: 0.2, hitstop: 0.09,
    push: 160, meter: 15, sfx: 'heavy', lunge: 130,
    hitbox: { x: 28, y: 258, w: 122, h: 96 },
  },
  sweep: {
    id: 'sweep', name: 'Sweep', pose: 'sweep', low: true,
    startup: 0.16, active: 0.09, recovery: 0.3,
    damage: 78, hitstun: 0.44, blockstun: 0.2, hitstop: 0.09,
    push: 110, meter: 11, sfx: 'kick', knockdown: true, lunge: 90,
    hitbox: { x: 24, y: 6, w: 132, h: 70 },
  },
  airkick: {
    id: 'airkick', name: 'Jump Kick', pose: 'airkick', air: true,
    startup: 0.07, active: 0.16, recovery: 0.16,
    damage: 72, hitstun: 0.3, blockstun: 0.16, hitstop: 0.07,
    push: 120, meter: 10, sfx: 'kick',
    hitbox: { x: 22, y: 96, w: 118, h: 96 },
  },
  fire: {
    id: 'fire', name: 'Chi Blast', pose: 'fire', projectile: true, spawnAt: 0.52,
    startup: 0.22, active: 0.05, recovery: 0.32,
    damage: 84, hitstun: 0.34, blockstun: 0.2, hitstop: 0.07,
    push: 140, meter: 10, sfx: 'fire',
    hitbox: { x: 0, y: 0, w: 0, h: 0 },
  },
  rise: {
    id: 'rise', name: 'Rising Fist', pose: 'rise', antiair: true,
    startup: 0.15, active: 0.13, recovery: 0.34,
    damage: 98, hitstun: 0.44, blockstun: 0.18, hitstop: 0.09,
    push: 70, launch: 980, meter: 13, sfx: 'heavy', lunge: 90,
    hitbox: { x: 20, y: 236, w: 108, h: 178 },
  },
  super: {
    id: 'super', name: 'Ultimate Art', pose: 'super', cost: MAX_POWER,
    startup: 0.24, active: 0.92, recovery: 0.34,
    damage: 0, meter: 0, sfx: 'super', push: 0,
    hitbox: { x: 0, y: 0, w: 0, h: 0 },
    hits: [
      { at: 0.3, damage: 44, hitstun: 0.28, blockstun: 0.14, hitstop: 0.05, push: 10, hitbox: { x: 4, y: 190, w: 160, h: 190 } },
      { at: 0.42, damage: 44, hitstun: 0.28, blockstun: 0.14, hitstop: 0.05, push: 10, hitbox: { x: 4, y: 190, w: 160, h: 190 } },
      { at: 0.54, damage: 52, hitstun: 0.28, blockstun: 0.14, hitstop: 0.06, push: 10, hitbox: { x: 4, y: 190, w: 160, h: 190 } },
      { at: 0.66, damage: 52, hitstun: 0.28, blockstun: 0.14, hitstop: 0.06, push: 10, hitbox: { x: 4, y: 190, w: 160, h: 190 } },
      { at: 0.84, damage: 132, hitstun: 0.6, blockstun: 0.3, hitstop: 0.17, push: 460, launch: 1000, hitbox: { x: 0, y: 170, w: 178, h: 240 } },
    ],
  },
};

export const DIFFICULTIES = [
  { id: 'easy', label: 'ROOKIE', think: 0.34, block: 0.3, aggression: 0.45, superChance: 0.35, reaction: 0.3 },
  { id: 'normal', label: 'NORMAL', think: 0.22, block: 0.55, aggression: 0.68, superChance: 0.7, reaction: 0.18 },
  { id: 'hard', label: 'MASTER', think: 0.14, block: 0.8, aggression: 0.85, superChance: 0.95, reaction: 0.09 },
];
