// Interface drawn on the canvas so screenshots carry it: position tower,
// full-shape minimap, lap/time board, speedometer, menus and results.
// Panels hug the edges on one shared margin grid and stay off the road.
import { CIRCUITS, RACERS, buildTrack } from './tracks.js';
import { raceOrder } from './physics.js';

const INK = '#f8fafc', PANEL = 'rgba(13,20,30,0.82)', ACCENT = '#ffcf3f';

function panel(ctx, x, y, w, h, fill = PANEL) {
  ctx.fillStyle = fill;
  ctx.beginPath(); ctx.roundRect(x, y, w, h, 14); ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.22)'; ctx.lineWidth = 1.5; ctx.stroke();
}
function text(ctx, value, x, y, size, color = INK, align = 'left', weight = 700) {
  ctx.fillStyle = color;
  ctx.font = `${weight} ${size}px system-ui, sans-serif`;
  ctx.textAlign = align; ctx.textBaseline = 'middle';
  ctx.fillText(value, x, y);
}
export function formatTime(seconds) {
  if (!seconds || seconds <= 0) return '--:--.-';
  const m = Math.floor(seconds / 60), s = seconds - m * 60;
  return `${m}:${s.toFixed(1).padStart(4, '0')}`;
}

export function drawHud(ctx, state, w, h) {
  const player = state.cars[0];
  const order = raceOrder(state.cars);
  const position = order.indexOf(player) + 1;
  const margin = 18;

  // Title strip, top-left.
  panel(ctx, margin, margin, 330, 58);
  text(ctx, 'KESTREL NINE', margin + 18, margin + 21, 24, ACCENT, 'left', 900);
  text(ctx, `${state.track.circuit.name} · 9 racers · ${state.laps} laps`, margin + 18, margin + 45, 14, '#cbd5e1');

  // Position tower under the title.
  const towerY = margin + 70, rowH = 27;
  panel(ctx, margin, towerY, 218, rowH * 9 + 16);
  order.forEach((car, i) => {
    const y = towerY + 22 + i * rowH;
    if (car.index === 0) { ctx.fillStyle = 'rgba(255,207,63,0.22)'; ctx.fillRect(margin + 6, y - 12, 206, 24); }
    text(ctx, `P${i + 1}`, margin + 16, y, 15, i === 0 ? ACCENT : '#94a3b8', 'left', 800);
    ctx.fillStyle = car.spec.color;
    ctx.beginPath(); ctx.roundRect(margin + 52, y - 7, 22, 14, 3); ctx.fill();
    text(ctx, car.spec.name, margin + 84, y, 14, car.index === 0 ? ACCENT : INK, 'left', car.index === 0 ? 900 : 600);
  });

  // Lap / position / time board, top-centre.
  const boardW = 430;
  panel(ctx, (w - boardW) / 2, margin, boardW, 64);
  text(ctx, `LAP ${Math.min(player.lap, state.laps)}/${state.laps}`, w / 2 - 132, margin + 32, 30, INK, 'center', 900);
  text(ctx, `P${position}/9`, w / 2 + 6, margin + 32, 30, ACCENT, 'center', 900);
  text(ctx, formatTime(state.raceTime), w / 2 + 140, margin + 32, 24, '#cbd5e1', 'center', 800);
  if (player.lap === state.laps && state.phase === 'race') {
    panel(ctx, w / 2 - 78, margin + 70, 156, 34);
    text(ctx, 'FINAL LAP', w / 2, margin + 87, 17, ACCENT, 'center', 900);
  }

  drawMinimap(ctx, state, w - margin - 238, margin, 238, 196);

  // Speedometer + nitro, bottom-right.
  const kmh = Math.round(Math.abs(player.speed) * 0.42);
  panel(ctx, w - margin - 252, h - margin - 118, 252, 118);
  text(ctx, String(kmh), w - margin - 128, h - margin - 78, 58, INK, 'right', 900);
  text(ctx, 'km/h', w - margin - 112, h - margin - 62, 18, '#94a3b8');
  text(ctx, 'NITRO', w - margin - 232, h - margin - 30, 13, '#7dd3fc', 'left', 800);
  ctx.fillStyle = 'rgba(255,255,255,0.16)';
  ctx.beginPath(); ctx.roundRect(w - margin - 172, h - margin - 38, 152, 14, 7); ctx.fill();
  ctx.fillStyle = player.boosting ? '#38bdf8' : '#0ea5e9';
  ctx.beginPath(); ctx.roundRect(w - margin - 172, h - margin - 38, 152 * player.nitro, 14, 7); ctx.fill();

  // Live callouts, bottom-left: drift / slipstream / off-road / best lap.
  const notes = [];
  if (player.drifting) notes.push('DRIFT +NITRO');
  if (player.slipstream) notes.push('SLIPSTREAM');
  if (player.offRoad) notes.push('OFF ROAD');
  if (player.bestLap) notes.push(`BEST ${formatTime(player.bestLap)}`);
  if (notes.length) {
    panel(ctx, margin, h - margin - 52, 392, 52);
    text(ctx, notes.join('  ·  '), margin + 18, h - margin - 26, 16, ACCENT, 'left', 800);
  }
}

