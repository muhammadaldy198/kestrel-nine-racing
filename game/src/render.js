// World rendering: themed terrain, kerbed asphalt, brake-zone chevrons,
// scenery, distinct car silhouettes, drift smoke, skid marks and speed feel.
import { seededRandom, trackPoint } from './tracks.js';

export function makeScenery(track) {
  const rnd = seededRandom(track.circuit.id.length * 7919 + 13);
  const items = [];
  for (let i = 0; i < 340; i++) {
    const x = (rnd() - 0.5) * 3000, y = (rnd() - 0.5) * 2300;
    let clear = true;
    for (let k = 0; k < track.samples; k += 8) {
      const s = track.line[k];
      if ((s.x - x) ** 2 + (s.y - y) ** 2 < 190 ** 2) { clear = false; break; }
    }
    if (clear) items.push({ x, y, r: 11 + rnd() * 21, kind: rnd(), seed: rnd() });
  }
  return items;
}

function pathCentreline(ctx, track, lane) {
  ctx.beginPath();
  for (let i = 0; i <= track.samples; i += 3) {
    const p = trackPoint(track, i % track.samples, lane);
    if (i === 0) ctx.moveTo(p.x, p.y); else ctx.lineTo(p.x, p.y);
  }
  ctx.closePath();
}

export function drawWorld(ctx, state, view) {
  const { track, scenery, cars, effects } = state;
  const theme = track.circuit.theme;
  ctx.save();
  ctx.translate(view.w / 2, view.h / 2);
  ctx.scale(view.zoom, view.zoom);
  ctx.translate(-view.camX, -view.camY);

  // Terrain: two-tone mow stripes plus a water/ice band for themed depth.
  ctx.fillStyle = theme.ground;
  ctx.fillRect(view.camX - view.w / view.zoom, view.camY - view.h / view.zoom, view.w * 2 / view.zoom, view.h * 2 / view.zoom);
  ctx.fillStyle = theme.ground2;
  for (let i = -8; i < 9; i++) if (i % 2 === 0) ctx.fillRect(i * 260 - 130, -1400, 260, 2800);
  ctx.fillStyle = theme.water;
  ctx.beginPath();
  ctx.ellipse(-1250, 980, 760, 340, -0.35, 0, Math.PI * 2);
  ctx.ellipse(1320, -980, 700, 320, 0.3, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.35)';
  ctx.lineWidth = 5;
  for (let i = 0; i < 7; i++) {
    ctx.beginPath();
    ctx.arc(-1250 + i * 90 - 260, 940 + (i % 3) * 46, 54, 0.15 * Math.PI, 0.85 * Math.PI);
    ctx.stroke();
  }

  drawScenery(ctx, scenery, theme, track.circuit.id);
  drawRoad(ctx, track, theme);
  drawBrakeZones(ctx, track, theme);
  drawStartFinish(ctx, track, theme);
  drawSkids(ctx, effects.skids);
  for (const car of [...cars].sort((a, b) => a.y - b.y)) drawCar(ctx, car, state.time);
  drawSmoke(ctx, effects.smoke);
  drawSpeedStreaks(ctx, state, view);
  ctx.restore();
}

