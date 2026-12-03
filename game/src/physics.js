// Player car physics: arcade grip, handbrake drift that charges nitro,
// slipstream tow behind rivals, off-road drag and barrier scrapes.
import { nearestSample, trackPoint } from './tracks.js';

export function makeCar(spec, index) {
  return {
    spec, index, x: 0, y: 0, angle: 0, vx: 0, vy: 0, speed: 0,
    sample: 0, lap: 1, progress: 0, finished: false, finishTime: 0,
    nitro: 0.55, drifting: false, slipstream: false, offRoad: false,
    lane: 0, aiSpeed: 0, bestLap: 0, lastLapAt: 0, scrape: 0,
  };
}

export function placeOnGrid(car, track, slot) {
  const back = 26 + Math.floor(slot / 2) * 13;
  const lane = slot % 2 === 0 ? -38 : 38;
  const p = trackPoint(track, -back, lane);
  car.x = p.x; car.y = p.y; car.angle = p.angle; car.lane = lane;
  car.sample = ((track.samples - back) % track.samples);
  car.vx = 0; car.vy = 0; car.speed = 0; car.aiSpeed = 0;
  car.lap = 1; car.progress = -back; car.finished = false;
}

const wrapAngle = (a) => Math.atan2(Math.sin(a), Math.cos(a));

export function stepPlayer(car, track, input, rivals, dt, raceTime) {
  const spec = car.spec;
  const fx = Math.cos(car.angle), fy = Math.sin(car.angle);
  const forward = car.vx * fx + car.vy * fy;
  const sideX = -fy, sideY = fx;
  const lateral = car.vx * sideX + car.vy * sideY;

  const near = nearestSample(track, car.x, car.y, car.sample);
  car.sample = near.index;
  car.offRoad = Math.abs(near.offset) > track.width / 2;

  // Slipstream: a rival 40-190 units ahead in a narrow cone gives a tow.
  car.slipstream = false;
  for (const r of rivals) {
    const dx = r.x - car.x, dy = r.y - car.y;
    const ahead = dx * fx + dy * fy, across = Math.abs(dx * sideX + dy * sideY);
    if (ahead > 42 && ahead < 200 && across < 34 && forward > 180) car.slipstream = true;
  }

  const boosting = input.nitro && car.nitro > 0.01 && forward > 60;
  if (boosting) car.nitro = Math.max(0, car.nitro - dt * 0.42);
  const topSpeed = (car.offRoad ? 205 : 478) * spec.top * (boosting ? 1.24 : 1) * (car.slipstream ? 1.09 : 1);

  let accel = 0;
  if (input.up) accel += forward < 0 ? 520 : 300;
  if (input.down) accel -= forward > 30 ? 560 : 190;
  if (boosting) accel += 330;
  if (car.slipstream && input.up) accel += 90;
  accel -= forward * (car.offRoad ? 0.85 : 0.32);
  if (!input.up && !input.down) accel -= forward * 0.55;

  const steerAuthority = Math.min(1, Math.abs(forward) / 150) * (forward < 0 ? -1 : 1);
  car.drifting = input.handbrake && Math.abs(forward) > 170 && input.steer !== 0;
  const turnRate = (car.drifting ? 2.65 : 1.95) * spec.grip;
  car.angle += input.steer * turnRate * steerAuthority * dt;

  // Grip kills lateral slide; drifting keeps it and charges nitro.
  const grip = car.drifting ? 1.6 : 7.5 * spec.grip;
  const keptLateral = lateral * Math.exp(-grip * dt);
  if (car.drifting) car.nitro = Math.min(1, car.nitro + dt * 0.30);
  if (car.slipstream) car.nitro = Math.min(1, car.nitro + dt * 0.05);

  let newForward = forward + accel * dt;
  newForward = Math.max(-130, Math.min(topSpeed, newForward));
  const nfx = Math.cos(car.angle), nfy = Math.sin(car.angle);
  car.vx = nfx * newForward + -nfy * keptLateral;
  car.vy = nfy * newForward + nfx * keptLateral;
  car.x += car.vx * dt;
  car.y += car.vy * dt;
  car.speed = newForward;
  car.scrape = Math.max(0, car.scrape - dt * 3);

  // Soft barrier at the kerb edge: scrape, sparks, speed scrubbed.
  const after = nearestSample(track, car.x, car.y, car.sample);
  const limit = track.width / 2 + 58;
  if (Math.abs(after.offset) > limit) {
    const s = track.line[after.index];
    const nx = -Math.sin(s.angle), ny = Math.cos(s.angle);
    const sign = Math.sign(after.offset);
    car.x = s.x + nx * limit * sign;
    car.y = s.y + ny * limit * sign;
    car.vx *= 0.72; car.vy *= 0.72; car.scrape = 1;
  }
  updateProgress(car, track, after.index, raceTime);
  return { boosting };
}

// Lap counting from centreline progress; crossing sample 0 starts a new lap.
export function updateProgress(car, track, sampleIndex, raceTime) {
  const prev = car.progress;
  let delta = sampleIndex - ((prev % track.samples) + track.samples) % track.samples;
  if (delta > track.samples / 2) delta -= track.samples;
  if (delta < -track.samples / 2) delta += track.samples;
  car.progress += delta;
  const lapNow = Math.floor(car.progress / track.samples) + 1;
  if (lapNow > car.lap && !car.finished) {
    const lapTime = raceTime - car.lastLapAt;
    if (car.lastLapAt > 0 && (car.bestLap === 0 || lapTime < car.bestLap)) car.bestLap = lapTime;
    car.lastLapAt = raceTime;
    car.lap = lapNow;
  }
}

export function raceOrder(cars) {
  return [...cars].sort((a, b) => (b.progress - a.progress) || (a.index - b.index));
}

export function headingError(car, targetAngle) {
  return wrapAngle(targetAngle - car.angle);
}