export function drawMinimap(ctx, state, x, y, w, h) {
  panel(ctx, x, y, w, h);
  const line = state.track.line;
  let minX = 1e9, maxX = -1e9, minY = 1e9, maxY = -1e9;
  for (const s of line) { minX = Math.min(minX, s.x); maxX = Math.max(maxX, s.x); minY = Math.min(minY, s.y); maxY = Math.max(maxY, s.y); }
  const scale = Math.min((w - 34) / (maxX - minX), (h - 52) / (maxY - minY));
  const ox = x + w / 2 - (minX + maxX) / 2 * scale;
  const oy = y + h / 2 + 12 - (minY + maxY) / 2 * scale;
  ctx.lineJoin = 'round';
  ctx.beginPath();
  line.forEach((s, i) => { const px = ox + s.x * scale, py = oy + s.y * scale; i ? ctx.lineTo(px, py) : ctx.moveTo(px, py); });
  ctx.closePath();
  ctx.strokeStyle = 'rgba(255,255,255,0.28)'; ctx.lineWidth = 11; ctx.stroke();
  ctx.strokeStyle = INK; ctx.lineWidth = 5; ctx.stroke();
  const start = line[0];
  ctx.fillStyle = ACCENT;
  ctx.fillRect(ox + start.x * scale - 5, oy + start.y * scale - 5, 10, 10);
  for (const car of state.cars) {
    ctx.fillStyle = car.spec.color;
    ctx.strokeStyle = '#0d141e'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(ox + car.x * scale, oy + car.y * scale, car.index === 0 ? 7 : 5, 0, Math.PI * 2);
    ctx.fill(); ctx.stroke();
  }
  text(ctx, state.track.circuit.name.toUpperCase(), x + w / 2, y + 18, 14, '#cbd5e1', 'center', 800);
}

export function drawCountdown(ctx, state, w, h) {
  const lit = Math.min(5, Math.max(0, Math.floor(state.countdown * 1.4)));
  panel(ctx, w / 2 - 210, 110, 420, 104);
  for (let i = 0; i < 5; i++) {
    ctx.fillStyle = state.phase === 'race' ? '#22c55e' : (i < lit ? '#e63b2e' : 'rgba(255,255,255,0.18)');
    ctx.beginPath(); ctx.arc(w / 2 - 128 + i * 64, 152, 24, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.5)'; ctx.lineWidth = 2; ctx.stroke();
  }
  text(ctx, state.phase === 'race' ? 'GO!' : 'ON THE GRID — 9 RACERS', w / 2, 196, 19, INK, 'center', 900);
}

const miniTracks = CIRCUITS.map((c) => buildTrack(c, 240));

