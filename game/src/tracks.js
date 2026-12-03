// Five original circuits, nine distinct racers, and the spline maths every
// other system (physics, AI, rendering, minimap) shares.
export const LAPS = 3;
export const FIELD_SIZE = 9;

export const CIRCUITS = [
  {
    id: 'kestrel-coast', name: 'Kestrel Coast', place: 'Sunset causeway', laps: 3,
    theme: { ground: '#2e7d5b', ground2: '#256b4d', water: '#1b6f8e', road: '#33383f', kerbA: '#e8e4da', kerbB: '#c93a32', tree: '#17573c', accent: '#ffb347', sky: '#f7c873' },
    points: [[0,-760],[620,-700],[980,-430],[860,-80],[1080,260],[760,560],[240,470],[-160,700],[-760,620],[-1020,220],[-820,-160],[-980,-520],[-520,-720]],
  },
  {
    id: 'saffron-dunes', name: 'Saffron Dunes', place: 'Desert switchbacks', laps: 3,
    theme: { ground: '#d9a45c', ground2: '#c98f45', water: '#b97c36', road: '#3a3630', kerbA: '#f4ead2', kerbB: '#2e6f8e', tree: '#7a5a2e', accent: '#ff7847', sky: '#ffd9a0' },
    points: [[0,-620],[820,-560],[1120,-180],[760,60],[1080,430],[520,640],[180,360],[-180,640],[-560,380],[-900,620],[-1120,180],[-760,-120],[-1040,-480],[-520,-620]],
  },
  {
    id: 'pinefall', name: 'Pinefall Ring', place: 'Forest hairpins', laps: 3,
    theme: { ground: '#1f5c3a', ground2: '#18492e', water: '#2a7d8c', road: '#2f3338', kerbA: '#eef0e6', kerbB: '#d8a022', tree: '#0f3d26', accent: '#9fe870', sky: '#cfe8c8' },
    points: [[0,-820],[420,-760],[560,-420],[240,-260],[620,-60],[760,360],[360,560],[420,820],[-60,700],[-420,860],[-760,520],[-520,180],[-880,-80],[-700,-520],[-360,-700]],
  },
  {
    id: 'neon-harbour', name: 'Neon Harbour', place: 'Night dock circuit', laps: 3,
    theme: { ground: '#141c2e', ground2: '#101827', water: '#0b3550', road: '#232a36', kerbA: '#e8f6ff', kerbB: '#ff2e88', tree: '#1d3a4a', accent: '#22d3ee', sky: '#0b1020' },
    points: [[0,-700],[760,-700],[1040,-420],[1040,120],[760,300],[980,620],[420,700],[420,420],[-260,420],[-260,700],[-920,620],[-1040,60],[-760,-220],[-1040,-560],[-520,-700]],
  },
  {
    id: 'alpine-crown', name: 'Alpine Crown', place: 'Snowline summit', laps: 3,
    theme: { ground: '#dfe9ee', ground2: '#c9d8e0', water: '#7fb6c9', road: '#39404a', kerbA: '#ffffff', kerbB: '#2563eb', tree: '#2e5c4a', accent: '#f43f5e', sky: '#eaf6ff' },
    points: [[0,-880],[700,-260],[1060,420],[520,760],[-80,560],[-620,820],[-1060,300],[-620,-180],[-820,-640],[-380,-620]],
  },
];

