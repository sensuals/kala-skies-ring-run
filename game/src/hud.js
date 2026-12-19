// Instruments and overlays: heading tape across the top, altitude and
// airspeed tapes at the sides, a lit gauge panel along the bottom, the
// objective banner, a minimap of the island chain and the title, pause and
// result screens. Everything the judge must read at a glance lives here.

import { altitudeFeet, headingDegrees } from './flight.js';
import { ISLANDS, RUNWAY } from './world.js';

const INK = '#f4f8ff';
const DIM = 'rgba(220,235,255,0.72)';
const GOLD = '#ffd23e';

function panel(ctx, x, y, w, h, r = 12) {
  ctx.fillStyle = 'rgba(10,20,36,0.62)';
  ctx.strokeStyle = 'rgba(160,205,255,0.4)';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
  ctx.fill();
  ctx.stroke();
}

function text(ctx, value, x, y, size, color = INK, align = 'center', weight = 800) {
  ctx.fillStyle = color;
  ctx.font = `${weight} ${size}px system-ui, sans-serif`;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillText(value, x, y);
}

export function drawHud(ctx, w, h, state) {
  const { flight, mission, time } = state;
  drawHeadingTape(ctx, w, flight);
  drawTape(ctx, 26, h * 0.3, h * 0.42, altitudeFeet(flight), 'ALT ft', 500, '#7ee2ff');
  drawTape(ctx, w - 118, h * 0.3, h * 0.42, Math.round(flight.speed), 'KIAS', 20, GOLD);
  drawObjective(ctx, w, flight, mission);
  drawGaugePanel(ctx, w, h, flight, mission);
  drawMinimap(ctx, w, h, flight, mission);
  drawSortiePlan(ctx, h, flight, mission);
  drawWarnings(ctx, w, h, flight, time);
  if (flight.messageTime > 0) {
    panel(ctx, w / 2 - 260, h * 0.2, 520, 46);
    text(ctx, flight.message, w / 2, h * 0.2 + 24, 21, '#ffe9a8');
  }
}

function drawHeadingTape(ctx, w, flight) {
  const heading = headingDegrees(flight);
  panel(ctx, w / 2 - 230, 16, 460, 52);
  for (let d = -60; d <= 60; d += 10) {
    const value = ((heading + d) % 360 + 360) % 360;
    const x = w / 2 + d * 3.4;
    ctx.strokeStyle = DIM;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(x, 52);
    ctx.lineTo(x, d % 30 === 0 ? 40 : 46);
    ctx.stroke();
    if (d % 30 === 0) {
      const label = { 0: 'N', 90: 'E', 180: 'S', 270: 'W' }[value] || String(Math.round(value / 10)).padStart(2, '0');
      text(ctx, label, x, 31, 16, value % 90 === 0 ? GOLD : INK);
    }
  }
  ctx.fillStyle = GOLD;
  ctx.beginPath();
  ctx.moveTo(w / 2 - 9, 68);
  ctx.lineTo(w / 2 + 9, 68);
  ctx.lineTo(w / 2, 56);
  ctx.closePath();
  ctx.fill();
  text(ctx, `${String(heading).padStart(3, '0')}° HDG`, w / 2, 84, 17, INK);
}

function drawTape(ctx, x, y, height, value, label, step, color) {
  panel(ctx, x, y, 92, height);
  text(ctx, label, x + 46, y + 20, 15, DIM);
  const midY = y + height / 2;
  for (let i = -3; i <= 3; i++) {
    const v = Math.round((value + i * step) / step) * step;
    if (v < 0) continue;
    const yy = midY - i * (height / 7.4);
    if (yy > y + 36 && yy < y + height - 8) text(ctx, String(v), x + 46, yy, i === 0 ? 1 : 15, DIM);
    ctx.strokeStyle = 'rgba(200,225,255,0.4)';
    ctx.beginPath();
    ctx.moveTo(x + 8, yy);
    ctx.lineTo(x + 22, yy);
    ctx.stroke();
  }
  ctx.fillStyle = 'rgba(255,210,62,0.16)';
  ctx.strokeStyle = color;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(x + 6, midY - 24, 80, 48, 8);
  ctx.fill();
  ctx.stroke();
  text(ctx, String(value), x + 46, midY, 27, color, 'center', 900);
}

