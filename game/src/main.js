// KESTREL NINE — 9 racers, 5 circuits, 3 laps. State machine for menu,
// countdown, race, finish and the five-round championship; deterministic
// screenshot scenes (?shot=cover|start|circuits|podium) render real states.
import { CIRCUITS, RACERS, buildTrack, trackPoint } from './tracks.js';
import { makeCar, placeOnGrid, stepPlayer, raceOrder } from './physics.js';
import { stepRival } from './ai.js';
import { drawWorld, makeScenery } from './render.js';
import { drawHud, drawCountdown, drawMenu, drawResults } from './hud.js';
import { makeInput, bindCanvasClick } from './input.js';
import { makeAudio } from './audio.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const audio = makeAudio();
const POINTS = [25, 18, 15, 12, 10, 8, 6, 4, 2];

const state = {
  phase: 'menu', circuitIndex: 0, track: null, scenery: [], cars: [],
  laps: 3, raceTime: 0, countdown: 0, time: 0, points: RACERS.map(() => 0),
  effects: { smoke: [], skids: [] }, raceButton: null, lastBeep: -1,
};

function setupRace(circuitIndex) {
  state.circuitIndex = circuitIndex;
  state.track = buildTrack(CIRCUITS[circuitIndex]);
  state.scenery = makeScenery(state.track);
  state.laps = CIRCUITS[circuitIndex].laps;
  state.cars = RACERS.map((spec, i) => makeCar(spec, i));
  // Grid order: player starts P5, rivals around, so the field is in frame.
  const grid = [4, 0, 1, 2, 3, 5, 6, 7, 8];
  state.cars.forEach((car, i) => placeOnGrid(car, state.track, grid[i]));
  state.cars.forEach((car) => { car.progressFloat = car.progress; });
  state.raceTime = 0; state.countdown = 0; state.lastBeep = -1;
  state.effects = { smoke: [], skids: [] };
}

function startRace() {
  setupRace(state.circuitIndex);
  state.phase = 'countdown';
  audio.unlock();
}

const input = makeInput((code) => {
  audio.unlock();
  if (state.phase === 'menu') {
    if (code.startsWith('Digit')) {
      const n = Number(code.slice(5)) - 1;
      if (n >= 0 && n < CIRCUITS.length) { state.circuitIndex = n; setupRace(n); }
    }
    if (code === 'Enter') startRace();
  } else if (state.phase === 'results' && code === 'Enter') {
    state.circuitIndex = (state.circuitIndex + 1) % CIRCUITS.length;
    setupRace(state.circuitIndex);
    state.phase = 'menu';
  } else if (code === 'KeyR' && state.phase === 'race') {
    startRace();
  } else if (code === 'Escape') {
    setupRace(state.circuitIndex);
    state.phase = 'menu';
  }
});
bindCanvasClick(canvas, (x, y) => {
  audio.unlock();
  const b = state.raceButton, ui = state.uiScale || 1;
  if (state.phase === 'menu' && b && x / ui >= b.x && x / ui <= b.x + b.w && y / ui >= b.y && y / ui <= b.y + b.h) startRace();
});

function emitEffects(dt) {
  for (const car of state.cars) {
    if (car.drifting && Math.abs(car.speed) > 180) {
      const bx = car.x - Math.cos(car.angle) * 34, by = car.y - Math.sin(car.angle) * 34;
      state.effects.smoke.push({ x: bx, y: by, r: 10 + Math.random() * 12, life: 0.9 });
      state.effects.skids.push({
        x1: bx - Math.sin(car.angle) * 16, y1: by + Math.cos(car.angle) * 16,
        x2: bx + Math.sin(car.angle) * 16, y2: by - Math.cos(car.angle) * 16,
      });
    }
    if (car.scrape > 0.6) {
      state.effects.smoke.push({ x: car.x, y: car.y, r: 7, life: 0.5 });
    }
  }
  for (const p of state.effects.smoke) { p.life -= dt * 1.4; p.r += dt * 26; }
  state.effects.smoke = state.effects.smoke.filter((p) => p.life > 0).slice(-260);
  state.effects.skids = state.effects.skids.slice(-420);
}

function finishRace() {
  state.phase = 'results';
  raceOrder(state.cars).forEach((car, i) => { state.points[car.index] += POINTS[i]; });
  audio.finishChime();
}

function step(dt) {
  state.time += dt;
  if (state.phase === 'countdown') {
    state.countdown += dt;
    const beep = Math.floor(state.countdown * 1.4);
    if (beep !== state.lastBeep && beep < 5) { state.lastBeep = beep; audio.countdownBeep(false); }
    if (state.countdown > 3.7) { state.phase = 'race'; audio.countdownBeep(true); }
    return;
  }
  if (state.phase !== 'race') return;
  state.raceTime += dt;
  const player = state.cars[0];
  const rivals = state.cars.slice(1);
  const { boosting } = stepPlayer(player, state.track, input, rivals, dt, state.raceTime);
  player.boosting = boosting;
  rivals.forEach((car, i) => stepRival(car, state.track, player, dt, state.raceTime, i * 1.7 + 0.4));
  emitEffects(dt);
  audio.update(player.speed / 480, player.drifting, true);
  if (player.lap > state.laps && !player.finished) {
    player.finished = true;
    finishRace();
  }
}

