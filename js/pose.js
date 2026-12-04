import { clamp, lerp, easeInOut } from './util.js';

// Bone lengths in world units. The stance hip sits at 188 so the legs are
// always slightly bent, which keeps the silhouette alive instead of rigid.
export const BONES = {
  torso: 112,
  upperArm: 64,
  foreArm: 58,
  thigh: 106,
  shin: 104,
  headR: 30,
};

export const STANCE = {
  hipX: -2,
  hipY: 196,
  lean: 0.14,
  twist: 0,
  handF: [78, 292],
  handB: [24, 308],
  footF: [58, 0],
  footB: [-66, 0],
  headOff: [0, 0],
  armBendF: -1,
  armBendB: -1,
  kneeBendF: 1,
  kneeBendB: 1,
};

function ik(root, target, l1, l2, bend) {
  let dx = target[0] - root[0];
  let dy = target[1] - root[1];
  let d = Math.hypot(dx, dy) || 0.001;
  const maxD = l1 + l2 - 0.01;
  if (d > maxD) {
    dx = (dx / d) * maxD;
    dy = (dy / d) * maxD;
    d = maxD;
  }
  const base = Math.atan2(dy, dx);
  const cos = clamp((d * d + l1 * l1 - l2 * l2) / (2 * d * l1), -1, 1);
  const off = Math.acos(cos);
  const a = base + bend * off;
  return {
    joint: [root[0] + Math.cos(a) * l1, root[1] + Math.sin(a) * l1],
    end: [root[0] + dx, root[1] + dy],
  };
}

export function resolvePose(p) {
  const a = p.lean + (p.bodyRot || 0);
  const u = [Math.sin(a), Math.cos(a)];
  const f = [Math.cos(a), -Math.sin(a)];
  const hip = [p.hipX, p.hipY];
  const neck = [hip[0] + u[0] * BONES.torso, hip[1] + u[1] * BONES.torso];

  const tw = p.twist || 0;
  const shoulderF = [
    neck[0] + f[0] * (9 + tw * 40) + u[0] * 3,
    neck[1] + f[1] * (9 + tw * 40) + u[1] * 3,
  ];
  const shoulderB = [
    neck[0] - f[0] * (11 - tw * 34) - u[0] * 5,
    neck[1] - f[1] * (11 - tw * 34) - u[1] * 5,
  ];

  const hx = p.headOff ? p.headOff[0] : 0;
  const hy = p.headOff ? p.headOff[1] : 0;
  const head = [
    neck[0] + u[0] * (36 + hy) + f[0] * (6 + hx),
    neck[1] + u[1] * (36 + hy) + f[1] * (6 + hx),
  ];

  const hipF = [hip[0] + f[0] * 10, hip[1] + f[1] * 10 - 4];
  const hipB = [hip[0] - f[0] * 12, hip[1] - f[1] * 12 - 4];

  const armF = ik(shoulderF, p.handF, BONES.upperArm, BONES.foreArm, p.armBendF ?? -1);
  const armB = ik(shoulderB, p.handB, BONES.upperArm, BONES.foreArm, p.armBendB ?? -1);
  const legF = ik(hipF, p.footF, BONES.thigh, BONES.shin, p.kneeBendF ?? 1);
  const legB = ik(hipB, p.footB, BONES.thigh, BONES.shin, p.kneeBendB ?? 1);

  return {
    hip,
    neck,
    head,
    u,
    f,
    lean: a,
    shoulderF,
    shoulderB,
    elbowF: armF.joint,
    handF: armF.end,
    elbowB: armB.joint,
    handB: armB.end,
    hipF,
    hipB,
    kneeF: legF.joint,
    footF: legF.end,
    kneeB: legB.joint,
    footB: legB.end,
  };
}

export function idlePose(t) {
  const b = Math.sin(t * 2.3);
  return {
    ...STANCE,
    hipY: 196 + b * 2.4,
    hipX: -2 + b * 1.2,
    lean: 0.14 + b * 0.012,
    handF: [78 + b * 2.5, 292 + b * 3.2],
    handB: [24 - b * 1.5, 308 + b * 2.2],
  };
}

export function walkPose(phase, dir = 1) {
  const s = Math.sin(phase);
  return {
    ...STANCE,
    hipY: 194 + Math.abs(s) * 5,
    hipX: -2 + s * 3,
    lean: 0.15 + Math.abs(s) * 0.04,
    footF: [58 + s * 34 * dir, Math.max(0, s) * 22 * dir],
    footB: [-66 - s * 34 * dir, Math.max(0, -s) * 22 * dir],
    handF: [78 - s * 7, 292 + Math.abs(s) * 4],
    handB: [24 + s * 7, 308],
  };
}