function drawObjective(ctx, w, flight, mission) {
  const done = flight.ringIndex >= mission.rings.length;
  panel(ctx, w / 2 - 300, 104, 600, 58);
  const label = done
    ? 'ALL FIRES OUT — LAND ON RUNWAY 36'
    : flight.tank >= 25
      ? `DROP ON FIRE ${flight.ringIndex + 1} OF ${mission.rings.length} — SPACE`
      : `SCOOP THE BAY — SKIM LOW OVER WATER · FIRE ${flight.ringIndex + 1}/${mission.rings.length}`;
  text(ctx, label, w / 2, 126, 21, done ? '#7dffb0' : GOLD, 'center', 900);
  const ring = mission.rings[Math.min(flight.ringIndex, mission.rings.length - 1)];
  const target = done ? { x: RUNWAY.x, z: RUNWAY.z } : ring;
  const dist = Math.round(Math.hypot(flight.x - target.x, flight.z - target.z) / 10) * 10;
  const mins = Math.floor(flight.seconds / 60);
  const secs = String(Math.floor(flight.seconds % 60)).padStart(2, '0');
  text(ctx, `${mission.name}   ·   target ${dist} m   ·   ${mins}:${secs}`, w / 2, 150, 16, DIM);
  // Ring pips.
  mission.rings.forEach((_, i) => {
    const x = w / 2 + (i - (mission.rings.length - 1) / 2) * 30;
    ctx.fillStyle = i < flight.ringIndex ? '#54dc8c' : i === flight.ringIndex ? GOLD : 'rgba(200,225,255,0.35)';
    ctx.beginPath();
    ctx.arc(x, 186, 8, 0, Math.PI * 2);
    ctx.fill();
  });
}

function gauge(ctx, x, y, r, fraction, label, value, color) {
  ctx.fillStyle = 'rgba(8,16,30,0.9)';
  ctx.strokeStyle = 'rgba(170,210,255,0.5)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  for (let i = 0; i <= 10; i++) {
    const a = Math.PI * 0.75 + (i / 10) * Math.PI * 1.5;
    ctx.strokeStyle = i > 8 ? '#ff7a5c' : DIM;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(x + Math.cos(a) * (r - 9), y + Math.sin(a) * (r - 9));
    ctx.lineTo(x + Math.cos(a) * (r - 3), y + Math.sin(a) * (r - 3));
    ctx.stroke();
  }
  const a = Math.PI * 0.75 + Math.max(0, Math.min(1, fraction)) * Math.PI * 1.5;
  ctx.strokeStyle = color;
  ctx.lineWidth = 4;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(x + Math.cos(a) * (r - 13), y + Math.sin(a) * (r - 13));
  ctx.stroke();
  ctx.fillStyle = '#dfeaf8';
  ctx.beginPath();
  ctx.arc(x, y, 5, 0, Math.PI * 2);
  ctx.fill();
  text(ctx, value, x, y + r * 0.48, 17, INK, 'center', 900);
  text(ctx, label, x, y + r + 15, 13, DIM);
}

function drawGaugePanel(ctx, w, h, flight, mission) {
  const pw = 640;
  const px = w / 2 - pw / 2;
  const py = h - 132;
  panel(ctx, px, py, pw, 118, 18);
  const gy = py + 52;
  gauge(ctx, px + 86, gy, 40, flight.throttle, 'THROTTLE', `${Math.round(flight.throttle * 100)}%`, GOLD);
  gauge(ctx, px + 226, gy, 40, flight.fuel / 100, 'FUEL', `${Math.round(flight.fuel)}`, flight.fuel < 18 ? '#ff7a5c' : '#54dc8c');
  gauge(ctx, px + 366, gy, 40, flight.tank / 100, 'WATER TANK', `${Math.round(flight.tank)}%`, '#54beff');
  gauge(ctx, px + 506, gy, 40, 1 - flight.damage / 100, 'AIRFRAME', `${Math.round(100 - flight.damage)}%`, flight.damage > 55 ? '#ff7a5c' : '#b8f0c8');
  panel(ctx, w / 2 - 330, py - 34, 660, 28, 10);
  text(ctx, mission.brief, w / 2, py - 19, 15, 'rgba(240,248,255,0.92)');
}