export function drawMenu(ctx, state, w, h) {
  const grad = ctx.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0, '#10233a'); grad.addColorStop(0.62, '#1b4a5e'); grad.addColorStop(1, '#2e7d5b');
  ctx.fillStyle = grad; ctx.fillRect(0, 0, w, h);
  text(ctx, 'KESTREL NINE', w / 2, 78, 72, ACCENT, 'center', 900);
  text(ctx, '9 RACERS · 5 CIRCUITS · 3 LAPS · BRAKE-ZONE DRIFT + SLIPSTREAM + NITRO', w / 2, 128, 21, INK, 'center', 800);
  text(ctx, 'Brake at the amber chevrons. Drift to charge nitro. Tow in the slipstream. Beat eight rivals.', w / 2, 160, 17, '#cbd5e1', 'center', 600);

  const cardW = Math.min(248, (w - 120) / 5), cardH = 252, gap = 16;
  const totalW = cardW * 5 + gap * 4, x0 = (w - totalW) / 2, y0 = 196;
  CIRCUITS.forEach((circuit, i) => {
    const x = x0 + i * (cardW + gap);
    const selected = i === state.circuitIndex;
    ctx.fillStyle = selected ? 'rgba(255,207,63,0.20)' : 'rgba(13,20,30,0.72)';
    ctx.beginPath(); ctx.roundRect(x, y0, cardW, cardH, 16); ctx.fill();
    ctx.strokeStyle = selected ? ACCENT : 'rgba(255,255,255,0.28)';
    ctx.lineWidth = selected ? 4 : 1.5; ctx.stroke();
    const line = miniTracks[i].line;
    let minX = 1e9, maxX = -1e9, minY = 1e9, maxY = -1e9;
    for (const s of line) { minX = Math.min(minX, s.x); maxX = Math.max(maxX, s.x); minY = Math.min(minY, s.y); maxY = Math.max(maxY, s.y); }
    const scale = Math.min((cardW - 36) / (maxX - minX), 132 / (maxY - minY));
    const ox = x + cardW / 2 - (minX + maxX) / 2 * scale;
    const oy = y0 + 84 - (minY + maxY) / 2 * scale;
    ctx.beginPath();
    line.forEach((s, k) => { const px = ox + s.x * scale, py = oy + s.y * scale; k ? ctx.lineTo(px, py) : ctx.moveTo(px, py); });
    ctx.closePath();
    ctx.strokeStyle = circuit.theme.accent; ctx.lineWidth = 7; ctx.lineJoin = 'round'; ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(ox + line[0].x * scale - 4, oy + line[0].y * scale - 4, 8, 8);
    text(ctx, circuit.name, x + cardW / 2, y0 + 178, 19, INK, 'center', 900);
    text(ctx, circuit.place, x + cardW / 2, y0 + 204, 14, '#cbd5e1', 'center', 600);
    text(ctx, `${circuit.laps} laps · key ${i + 1}`, x + cardW / 2, y0 + 230, 14, ACCENT, 'center', 800);
  });

  // Championship strip: points table for the nine racers.
  const tableY = y0 + cardH + 26;
  panel(ctx, (w - 980) / 2, tableY, 980, 118);
  text(ctx, 'CHAMPIONSHIP — 5 ROUNDS · POINTS 25-18-15-12-10-8-6-4-2', w / 2, tableY + 26, 17, ACCENT, 'center', 900);
  RACERS.forEach((racer, i) => {
    const x = (w - 980) / 2 + 66 + i * 106;
    ctx.fillStyle = racer.color;
    ctx.beginPath(); ctx.roundRect(x - 30, tableY + 48, 60, 22, 6); ctx.fill();
    text(ctx, racer.name.split(' ')[0], x, tableY + 88, 13, INK, 'center', 800);
    text(ctx, `${state.points[i]} pts`, x, tableY + 106, 12, '#94a3b8', 'center', 600);
  });
  text(ctx, 'ENTER / click RACE to start · 1-5 pick circuit · WASD drive · SPACE drift · SHIFT nitro', w / 2, h - 34, 17, INK, 'center', 700);
  // Race button.
  ctx.fillStyle = ACCENT;
  ctx.beginPath(); ctx.roundRect(w / 2 - 120, h - 104, 240, 52, 14); ctx.fill();
  text(ctx, 'RACE ▸', w / 2, h - 77, 26, '#17202b', 'center', 900);
  state.raceButton = { x: w / 2 - 120, y: h - 104, w: 240, h: 52 };
}

export function drawResults(ctx, state, w, h) {
  ctx.fillStyle = 'rgba(8,13,20,0.55)'; ctx.fillRect(0, 0, w, h);
  const order = raceOrder(state.cars);
  const panelW = 640, panelH = 560, x = (w - panelW) / 2, y = (h - panelH) / 2;
  panel(ctx, x, y, panelW, panelH, 'rgba(13,20,30,0.97)');
  text(ctx, 'FINISH — ' + state.track.circuit.name.toUpperCase(), w / 2, y + 44, 30, ACCENT, 'center', 900);
  // Podium blocks for the top three.
  const heights = [86, 62, 46], orderPodium = [1, 0, 2];
  orderPodium.forEach((rank, slot) => {
    const car = order[rank]; if (!car) return;
    const bx = w / 2 - 210 + slot * 150, by = y + 196 - heights[rank];
    ctx.fillStyle = car.spec.color;
    ctx.beginPath(); ctx.roundRect(bx, by, 120, heights[rank], 8); ctx.fill();
    text(ctx, `P${rank + 1}`, bx + 60, by + 24, 26, '#17202b', 'center', 900);
    text(ctx, car.spec.name, bx + 60, by - 18, 15, INK, 'center', 800);
  });
  order.forEach((car, i) => {
    const ry = y + 232 + i * 33;
    if (car.index === 0) { ctx.fillStyle = 'rgba(255,207,63,0.20)'; ctx.fillRect(x + 24, ry - 15, panelW - 48, 30); }
    text(ctx, `P${i + 1}`, x + 52, ry, 17, i < 3 ? ACCENT : '#94a3b8', 'left', 900);
    ctx.fillStyle = car.spec.color;
    ctx.beginPath(); ctx.roundRect(x + 104, ry - 8, 34, 16, 4); ctx.fill();
    text(ctx, car.spec.driver, x + 152, ry, 17, car.index === 0 ? ACCENT : INK, 'left', car.index === 0 ? 900 : 600);
    text(ctx, car.bestLap ? `best ${formatTime(car.bestLap)}` : '', x + 400, ry, 15, '#94a3b8', 'left', 600);
    text(ctx, `${state.points[car.index]} pts`, x + panelW - 52, ry, 17, INK, 'right', 800);
  });
  text(ctx, 'ENTER — next circuit in the championship', w / 2, y + panelH - 28, 17, ACCENT, 'center', 800);
}