export function crouchPose(t) {
  const b = Math.sin(t * 2.6) * 1.6;
  return {
    ...STANCE,
    hipY: 126 + b,
    lean: 0.36,
    handF: [64, 206],
    handB: [10, 222],
    footF: [74, 0],
    footB: [-74, 0],
    headOff: [-3, 0],
  };
}

export function blockPose(t, crouching = false) {
  if (crouching) {
    return { ...crouchPose(t), handF: [62, 236], handB: [40, 252], elbowF: -1, elbowB: -1 };
  }
  return {
    ...STANCE,
    hipY: 192,
    lean: -0.02,
    handF: [58, 302],
    handB: [42, 322],
    footF: [50, 0],
    footB: [-72, 0],
  };
}

export function jumpPose(vy, t = 0) {
  const up = clamp(vy / 900, -1, 1);
  return {
    ...STANCE,
    hipY: 194,
    lean: 0.06,
    handF: [58, 302 - up * 12],
    handB: [-28, 284],
    footF: [48, 92 - up * 8],
    footB: [-58, 60],
  };
}

export function hurtPose(t) {
  const k = clamp(t, 0, 1);
  return {
    ...STANCE,
    hipY: 190,
    lean: -0.32,
    headOff: [-7, 0],
    handF: [44, 322],
    handB: [-38, 300],
    footF: [38, 0],
    footB: [-88, 0],
    bodyRot: -0.06 * (1 - k),
  };
}

export function koPose(t) {
  const k = easeInOut(clamp(t / 0.55, 0, 1));
  return {
    ...STANCE,
    hipY: lerp(188, 34, k),
    lean: lerp(0.14, 1.3, k),
    handF: [lerp(76, 92, k), lerp(288, 26, k)],
    handB: [lerp(22, 10, k), lerp(304, 12, k)],
    footF: [lerp(66, 22, k), 0],
    footB: [lerp(-74, -60, k), 0],
    headOff: [lerp(0, 8, k), lerp(0, -6, k)],
  };
}

export function dashPose(t, back = false) {
  const k = Math.sin(clamp(t, 0, 1) * Math.PI);
  return {
    ...STANCE,
    hipY: 178,
    lean: back ? -0.26 : 0.42,
    handF: back ? [40, 330] : [-30, 250],
    handB: back ? [-46, 310] : [-60, 272],
    footF: [66 + k * 18, k * 16],
    footB: [-74 - k * 12, k * 8],
  };
}

export function winPose(t) {
  const b = Math.sin(t * 2.6);
  return {
    ...STANCE,
    hipY: 190 + b * 2,
    lean: -0.1,
    handF: [60, 372 + b * 5],
    handB: [-26, 330 + b * 4],
    footF: [58, 0],
    footB: [-80, 0],
    headOff: [4, 0],
  };
}

export function airKickPose(t) {
  return {
    ...STANCE,
    hipY: 196,
    lean: 0.2,
    handF: [50, 322],
    handB: [-34, 282],
    footF: [148, 148],
    footB: [-40, 108],
  };
}