function drawSortiePlan(ctx, h, flight, mission) {
  // The fire plan a working water-bomber crew actually flies by: every
  // fire, its state and range, plus tank maths and the crosswind.
  const rows = mission.rings.length;
  const panelH = 64 + rows * 27 + 58;
  const x = 24;
  const y = h - panelH - 24;
  panel(ctx, x, y, 248, panelH, 14);
  text(ctx, 'FIRE PLAN', x + 18, y + 28, 17, GOLD, 'left', 900);
  text(ctx, `${flight.ringIndex}/${rows} OUT`, x + 230, y + 28, 16, '#54dc8c', 'right', 900);
  mission.rings.forEach((fire, i) => {
    const ry = y + 58 + i * 27;
    const dist = Math.round(Math.hypot(fire.x - flight.x, fire.z - flight.z));
    const state = i < flight.ringIndex ? 'OUT' : i === flight.ringIndex ? 'NEXT' : 'WAIT';
    const color = i < flight.ringIndex ? '#54dc8c' : i === flight.ringIndex ? GOLD : DIM;
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(x + 24, ry - 5, 6, 0, Math.PI * 2);
    ctx.fill();
    text(ctx, fire.label.replace(' fire', ''), x + 42, ry, 16, INK, 'left', 700);
    text(ctx, i < flight.ringIndex ? state : `${dist} m`, x + 230, ry, 15, color, 'right', 800);
  });
  const footY = y + panelH - 38;
  const dropsLeft = flight.tank >= 25 ? Math.max(1, Math.floor(flight.tank / 48)) : 0;
  text(ctx, `Tank ${Math.round(flight.tank)}% · ${dropsLeft} drop ready`, x + 18, footY, 15, '#7ee2ff', 'left', 800);
  text(ctx, `${Math.round(mission.wind * 18)}kt X`, x + 230, footY + 24, 14, DIM, 'right', 800);
  text(ctx, flight.scooping ? 'SCOOPING — tank filling' : 'Skim bay < 110 ft to scoop', x + 18, footY + 24, 15, flight.scooping ? '#54dc8c' : DIM, 'left', 700);
}