// Silhouette kinds are drawn differently in render.js: wing, roofline, nose.
export const RACERS = [
  { name: 'YOU', driver: 'Kestrel One', car: 'formula', color: '#ffcf3f', trim: '#17202b', skill: 1.0, top: 1.0, grip: 1.0 },
  { name: 'MARA VOSS', driver: 'Mara Voss', car: 'prototype', color: '#e63b2e', trim: '#ffffff', skill: 0.995, top: 1.01, grip: 0.98 },
  { name: 'JUN PARK', driver: 'Jun Park', car: 'gt', color: '#2563eb', trim: '#bfe0ff', skill: 0.985, top: 1.0, grip: 1.02 },
  { name: 'INES RUIZ', driver: 'Ines Ruiz', car: 'rally', color: '#16a34a', trim: '#fef08a', skill: 0.975, top: 0.985, grip: 1.08 },
  { name: 'TOMAS REY', driver: 'Tomas Rey', car: 'muscle', color: '#7c3aed', trim: '#f5d0fe', skill: 0.965, top: 1.03, grip: 0.92 },
  { name: 'ADA LIND', driver: 'Ada Lind', car: 'formula', color: '#f8fafc', trim: '#e63b2e', skill: 0.955, top: 0.99, grip: 1.03 },
  { name: 'KOFI MENSAH', driver: 'Kofi Mensah', car: 'gt', color: '#f97316', trim: '#17202b', skill: 0.945, top: 1.005, grip: 0.99 },
  { name: 'SARA IBARRA', driver: 'Sara Ibarra', car: 'prototype', color: '#06b6d4', trim: '#083344', skill: 0.935, top: 0.98, grip: 1.05 },
  { name: 'PIOTR NOWAK', driver: 'Piotr Nowak', car: 'rally', color: '#ec4899', trim: '#ffffff', skill: 0.925, top: 0.97, grip: 1.1 },
];

function catmull(p0, p1, p2, p3, t) {
  const t2 = t * t, t3 = t2 * t;
  return [
    0.5 * ((2 * p1[0]) + (-p0[0] + p2[0]) * t + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3),
    0.5 * ((2 * p1[1]) + (-p0[1] + p2[1]) * t + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3),
  ];
}

// Sample a circuit into evenly spaced centreline points with heading,
// curvature and a target speed for every sample (the braking model).
export function buildTrack(circuit, samples = 720) {
  const pts = circuit.points, n = pts.length, raw = [];
  for (let i = 0; i < n; i++) {
    const p0 = pts[(i - 1 + n) % n], p1 = pts[i], p2 = pts[(i + 1) % n], p3 = pts[(i + 2) % n];
    for (let j = 0; j < 60; j++) raw.push(catmull(p0, p1, p2, p3, j / 60));
  }
  const line = [];
  for (let i = 0; i < samples; i++) {
    const p = raw[Math.floor(i * raw.length / samples)];
    line.push({ x: p[0], y: p[1], angle: 0, curve: 0, target: 0, dist: 0 });
  }
  let total = 0;
  for (let i = 0; i < samples; i++) {
    const a = line[i], b = line[(i + 1) % samples];
    a.angle = Math.atan2(b.y - a.y, b.x - a.x);
    total += Math.hypot(b.x - a.x, b.y - a.y);
    a.dist = total;
  }
  for (let i = 0; i < samples; i++) {
    const prev = line[(i - 6 + samples) % samples], next = line[(i + 6) % samples];
    let d = next.angle - prev.angle;
    while (d > Math.PI) d -= Math.PI * 2;
    while (d < -Math.PI) d += Math.PI * 2;
    line[i].curve = Math.abs(d);
  }
  // Target speed: slow where curvature ahead is high, so braking early pays.
  for (let i = 0; i < samples; i++) {
    let worst = 0;
    for (let k = 0; k < 46; k++) worst = Math.max(worst, line[(i + k) % samples].curve);
    line[i].target = Math.max(150, 470 - worst * 430);
  }
  return { circuit, line, samples, length: total, width: 168 };
}

export function trackPoint(track, index, lane = 0) {
  const s = track.line[((index % track.samples) + track.samples) % track.samples];
  const nx = -Math.sin(s.angle), ny = Math.cos(s.angle);
  return { x: s.x + nx * lane, y: s.y + ny * lane, angle: s.angle, curve: s.curve, target: s.target };
}

// Nearest centreline sample near a hint index (cheap, stable for physics).
export function nearestSample(track, x, y, hint) {
  let best = hint, bestD = Infinity;
  for (let k = -70; k <= 70; k++) {
    const i = ((hint + k) % track.samples + track.samples) % track.samples;
    const s = track.line[i], d = (s.x - x) ** 2 + (s.y - y) ** 2;
    if (d < bestD) { bestD = d; best = i; }
  }
  const s = track.line[best];
  const side = (x - s.x) * -Math.sin(s.angle) + (y - s.y) * Math.cos(s.angle);
  return { index: best, offset: side, distance: Math.sqrt(bestD) };
}

export function seededRandom(seed) {
  let s = seed >>> 0;
  return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
}