// Each entry is [normalised time, partial pose]. Partials are merged over the
// fighting stance, then cross-faded, so a move only describes what changes.
const TIMELINES = {
  lp: [
    [0.0, {}],
    [0.16, { handF: [38, 276], twist: -0.12, lean: 0.1 }],
    [0.3, { handF: [156, 296], twist: 0.34, lean: 0.2, hipX: 4, footF: [80, 0] }],
    [0.5, { handF: [152, 296], twist: 0.32, lean: 0.19, hipX: 4 }],
    [1.0, {}],
  ],
  hp: [
    [0.0, {}],
    [0.22, { handB: [-34, 286], twist: -0.3, lean: 0.06 }],
    [0.42, { handB: [172, 288], twist: 0.42, lean: 0.26, hipX: 8, hipY: 184, footF: [92, 0], footB: [-58, 0] }],
    [0.62, { handB: [168, 290], twist: 0.4, lean: 0.25, hipX: 8, hipY: 186 }],
    [1.0, {}],
  ],
  lk: [
    [0.0, {}],
    [0.2, { footF: [54, 118], hipY: 198, lean: -0.04 }],
    [0.36, { footF: [178, 182], hipY: 184, lean: -0.22, handF: [58, 308], handB: [-16, 292] }],
    [0.6, { footF: [172, 178], lean: -0.2 }],
    [1.0, {}],
  ],
  hk: [
    [0.0, {}],
    [0.26, { footF: [66, 86], lean: -0.06, twist: -0.18 }],
    [0.44, { footF: [196, 270], lean: -0.34, hipY: 200, twist: 0.34, handB: [-52, 306], handF: [38, 330] }],
    [0.66, { footF: [190, 264], lean: -0.3 }],
    [1.0, {}],
  ],
  sweep: [
    [0.0, { hipY: 130, lean: 0.3, handF: [62, 214], handB: [6, 226], footF: [74, 0], footB: [-74, 0] }],
    [0.3, { hipY: 120, lean: 0.36, footF: [152, 14], handB: [-24, 168] }],
    [0.5, { hipY: 110, lean: 0.42, footF: [218, 8], handB: [-70, 128], hipX: -14 }],
    [0.72, { hipY: 118, lean: 0.4, footF: [206, 6] }],
    [1.0, {}],
  ],
  airkick: [
    [0.0, { hipY: 196, lean: 0.1, footF: [60, 110], footB: [-58, 80], handF: [60, 320], handB: [-24, 286] }],
    [0.28, { lean: 0.24, footF: [160, 150], footB: [-40, 112] }],
    [0.62, { lean: 0.22, footF: [168, 146] }],
    [1.0, { hipY: 196, lean: 0.06, footF: [52, 92], footB: [-58, 60] }],
  ],
  fire: [
    [0.0, {}],
    [0.3, { handF: [8, 296], handB: [-42, 266], lean: -0.06, hipY: 200, twist: -0.1 }],
    [0.5, { handF: [128, 282], handB: [78, 264], lean: 0.18, twist: 0.24, hipY: 192, footF: [92, 0] }],
    [0.72, { handF: [132, 280], handB: [82, 262], lean: 0.16, twist: 0.22 }],
    [1.0, {}],
  ],
  rise: [
    [0.0, {}],
    [0.26, { hipY: 156, handF: [26, 232], handB: [10, 286], lean: 0.24, footF: [76, 0], footB: [-60, 0] }],
    [0.46, { hipY: 236, handF: [92, 368], handB: [-10, 300], lean: -0.16, footF: [36, 116], footB: [-46, 78] }],
    [0.72, { hipY: 250, handF: [104, 392], lean: -0.12, footF: [24, 126], footB: [-56, 86] }],
    [1.0, {}],
  ],
  super: [
    [0.0, {}],
    [0.18, { hipY: 180, lean: 0.04, handB: [-40, 300], twist: -0.3 }],
    [0.3, { handF: [158, 296], twist: 0.36, lean: 0.22, hipY: 186 }],
    [0.4, { handB: [154, 282], twist: 0.36, lean: 0.2, handF: [30, 300] }],
    [0.5, { handF: [160, 306], twist: 0.36, lean: 0.22, handB: [26, 286] }],
    [0.6, { handB: [156, 292], twist: 0.38, lean: 0.2, handF: [30, 304] }],
    [0.72, { handF: [36, 300], handB: [8, 288], hipY: 158, lean: 0.38, twist: -0.1 }],
    [0.86, { hipY: 204, handF: [62, 398], handB: [-14, 378], lean: -0.18, footF: [52, 64], footB: [-62, 44] }],
    [1.0, {}],
  ],
};

export function attackPose(key, t) {
  const frames = TIMELINES[key] || TIMELINES.lp;
  const tt = clamp(t, 0, 1);
  let i = 0;
  while (i < frames.length - 2 && tt > frames[i + 1][0]) i++;
  const [t0, p0] = frames[i];
  const [t1, p1] = frames[i + 1];
  const k = easeInOut(clamp((tt - t0) / Math.max(0.0001, t1 - t0), 0, 1));
  const a = { ...STANCE, ...p0 };
  const b = { ...STANCE, ...p1 };
  const out = { ...a };
  for (const key2 of Object.keys(b)) {
    const va = a[key2];
    const vb = b[key2];
    if (typeof vb === 'number') out[key2] = lerp(va ?? 0, vb, k);
    else if (Array.isArray(vb)) out[key2] = [lerp(va ? va[0] : 0, vb[0], k), lerp(va ? va[1] : 0, vb[1], k)];
    else out[key2] = vb;
  }
  return out;
}