function camera() {
  const player = state.cars[0];
  const lookAhead = 130;
  return {
    w: canvas.width, h: canvas.height,
    camX: player.x + Math.cos(player.angle) * lookAhead,
    camY: player.y + Math.sin(player.angle) * lookAhead,
    zoom: state.shotZoom || Math.max(0.42, Math.min(0.78, canvas.width / 1900)),
  };
}

function draw() {
  const w = canvas.width, h = canvas.height;
  // Interface scales down on narrow screens so panels never collide.
  const ui = Math.min(1, w / 1180);
  state.uiScale = ui;
  const drawUi = (fn) => {
    ctx.save(); ctx.scale(ui, ui); fn(ctx, state, w / ui, h / ui); ctx.restore();
  };
  if (state.phase === 'menu') { drawUi(drawMenu); return; }
  drawWorld(ctx, state, camera());
  if (state.phase === 'results') { drawUi(drawResults); return; }
  drawUi(drawHud);
  if (state.phase === 'countdown') drawUi(drawCountdown);
}

function resize() {
  const ratio = Math.min(devicePixelRatio || 1, 2);
  canvas.width = Math.round(innerWidth * ratio);
  canvas.height = Math.round(innerHeight * ratio);
}
addEventListener('resize', resize);
resize();

// --- Deterministic screenshot scenes: real game states, posed for the shot.
function poseCar(car, sample, lane, speed) {
  const p = trackPoint(state.track, sample, lane);
  car.x = p.x; car.y = p.y; car.angle = p.angle;
  car.sample = ((sample % state.track.samples) + state.track.samples) % state.track.samples;
  car.progress = sample; car.progressFloat = sample; car.lane = lane;
  car.speed = speed; car.aiSpeed = speed;
  car.vx = Math.cos(p.angle) * speed; car.vy = Math.sin(p.angle) * speed;
}

function shotScene(name) {
  setupRace(0);
  const cars = state.cars;
  if (name === 'circuits') { state.phase = 'menu'; return; }
  if (name === 'start') {
    state.phase = 'countdown'; state.countdown = 2.9;
    return;
  }
  if (name === 'podium') {
    state.phase = 'results'; state.raceTime = 187.4;
    cars.forEach((car, i) => {
      poseCar(car, state.track.samples * 3 - i * 26, (i % 3 - 1) * 42, 300);
      car.lap = 3; car.bestLap = 58.2 + i * 0.7;
      state.points[car.index] = POINTS[i] + (i === 0 ? 18 : 6);
    });
    return;
  }
  // Cover: final lap, tight nine-car pack sweeping toward the finish gantry,
  // player mid-drift with nitro lit and a rival in the slipstream cone.
  state.phase = 'race'; state.raceTime = 164.8;
  const base = state.track.samples * 2 + state.track.samples - 232;
  const lanes = [0, -46, 46, -24, 26, -52, 54, -12, 14];
  const offsets = [0, 30, 24, -24, -30, -46, -52, -66, -72];
  state.shotZoom = 0.55;
  cars.forEach((car, i) => {
    poseCar(car, base + offsets[i], lanes[i], 430 - i * 6);
    car.lap = 3; car.bestLap = 59.4;
  });
  const player = cars[0];
  player.drifting = true; player.boosting = true; player.slipstream = true;
  player.nitro = 0.72; player.angle += 0.30;
  cars[1].drifting = true; cars[4].drifting = true;
  for (let i = 0; i < 26; i++) {
    const t = i / 26;
    state.effects.smoke.push({
      x: player.x - Math.cos(player.angle) * (40 + t * 150) + Math.sin(i * 2.1) * 16,
      y: player.y - Math.sin(player.angle) * (40 + t * 150) + Math.cos(i * 1.7) * 16,
      r: 12 + t * 26, life: 0.95 - t * 0.5,
    });
    const sx = player.x - Math.cos(player.angle) * (30 + t * 170);
    const sy = player.y - Math.sin(player.angle) * (30 + t * 170);
    state.effects.skids.push({ x1: sx - 14, y1: sy, x2: sx + 14, y2: sy + 6 });
  }
}

// Championship memory: points persist across the five rounds in one sitting,
// so every finish reshapes the next grid's title fight.
window.kestrelNine = { state, startRace, setupRace };

const shot = new URLSearchParams(location.search).get('shot');
if (shot) {
  shotScene(shot);
  draw();
  requestAnimationFrame(draw);
} else {
  setupRace(0);
  state.phase = 'menu';
  let last = performance.now();
  const frame = (now) => {
    const dt = Math.min(0.12, (now - last) / 1000);
    last = now;
    const subSteps = Math.max(1, Math.ceil(dt / 0.033));
    for (let i = 0; i < subSteps; i++) step(dt / subSteps);
    draw();
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
}