function drawScenery(ctx, scenery, theme, circuitId) {
  for (const item of scenery) {
    ctx.save();
    ctx.translate(item.x, item.y);
    if (circuitId === 'neon-harbour' && item.kind > 0.72) {
      // Dockside blocks with lit windows.
      ctx.fillStyle = 'rgba(0,0,0,0.45)';
      ctx.fillRect(-item.r + 7, -item.r * 0.7 + 9, item.r * 2, item.r * 1.4);
      ctx.fillStyle = '#22314a';
      ctx.fillRect(-item.r, -item.r * 0.7, item.r * 2, item.r * 1.4);
      ctx.fillStyle = theme.accent;
      for (let i = 0; i < 5; i++) ctx.fillRect(-item.r + 8 + i * item.r * 0.36, -item.r * 0.34, 7, 7);
    } else if (circuitId === 'saffron-dunes' && item.kind > 0.6) {
      ctx.fillStyle = 'rgba(122,74,28,0.5)';
      ctx.beginPath(); ctx.ellipse(0, 6, item.r * 1.7, item.r * 0.55, item.seed * 3, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = theme.tree;
      ctx.fillRect(-3, -item.r, 6, item.r);
      for (let i = 0; i < 5; i++) {
        const a = i / 5 * Math.PI * 2 + item.seed;
        ctx.beginPath(); ctx.ellipse(Math.cos(a) * item.r * 0.55, -item.r + Math.sin(a) * 8, item.r * 0.55, 7, a, 0, Math.PI * 2); ctx.fill();
      }
    } else if (circuitId === 'alpine-crown' && item.kind > 0.68) {
      ctx.fillStyle = '#ffffff';
      ctx.beginPath(); ctx.moveTo(-item.r, item.r * 0.7); ctx.lineTo(0, -item.r * 1.25); ctx.lineTo(item.r, item.r * 0.7); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#b9d2de';
      ctx.beginPath(); ctx.moveTo(0, -item.r * 1.25); ctx.lineTo(item.r, item.r * 0.7); ctx.lineTo(0, item.r * 0.7); ctx.closePath(); ctx.fill();
    } else {
      // Clustered canopy: trunk, three overlapping crowns, offset shadow.
      ctx.fillStyle = 'rgba(0,0,0,0.28)';
      ctx.beginPath(); ctx.arc(9, 12, item.r, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#5b4028';
      ctx.fillRect(-3, 0, 6, item.r * 0.8);
      ctx.fillStyle = theme.tree;
      for (const [cx, cy, cr] of [[0, -item.r * 0.3, item.r * 0.78], [-item.r * 0.55, item.r * 0.18, item.r * 0.58], [item.r * 0.55, item.r * 0.18, item.r * 0.58]]) {
        ctx.beginPath(); ctx.arc(cx, cy, cr, 0, Math.PI * 2); ctx.fill();
      }
      ctx.fillStyle = 'rgba(255,255,255,0.18)';
      ctx.beginPath(); ctx.arc(-item.r * 0.3, -item.r * 0.62, item.r * 0.4, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
  }
}

function drawRoad(ctx, track, theme) {
  ctx.lineJoin = 'round'; ctx.lineCap = 'round';
  // Sand causeway shoulder on the coast, snow bank at the summit.
  if (track.circuit.id === 'kestrel-coast' || track.circuit.id === 'alpine-crown') {
    pathCentreline(ctx, track, 0);
    ctx.strokeStyle = track.circuit.id === 'kestrel-coast' ? '#e6cf9a' : '#ffffff';
    ctx.lineWidth = track.width + 76; ctx.stroke();
  }
  // Shoulder shadow, kerb base, asphalt, centre dashes, edge lines.
  pathCentreline(ctx, track, 0);
  ctx.strokeStyle = 'rgba(0,0,0,0.30)'; ctx.lineWidth = track.width + 34; ctx.stroke();
  pathCentreline(ctx, track, 0);
  ctx.strokeStyle = theme.kerbA; ctx.lineWidth = track.width + 20; ctx.stroke();
  // Red/white kerb blocks only where the road bends.
  for (let i = 0; i < track.samples; i += 4) {
    if (track.line[i].curve < 0.10) continue;
    for (const side of [-1, 1]) {
      const a = trackPoint(track, i, side * (track.width / 2 + 7));
      const b = trackPoint(track, i + 4, side * (track.width / 2 + 7));
      ctx.strokeStyle = (Math.floor(i / 4) % 2 === 0) ? theme.kerbB : theme.kerbA;
      ctx.lineWidth = 15;
      ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
    }
  }
  pathCentreline(ctx, track, 0);
  ctx.strokeStyle = theme.road; ctx.lineWidth = track.width; ctx.stroke();
  pathCentreline(ctx, track, 0);
  ctx.strokeStyle = 'rgba(255,255,255,0.10)'; ctx.lineWidth = track.width * 0.62; ctx.stroke();
  for (const lane of [-track.width / 2 + 7, track.width / 2 - 7]) {
    pathCentreline(ctx, track, lane);
    ctx.strokeStyle = 'rgba(255,255,255,0.85)'; ctx.lineWidth = 5; ctx.stroke();
  }
  ctx.setLineDash([34, 30]);
  pathCentreline(ctx, track, 0);
  ctx.strokeStyle = 'rgba(255,255,255,0.55)'; ctx.lineWidth = 6; ctx.stroke();
  ctx.setLineDash([]);
}

function drawBrakeZones(ctx, track, theme) {
  // Amber chevrons before hard corners: braking early is visible, not hidden.
  for (let i = 0; i < track.samples; i += 10) {
    const ahead = track.line[(i + 34) % track.samples];
    if (ahead.curve < 0.30 || track.line[i].curve > 0.18) continue;
    const p = trackPoint(track, i, track.width / 2 + 34);
    ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.angle);
    ctx.fillStyle = theme.accent;
    for (let k = 0; k < 3; k++) {
      ctx.beginPath();
      ctx.moveTo(-16 + k * 17, -17); ctx.lineTo(2 + k * 17, 0); ctx.lineTo(-16 + k * 17, 17);
      ctx.lineTo(-7 + k * 17, 0); ctx.closePath(); ctx.fill();
    }
    ctx.restore();
  }
}

function drawStartFinish(ctx, track, theme) {
  const p = trackPoint(track, 0, 0);
  ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.angle);
  const w = track.width, cell = w / 8;
  for (let row = 0; row < 3; row++) for (let col = 0; col < 8; col++) {
    ctx.fillStyle = (row + col) % 2 ? '#11151c' : '#f8fafc';
    ctx.fillRect(-21 + row * 14, -w / 2 + col * cell, 14, cell);
  }
  // Gantry over the line with the circuit name: the finish means something.
  ctx.fillStyle = '#17202b';
  ctx.fillRect(-10, -w / 2 - 58, 20, 58); ctx.fillRect(-10, w / 2, 20, 58);
  ctx.fillRect(-16, -w / 2 - 66, 32, w + 132);
  ctx.fillStyle = theme.accent;
  ctx.fillRect(-16, -w / 2 - 66, 32, 8); ctx.fillRect(-16, w / 2 + 58, 32, 8);
  ctx.rotate(Math.PI / 2);
  ctx.fillStyle = '#ffffff'; ctx.font = '800 25px system-ui, sans-serif';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(track.circuit.name.toUpperCase() + '  ·  START / FINISH', 0, 0);
  ctx.restore();
  // Grandstand beside the straight.
  const g = trackPoint(track, 18, -(track.width / 2 + 105));
  ctx.save(); ctx.translate(g.x, g.y); ctx.rotate(g.angle);
  ctx.fillStyle = 'rgba(0,0,0,0.3)'; ctx.fillRect(-128, -38 + 10, 270, 76);
  ctx.fillStyle = '#334155'; ctx.fillRect(-135, -38, 270, 76);
  ctx.fillStyle = 'rgba(255,255,255,0.14)';
  for (let r = 0; r < 4; r++) ctx.fillRect(-135, -30 + r * 17, 270, 3);
  const crowd = ['#e63b2e', '#2563eb', '#ffcf3f', '#16a34a', '#ec4899', '#f8fafc'];
  for (let r = 0; r < 4; r++) for (let c = 0; c < 26; c++) {
    ctx.fillStyle = crowd[(r * 7 + c * 3) % crowd.length];
    ctx.beginPath(); ctx.arc(-122 + c * 9.6, -26 + r * 17, 3.6, 0, Math.PI * 2); ctx.fill();
  }
  ctx.fillStyle = theme.accent; ctx.fillRect(-135, -46, 270, 9);
  ctx.restore();
}

function drawSkids(ctx, skids) {
  ctx.strokeStyle = 'rgba(10,10,12,0.55)'; ctx.lineWidth = 7; ctx.lineCap = 'round';
  for (const s of skids) { ctx.beginPath(); ctx.moveTo(s.x1, s.y1); ctx.lineTo(s.x2, s.y2); ctx.stroke(); }
}

function drawSmoke(ctx, smoke) {
  for (const p of smoke) {
    ctx.fillStyle = `rgba(240,244,248,${Math.max(0, p.life) * 0.5})`;
    ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2); ctx.fill();
  }
}

function drawSpeedStreaks(ctx, state, view) {
  const player = state.cars[0];
  if (Math.abs(player.speed) < 330) return;
  ctx.strokeStyle = 'rgba(255,255,255,0.28)'; ctx.lineWidth = 3; ctx.lineCap = 'round';
  const rnd = seededRandom(Math.floor(state.time * 24) + 7);
  for (let i = 0; i < 9; i++) {
    const x = view.camX + (rnd() - 0.5) * view.w / view.zoom;
    const y = view.camY + (rnd() - 0.5) * view.h / view.zoom;
    const len = 46 + rnd() * 70;
    ctx.beginPath(); ctx.moveTo(x, y);
    ctx.lineTo(x - Math.cos(player.angle) * len, y - Math.sin(player.angle) * len); ctx.stroke();
  }
}

// One top-down car per silhouette kind, big enough to tell apart at a glance.
export function drawCar(ctx, car, time = 0) {
  const { color, trim, car: kind } = car.spec;
  ctx.save(); ctx.translate(car.x, car.y); ctx.rotate(car.angle); ctx.scale(1.16, 1.16);
  ctx.fillStyle = 'rgba(0,0,0,0.38)';
  ctx.beginPath(); ctx.ellipse(7, 10, 46, 24, 0, 0, Math.PI * 2); ctx.fill();
  // Nitro flame.
  if (car.boosting) {
    const flicker = 26 + Math.sin(time * 42 + car.index) * 9;
    ctx.fillStyle = '#38bdf8';
    ctx.beginPath(); ctx.moveTo(-42, -9); ctx.lineTo(-42 - flicker, 0); ctx.lineTo(-42, 9); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#e0f2fe';
    ctx.beginPath(); ctx.moveTo(-42, -4); ctx.lineTo(-58 - flicker * 0.4, 0); ctx.lineTo(-42, 4); ctx.closePath(); ctx.fill();
  }
  // Wheels.
  ctx.fillStyle = '#101318';
  const wheel = (x, y, w, h) => { ctx.beginPath(); ctx.roundRect(x - w / 2, y - h / 2, w, h, 4); ctx.fill(); };
  if (kind === 'formula') { wheel(30, -24, 24, 13); wheel(30, 24, 24, 13); wheel(-30, -25, 27, 15); wheel(-30, 25, 27, 15); }
  else { wheel(29, -21, 22, 11); wheel(29, 21, 22, 11); wheel(-29, -21, 22, 11); wheel(-29, 21, 22, 11); }

  ctx.fillStyle = color;
  ctx.strokeStyle = 'rgba(10,14,20,0.65)'; ctx.lineWidth = 2.5;
  ctx.beginPath();
  if (kind === 'formula') {
    ctx.moveTo(52, 0); ctx.lineTo(30, -9); ctx.lineTo(8, -15); ctx.lineTo(-16, -17);
    ctx.lineTo(-40, -13); ctx.lineTo(-40, 13); ctx.lineTo(-16, 17); ctx.lineTo(8, 15);
    ctx.lineTo(30, 9); ctx.closePath();
  } else if (kind === 'prototype') {
    ctx.moveTo(48, -13); ctx.quadraticCurveTo(54, 0, 48, 13); ctx.lineTo(-38, 19);
    ctx.quadraticCurveTo(-48, 0, -38, -19); ctx.closePath();
  } else if (kind === 'rally') {
    ctx.moveTo(42, -16); ctx.quadraticCurveTo(50, 0, 42, 16); ctx.lineTo(-36, 19);
    ctx.quadraticCurveTo(-46, 0, -36, -19); ctx.closePath();
  } else if (kind === 'muscle') {
    ctx.moveTo(48, -17); ctx.lineTo(48, 17); ctx.lineTo(-42, 18); ctx.lineTo(-42, -18); ctx.closePath();
  } else { // gt
    ctx.moveTo(46, -12); ctx.quadraticCurveTo(54, 0, 46, 12); ctx.lineTo(-40, 18);
    ctx.quadraticCurveTo(-48, 0, -40, -18); ctx.closePath();
  }
  ctx.fill(); ctx.stroke();
  // Stripe, cockpit, wing, number roundel.
  ctx.fillStyle = trim;
  ctx.fillRect(-38, -4.5, 82, 9);
  ctx.fillStyle = '#141c26';
  ctx.beginPath(); ctx.ellipse(kind === 'muscle' ? -4 : 2, 0, kind === 'rally' ? 17 : 15, 10.5, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = 'rgba(160,220,255,0.75)';
  ctx.beginPath(); ctx.ellipse(7, -3, 7, 4.5, -0.4, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = trim;
  if (kind === 'formula' || kind === 'prototype') ctx.fillRect(-48, -27, 11, 54);
  if (kind === 'rally') ctx.fillRect(-47, -24, 9, 48);
  if (kind === 'formula') ctx.fillRect(40, -26, 10, 52);
  ctx.fillStyle = '#ffffff';
  ctx.beginPath(); ctx.arc(-24, 0, 10, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#17202b'; ctx.font = '800 13px system-ui, sans-serif';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(String(car.index + 1), -24, 1);
  if (car.index === 0) {
    ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(0, 0, 58, 0, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.moveTo(0, -76); ctx.lineTo(-11, -92); ctx.lineTo(11, -92); ctx.closePath(); ctx.fill();
  }
  ctx.restore();
}