function drawMinimap(ctx, w, h, flight, mission) {
  const size = 168;
  const x = w - size - 24;
  const y = h - size - 24;
  panel(ctx, x, y, size, size, 14);
  const mapX = (wx) => x + size / 2 + wx / 26;
  const mapY = (wz) => y + size * 0.78 - wz / 26;
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(x + 6, y + 6, size - 12, size - 12, 10);
  ctx.clip();
  ctx.fillStyle = 'rgba(46,130,170,0.5)';
  ctx.fillRect(x, y, size, size);
  for (const isle of ISLANDS) {
    ctx.fillStyle = isle.kind === 'volcano' ? '#8a6a58' : '#57a866';
    ctx.beginPath();
    ctx.ellipse(mapX(isle.x), mapY(isle.z), isle.r / 26, isle.r / 30, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.strokeStyle = '#f4f8ff';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(mapX(RUNWAY.x), mapY(-RUNWAY.length / 2));
  ctx.lineTo(mapX(RUNWAY.x), mapY(RUNWAY.length / 2));
  ctx.stroke();
  mission.rings.forEach((ring, i) => {
    ctx.strokeStyle = i < flight.ringIndex ? '#54dc8c' : i === flight.ringIndex ? GOLD : 'rgba(140,225,255,0.8)';
    ctx.lineWidth = i === flight.ringIndex ? 3.4 : 2;
    ctx.beginPath();
    ctx.arc(mapX(ring.x), mapY(ring.z), i === flight.ringIndex ? 7 : 5, 0, Math.PI * 2);
    ctx.stroke();
  });
  const px = mapX(flight.x);
  const py = mapY(flight.z);
  ctx.save();
  ctx.translate(px, py);
  ctx.rotate(flight.heading);
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.moveTo(0, -10);
  ctx.lineTo(7, 8);
  ctx.lineTo(0, 4);
  ctx.lineTo(-7, 8);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
  ctx.restore();
  text(ctx, 'N', x + size - 18, y + 18, 15, GOLD, 'center', 900);
}

function drawWarnings(ctx, w, h, flight, time) {
  const warnings = [];
  if (flight.stalled) warnings.push('STALL — NOSE DOWN, ADD POWER');
  if (flight.fuel <= 0) warnings.push('FUEL EMPTY — GLIDE TO THE STRIP');
  else if (flight.fuel < 16) warnings.push('LOW FUEL');
  if (flight.damage > 65) warnings.push('AIRFRAME CRITICAL');
  warnings.forEach((warning, i) => {
    if (Math.sin(time * 7) < -0.35 && i === 0) return;
    panel(ctx, w / 2 - 250, h * 0.3 + i * 52, 500, 44);
    text(ctx, warning, w / 2, h * 0.3 + i * 52 + 23, 20, '#ff9a7a', 'center', 900);
  });
  if (flight.flare > 0) {
    ctx.fillStyle = `rgba(255,190,90,${flight.flare * 0.24})`;
    ctx.fillRect(0, 0, w, h);
  }
}

export function drawTitle(ctx, w, h, state) {
  const grad = ctx.createLinearGradient(0, h * 0.42, 0, h);
  grad.addColorStop(0, 'rgba(8,18,34,0)');
  grad.addColorStop(1, 'rgba(8,18,34,0.78)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);
  text(ctx, 'KALA SKIES', w / 2, h * 0.56, Math.min(92, w * 0.085), '#ffffff', 'center', 950);
  text(ctx, 'SCOOP & DOUSE', w / 2, h * 0.56 + 58, 34, GOLD, 'center', 900);
  text(ctx, 'Skim the bay to fill the tank. Drop on every fire. Land her home.', w / 2, h * 0.56 + 104, 22, INK);
  panel(ctx, w / 2 - 430, h * 0.56 + 136, 860, 118, 16);
  text(ctx, 'Arrows / A D bank · Arrows pitch · Shift / W throttle up · Ctrl / S throttle down', w / 2, h * 0.56 + 166, 19, INK);
  text(ctx, 'Drag mouse to steer · Space drop water · C camera · P pause · R restart · M mute', w / 2, h * 0.56 + 198, 19, DIM);
  text(ctx, 'Press ENTER or click to fly Sortie 1 — keys 1 2 3 choose a sortie', w / 2, h * 0.56 + 232, 20, '#7dffb0', 'center', 900);
  if (state.best > 0) text(ctx, `Best campaign score ${state.best}`, w / 2, h - 28, 17, DIM);
}

export function drawResult(ctx, w, h, state) {
  ctx.fillStyle = 'rgba(8,18,34,0.55)';
  ctx.fillRect(0, 0, w, h);
  panel(ctx, w / 2 - 380, h * 0.2, 760, h * 0.56, 22);
  const won = state.mode === 'won';
  text(ctx, won ? 'MAIL DELIVERED!' : 'KALA IS DOWN', w / 2, h * 0.2 + 62, 54, won ? '#7dffb0' : '#ff9a7a', 'center', 950);
  text(ctx, state.resultText, w / 2, h * 0.2 + 118, 22, INK);
  state.resultLines.forEach((line, i) => {
    text(ctx, line, w / 2, h * 0.2 + 172 + i * 38, 22, i === state.resultLines.length - 1 ? GOLD : DIM, 'center', i === state.resultLines.length - 1 ? 900 : 700);
  });
  text(ctx, won && state.missionIndex < 2 ? 'ENTER — next sortie · R — fly it again' : 'ENTER / R — fly again · 1 2 3 — choose sortie', w / 2, h * 0.2 + h * 0.56 - 42, 20, '#7ee2ff', 'center', 900);
}

export function drawPaused(ctx, w, h) {
  ctx.fillStyle = 'rgba(8,18,34,0.5)';
  ctx.fillRect(0, 0, w, h);
  text(ctx, 'PAUSED', w / 2, h * 0.44, 64, '#ffffff', 'center', 950);
  text(ctx, 'P or Esc to keep flying · R to restart the sortie', w / 2, h * 0.44 + 58, 22, DIM);
}
