// Rival drivers: follow the racing line, brake for curvature, change lane
// to overtake, and rubber-band gently so the field stays close all race.
import { trackPoint } from './tracks.js';
import { updateProgress } from './physics.js';

export function stepRival(car, track, player, dt, raceTime, seedPhase) {
  const here = track.line[car.sample];
  const gap = player.progress - car.progress; // samples ahead of this rival
  const rubber = Math.max(-0.055, Math.min(0.075, gap / 2600));
  const wobble = Math.sin(raceTime * 0.35 + seedPhase) * 0.012;
  const target = Math.min(492, here.target * car.spec.skill * car.spec.top * (1 + rubber + wobble));

  const accel = target > car.aiSpeed ? 215 : 430;
  car.aiSpeed += Math.max(-accel * dt, Math.min(accel * dt, target - car.aiSpeed));

  // Lane choice: apex on corners, drift wide on straights, dodge the player.
  const apexLane = Math.max(-52, Math.min(52, (here.curve > 0.16 ? 46 : 0) * Math.sin(seedPhase)));
  let wantedLane = apexLane + Math.sin(car.progress / 90 + seedPhase) * 22;
  const dx = player.x - car.x, dy = player.y - car.y;
  if (Math.hypot(dx, dy) < 120) wantedLane += (car.lane >= 0 ? 34 : -34);
  car.lane += Math.max(-46 * dt, Math.min(46 * dt, wantedLane - car.lane));
  car.lane = Math.max(-58, Math.min(58, car.lane));

  const stepSamples = car.aiSpeed * dt / (track.length / track.samples);
  car.progressFloat = (car.progressFloat ?? car.progress) + stepSamples;
  const idx = Math.floor(car.progressFloat);
  const frac = car.progressFloat - idx;
  const a = trackPoint(track, idx, car.lane);
  const b = trackPoint(track, idx + 1, car.lane);
  car.x = a.x + (b.x - a.x) * frac;
  car.y = a.y + (b.y - a.y) * frac;
  car.angle = a.angle;
  car.speed = car.aiSpeed;
  car.sample = ((idx % track.samples) + track.samples) % track.samples;
  car.drifting = here.curve > 0.34 && car.aiSpeed > 250;
  updateProgress(car, track, car.sample, raceTime);
}

export function rivalGapText(player, rival, track) {
  const samples = Math.abs(player.progress - rival.progress);
  const seconds = samples * (track.length / track.samples) / 330;
  return seconds.toFixed(1);
}
