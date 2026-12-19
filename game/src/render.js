// The chase-camera renderer: a small software 3D painter that draws the
// island chain, sea, rings, runway and Kala herself on one canvas. Polygons
// are depth-sorted each frame, colours are fogged toward the horizon, and
// the three sorties each get their own sky so morning, golden hour and dusk
// read as different flights over the same home waters.

import { ISLANDS, RUNWAY, TOWNS, cloudSpots, palmSpots, terrainHeight } from './world.js';

const PALETTES = {
  morning: {
    skyTop: '#2e6fb8', skyMid: '#79b7e3', horizon: '#dff2f7', fog: [214, 238, 246],
    sea: [24, 105, 148], seaAlt: [31, 122, 166], sun: '#fff3c4', sunX: 0.78, sunY: 0.2,
  },
  golden: {
    skyTop: '#3a5f9e', skyMid: '#e8a56b', horizon: '#ffe3b3', fog: [246, 205, 160],
    sea: [26, 92, 128], seaAlt: [38, 112, 140], sun: '#ffd98a', sunX: 0.22, sunY: 0.34,
  },
  dusk: {
    skyTop: '#1d2a5e', skyMid: '#7a4a86', horizon: '#ff9e6b', fog: [196, 140, 150],
    sea: [18, 58, 96], seaAlt: [26, 74, 112], sun: '#ffb37a', sunX: 0.5, sunY: 0.46,
  },
};

const PALMS = palmSpots();
const CLOUDS = cloudSpots();

function mix(rgb, fog, t) {
  const k = Math.max(0, Math.min(1, t));
  return `rgb(${Math.round(rgb[0] + (fog[0] - rgb[0]) * k)},${Math.round(rgb[1] + (fog[1] - rgb[1]) * k)},${Math.round(rgb[2] + (fog[2] - rgb[2]) * k)})`;
}

function shade(rgb, f) {
  return [Math.min(255, rgb[0] * f), Math.min(255, rgb[1] * f), Math.min(255, rgb[2] * f)];
}

export function makeCamera(flight, mode, time) {
  const back = mode === 'cockpit' ? 6 : 118;
  const lift = mode === 'cockpit' ? 7 : 34;
  const fx = Math.sin(flight.heading);
  const fz = Math.cos(flight.heading);
  const shake = flight.shake ? Math.sin(time * 47) * flight.shake * 2.4 : 0;
  return {
    x: flight.x - fx * back,
    y: flight.y + lift + shake,
    z: flight.z - fz * back,
    fx, fz,
    pitch: flight.pitch * 0.72 - 0.045,
    roll: -flight.bank * 0.58,
  };
}

function projector(cam, w, h) {
  const focal = h * 1.28;
  const cp = Math.cos(cam.pitch);
  const sp = Math.sin(cam.pitch);
  const fwd = [cam.fx * cp, sp, cam.fz * cp];
  const right = [cam.fz, 0, -cam.fx];
  const up = [
    fwd[1] * right[2] - fwd[2] * right[1],
    fwd[2] * right[0] - fwd[0] * right[2],
    fwd[0] * right[1] - fwd[1] * right[0],
  ];
  const cosR = Math.cos(cam.roll);
  const sinR = Math.sin(cam.roll);
  return (x, y, z) => {
    const dx = x - cam.x;
    const dy = y - cam.y;
    const dz = z - cam.z;
    const cz = dx * fwd[0] + dy * fwd[1] + dz * fwd[2];
    if (cz < 8) return null;
    const cx = dx * right[0] + dy * right[1] + dz * right[2];
    const cy = dx * up[0] + dy * up[1] + dz * up[2];
    let sx = (cx / cz) * focal;
    let sy = -(cy / cz) * focal;
    const rx = sx * cosR - sy * sinR;
    const ry = sx * sinR + sy * cosR;
    return { x: w / 2 + rx, y: h / 2 + ry, z: cz, scale: focal / cz };
  };
}

function poly(ctx, project, pts, fill, fog, alpha = 1) {
  const screen = [];
  let depth = 0;
  for (const p of pts) {
    const s = project(p[0], p[1], p[2]);
    if (!s) return;
    screen.push(s);
    depth += s.z;
  }
  depth /= pts.length;
  ctx.globalAlpha = alpha;
  ctx.fillStyle = Array.isArray(fill) ? mix(fill, fog, depth / 5200) : fill;
  ctx.beginPath();
  ctx.moveTo(screen[0].x, screen[0].y);
  for (let i = 1; i < screen.length; i++) ctx.lineTo(screen[i].x, screen[i].y);
  ctx.closePath();
  ctx.fill();
  ctx.globalAlpha = 1;
  return depth;
}

function groundColor(y, kind, light) {
  let base;
  if (y < 7) base = [232, 214, 160];
  else if (y < 42) base = [86, 168, 92];
  else if (y < 120) base = [52, 138, 76];
  else if (y < 230) base = [44, 112, 70];
  else base = [104, 96, 88];
  if (kind === 'volcano' && y > 260) base = [74, 62, 62];
  if (kind === 'volcano' && y > 390) base = [196, 84, 52];
  if (kind === 'cay' && y < 30) base = [238, 222, 172];
  return shade(base, light);
}

export function drawScene(ctx, w, h, state) {
  const { flight, mission, time, cameraMode } = state;
  const pal = PALETTES[mission.sky] || PALETTES.morning;
  const cam = makeCamera(flight, cameraMode, time);
  const project = projector(cam, w, h);

  const sky = ctx.createLinearGradient(0, 0, 0, h * 0.72);
  sky.addColorStop(0, pal.skyTop);
  sky.addColorStop(0.55, pal.skyMid);
  sky.addColorStop(1, pal.horizon);
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, w, h);

  // Sun with a soft halo, placed per sortie.
  const sunX = w * pal.sunX;
  const sunY = h * pal.sunY;
  const halo = ctx.createRadialGradient(sunX, sunY, 4, sunX, sunY, h * 0.42);
  halo.addColorStop(0, 'rgba(255,244,200,0.85)');
  halo.addColorStop(0.18, 'rgba(255,230,170,0.35)');
  halo.addColorStop(1, 'rgba(255,230,170,0)');
  ctx.fillStyle = halo;
  ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = pal.sun;
  ctx.beginPath();
  ctx.arc(sunX, sunY, h * 0.045, 0, Math.PI * 2);
  ctx.fill();

  drawSea(ctx, project, pal, flight, time);
  drawIslands(ctx, project, pal, flight);
  drawFields(ctx, project, pal);
  drawAirfield(ctx, project, pal, time);
  drawTowns(ctx, project, pal);
  drawPalms(ctx, project, pal);
  drawFires(ctx, project, mission, flight, time);
  drawRings(ctx, project, mission, flight, time);
  drawWaterEffects(ctx, project, state, time);
  drawClouds(ctx, project, pal, time);
  drawSmoke(ctx, project, time);
  if (cameraMode !== 'cockpit') drawPlane(ctx, w, h, flight, time);
  else drawCockpitFrame(ctx, w, h, flight, time);
}

function drawSea(ctx, project, pal, flight, time) {
  const step = 420;
  const range = 7;
  const baseX = Math.round(flight.x / step) * step;
  const baseZ = Math.round(flight.z / step) * step;
  const cells = [];
  for (let i = -range; i <= range; i++) {
    for (let j = -range; j <= range; j++) {
      const x = baseX + i * step;
      const z = baseZ + j * step;
      const d = Math.hypot(x - flight.x, z - flight.z);
      cells.push({ x, z, d, alt: (i + j) % 2 === 0 });
    }
  }
  cells.sort((a, b) => b.d - a.d);
  for (const cell of cells) {
    const sparkle = 0.96 + 0.07 * Math.sin(time * 1.7 + cell.x * 0.01 + cell.z * 0.013);
    const color = shade(cell.alt ? pal.sea : pal.seaAlt, sparkle);
    poly(ctx, project, [
      [cell.x - step / 2, 0, cell.z - step / 2],
      [cell.x + step / 2, 0, cell.z - step / 2],
      [cell.x + step / 2, 0, cell.z + step / 2],
      [cell.x - step / 2, 0, cell.z + step / 2],
    ], color, pal.fog);
  }
}

function drawIslands(ctx, project, pal, flight) {
  const sorted = [...ISLANDS].sort((a, b) =>
    Math.hypot(b.x - flight.x, b.z - flight.z) - Math.hypot(a.x - flight.x, a.z - flight.z));
  for (const isle of sorted) {
    if (Math.hypot(isle.x - flight.x, isle.z - flight.z) > 5600) continue;
    const seg = 30;
    const levels = [1, 0.78, 0.55, 0.34, 0.16, 0.02];
    for (let li = 0; li < levels.length - 1; li++) {
      for (let s = 0; s < seg; s++) {
        const a0 = (s / seg) * Math.PI * 2;
        const a1 = ((s + 1) / seg) * Math.PI * 2;
        const pts = [];
        for (const [a, f] of [[a0, levels[li]], [a1, levels[li]], [a1, levels[li + 1]], [a0, levels[li + 1]]]) {
          const x = isle.x + Math.cos(a) * isle.r * f;
          const z = isle.z + Math.sin(a) * isle.r * f;
          pts.push([x, Math.max(0, terrainHeight(x, z)), z]);
        }
        const midY = pts.reduce((sum, p) => sum + p[1], 0) / 4;
        const light = 0.82 + 0.3 * Math.max(0, Math.cos(a0 - 0.7));
        poly(ctx, project, pts, groundColor(midY, isle.kind, light), pal.fog);
      }
    }
  }
}

function drawFields(ctx, project, pal) {
  // Patchwork fields and a coast road on the home island, so low flight
  // over land has texture and scale instead of one flat green.
  const patches = [
    [-520, 620, 300, 210, [196, 178, 92]], [-180, 760, 260, 190, [116, 186, 96]],
    [300, 700, 320, 220, [150, 198, 104]], [560, 420, 240, 300, [214, 196, 116]],
    [-620, 180, 280, 240, [128, 190, 110]], [420, -420, 340, 240, [170, 204, 112]],
    [-460, -380, 320, 260, [204, 186, 104]], [-1080, 2050, 300, 220, [150, 198, 104]],
    [1420, 1250, 280, 200, [196, 178, 92]], [-420, 3820, 300, 210, [128, 190, 110]],
  ];
  for (const [x, z, sx, sz, color] of patches) {
    const y = Math.max(3, terrainHeight(x, z)) + 1.2;
    poly(ctx, project, [
      [x - sx / 2, y, z - sz / 2], [x + sx / 2, y, z - sz / 2],
      [x + sx / 2, y, z + sz / 2], [x - sx / 2, y, z + sz / 2],
    ], color, pal.fog, 0.88);
  }
  const road = [[150, -520], [210, 60], [250, 520], [180, 980], [-80, 1320]];
  for (let i = 0; i < road.length - 1; i++) {
    const [x0, z0] = road[i];
    const [x1, z1] = road[i + 1];
    const y0 = Math.max(3, terrainHeight(x0, z0)) + 1.6;
    const y1 = Math.max(3, terrainHeight(x1, z1)) + 1.6;
    poly(ctx, project, [[x0 - 9, y0, z0], [x0 + 9, y0, z0], [x1 + 9, y1, z1], [x1 - 9, y1, z1]], [226, 214, 190], pal.fog);
  }
}

function box(ctx, project, pal, x, y, z, sx, sy, sz, wall, roof) {
  const x0 = x - sx / 2; const x1 = x + sx / 2;
  const z0 = z - sz / 2; const z1 = z + sz / 2;
  poly(ctx, project, [[x0, y, z1], [x1, y, z1], [x1, y + sy, z1], [x0, y + sy, z1]], shade(wall, 0.92), pal.fog);
  poly(ctx, project, [[x1, y, z0], [x1, y, z1], [x1, y + sy, z1], [x1, y + sy, z0]], shade(wall, 0.76), pal.fog);
  poly(ctx, project, [[x0, y + sy, z0], [x1, y + sy, z0], [x1, y + sy, z1], [x0, y + sy, z1]], roof, pal.fog);
}

function drawAirfield(ctx, project, pal, time) {
  const hw = RUNWAY.width / 2;
  const hl = RUNWAY.length / 2;
  const y = 15;
  poly(ctx, project, [[-hw - 26, y - 1, -hl - 60], [hw + 26, y - 1, -hl - 60], [hw + 26, y - 1, hl + 60], [-hw - 26, y - 1, hl + 60]], [96, 150, 84], pal.fog);
  poly(ctx, project, [[-hw, y, -hl], [hw, y, -hl], [hw, y, hl], [-hw, y, hl]], [52, 56, 64], pal.fog);
  for (let z = -hl + 40; z < hl - 20; z += 74) {
    poly(ctx, project, [[-2.4, y + 0.4, z], [2.4, y + 0.4, z], [2.4, y + 0.4, z + 34], [-2.4, y + 0.4, z + 34]], [245, 245, 238], pal.fog);
  }
  for (const side of [-1, 1]) {
    poly(ctx, project, [[side * (hw - 3), y + 0.3, -hl], [side * (hw - 1), y + 0.3, -hl], [side * (hw - 1), y + 0.3, hl], [side * (hw - 3), y + 0.3, hl]], [250, 204, 84], pal.fog);
    for (let z = -hl; z <= hl; z += 90) {
      const s = project(side * (hw + 9), y + 3, z);
      if (!s) continue;
      ctx.fillStyle = Math.sin(time * 3 + z) > 0 ? '#ffe27a' : '#ffb84d';
      ctx.beginPath();
      ctx.arc(s.x, s.y, Math.max(1.4, s.scale * 2.2), 0, Math.PI * 2);
      ctx.fill();
    }
  }
  // Threshold bars and the big runway number, readable on approach.
  for (let i = -3; i <= 3; i++) {
    if (i === 0) continue;
    poly(ctx, project, [[i * 6 - 2, y + 0.5, -hl + 14], [i * 6 + 2, y + 0.5, -hl + 14], [i * 6 + 2, y + 0.5, -hl + 62], [i * 6 - 2, y + 0.5, -hl + 62]], [248, 248, 242], pal.fog);
  }
  const num = project(0, y + 1, -hl + 118);
  if (num && num.z < 2400) {
    ctx.save();
    ctx.translate(num.x, num.y);
    ctx.fillStyle = 'rgba(250,250,244,0.95)';
    ctx.font = `900 ${Math.max(10, num.scale * 30)}px system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.fillText('36', 0, 0);
    ctx.restore();
  }
  // Hangar, tower and windsock beside the strip.
  box(ctx, project, pal, 150, y, -120, 130, 44, 90, [214, 196, 168], [150, 64, 52]);
  box(ctx, project, pal, -140, y, 90, 44, 92, 44, [226, 220, 205], [70, 90, 110]);
  box(ctx, project, pal, -140, y + 92, 90, 58, 26, 58, [120, 190, 220], [52, 64, 82]);
  const sockBase = project(86, y, 210);
  const sockTip = project(86 + Math.sin(time * 2.2) * 9, y + 34, 210 + 20);
  if (sockBase && sockTip) {
    ctx.strokeStyle = '#f3f3ee';
    ctx.lineWidth = Math.max(1, sockBase.scale * 1.6);
    ctx.beginPath();
    ctx.moveTo(sockBase.x, sockBase.y);
    ctx.lineTo(sockBase.x, sockBase.y - sockBase.scale * 34);
    ctx.stroke();
    ctx.strokeStyle = '#ff7a3c';
    ctx.lineWidth = Math.max(2, sockBase.scale * 5);
    ctx.beginPath();
    ctx.moveTo(sockBase.x, sockBase.y - sockBase.scale * 34);
    ctx.lineTo(sockTip.x, sockTip.y);
    ctx.stroke();
  }
}

function drawTowns(ctx, project, pal) {
  for (const town of TOWNS) {
    for (let i = 0; i < 14; i++) {
      const x = town.x + ((i * 67) % 190) - 95;
      const z = town.z + ((i * 113) % 170) - 85;
      const y = Math.max(2, terrainHeight(x, z));
      const roof = [[176, 76, 56], [64, 110, 140], [196, 140, 64]][i % 3];
      box(ctx, project, pal, x, y, z, 26, 18 + (i % 4) * 5, 24, [238, 228, 208], roof);
    }
  }
}

function drawPalms(ctx, project, pal) {
  for (const palm of PALMS) {
    const base = project(palm.x, palm.y, palm.z);
    if (!base || base.z > 2600) continue;
    const topX = base.x + palm.lean * base.scale * palm.size;
    const topY = base.y - base.scale * palm.size;
    ctx.strokeStyle = 'rgba(96,72,44,0.9)';
    ctx.lineWidth = Math.max(1, base.scale * 1.5);
    ctx.beginPath();
    ctx.moveTo(base.x, base.y);
    ctx.quadraticCurveTo(base.x + palm.lean * base.scale * 6, (base.y + topY) / 2, topX, topY);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(38,128,66,0.92)';
    ctx.lineWidth = Math.max(1, base.scale * 1.8);
    for (let f = 0; f < 6; f++) {
      const a = (f / 6) * Math.PI * 2 + palm.lean;
      ctx.beginPath();
      ctx.moveTo(topX, topY);
      ctx.quadraticCurveTo(
        topX + Math.cos(a) * base.scale * 11,
        topY - base.scale * 5,
        topX + Math.cos(a) * base.scale * 17,
        topY + base.scale * 4,
      );
      ctx.stroke();
    }
  }
}

function drawFires(ctx, project, mission, flight, time) {
  mission.rings.forEach((fire, index) => {
    const groundY = Math.max(2, terrainHeight(fire.x, fire.z));
    const base = project(fire.x, groundY, fire.z);
    if (!base || base.z > 5200) return;
    const out = index < flight.ringIndex;
    const s = base.scale;
    // Scorched patch under every fire, steaming once doused.
    ctx.fillStyle = out ? 'rgba(70,80,74,0.85)' : 'rgba(46,32,26,0.9)';
    ctx.beginPath();
    ctx.ellipse(base.x, base.y, Math.max(4, s * 54), Math.max(2, s * 17), 0, 0, Math.PI * 2);
    ctx.fill();
    if (out) {
      for (let i = 0; i < 5; i++) {
        const t = (time * 0.14 + i / 5) % 1;
        ctx.fillStyle = `rgba(245,248,250,${0.5 - t * 0.4})`;
        ctx.beginPath();
        ctx.arc(base.x + Math.sin(i * 3.1) * s * 22, base.y - t * s * 95, Math.max(2, s * (13 + t * 26)), 0, Math.PI * 2);
        ctx.fill();
      }
      return;
    }
    // Layered flames with a dark smoke column: the stakes, visible far off.
    for (let i = 0; i < 7; i++) {
      const t = (time * 0.1 + i / 7) % 1;
      ctx.fillStyle = `rgba(52,48,52,${0.42 - t * 0.32})`;
      ctx.beginPath();
      ctx.arc(base.x + t * s * 66 + Math.sin(i * 2.4) * s * 12, base.y - s * 70 - t * s * 210, Math.max(2, s * (17 + t * 42)), 0, Math.PI * 2);
      ctx.fill();
    }
    const flicker = 0.86 + 0.2 * Math.sin(time * 11 + index * 2.7);
    const layers = [
      ['rgba(232,72,26,0.92)', 40, 82],
      ['rgba(248,132,32,0.95)', 29, 64],
      ['rgba(255,196,54,0.97)', 18, 46],
      ['rgba(255,244,190,0.98)', 9, 28],
    ];
    for (const [color, halfW, tall] of layers) {
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.moveTo(base.x - s * halfW, base.y);
      ctx.quadraticCurveTo(base.x - s * halfW * 0.4, base.y - s * tall * 0.62 * flicker, base.x + Math.sin(time * 7 + halfW) * s * 8, base.y - s * tall * flicker);
      ctx.quadraticCurveTo(base.x + s * halfW * 0.46, base.y - s * tall * 0.58 * flicker, base.x + s * halfW, base.y);
      ctx.closePath();
      ctx.fill();
    }
    ctx.fillStyle = 'rgba(255,150,60,0.35)';
    ctx.beginPath();
    ctx.ellipse(base.x, base.y - s * 8, Math.max(3, s * 72), Math.max(2, s * 20), 0, 0, Math.PI * 2);
    ctx.fill();
  });
}

function drawWaterEffects(ctx, project, state, time) {
  const flight = state.flight;
  // Scoop spray streaming from the floats.
  if (flight.spray > 0.05) {
    for (let i = 0; i < 26; i++) {
      const back = 34 + (i / 26) * 120;
      const spread = Math.sin(i * 12.9898) * 26;
      const p = project(
        flight.x - Math.sin(flight.heading) * back + Math.cos(flight.heading) * spread,
        Math.max(2, flight.y - 8 + Math.sin(i * 7.3 + time * 9) * 7 - back * 0.05),
        flight.z - Math.cos(flight.heading) * back - Math.sin(flight.heading) * spread,
      );
      if (!p) continue;
      ctx.fillStyle = `rgba(235,250,255,${0.75 * flight.spray * (1 - i / 30)})`;
      ctx.beginPath();
      ctx.arc(p.x, p.y, Math.min(15, Math.max(1.4, p.scale * (4 + i * 0.26))), 0, Math.PI * 2);
      ctx.fill();
    }
  }
  // The falling bellyful: a blue arc of water toward the fire.
  const drop = state.dropAnim;
  if (drop && drop.t < 1) {
    for (let i = 0; i < 34; i++) {
      const t = Math.max(0, drop.t - i * 0.012);
      const p = project(
        drop.x + drop.vx * t * 1.15 + Math.sin(i * 9.7) * 9,
        drop.y - 210 * t * t,
        drop.z + drop.vz * t * 1.15 + Math.cos(i * 7.1) * 9,
      );
      if (!p) continue;
      ctx.fillStyle = `rgba(64,178,255,${0.95 - i * 0.016})`;
      ctx.beginPath();
      ctx.arc(p.x, p.y, Math.min(26, Math.max(2.4, p.scale * (11 - i * 0.16))), 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

function drawRings(ctx, project, mission, flight, time) {
  mission.rings.forEach((ring, index) => {
    const prev = mission.rings[index - 1] || { x: 0, y: 150, z: -980 };
    const next = mission.rings[index + 1] || { x: RUNWAY.x, y: 60, z: RUNWAY.z };
    let nx = next.x - prev.x;
    let nz = next.z - prev.z;
    const len = Math.hypot(nx, nz) || 1;
    nx /= len; nz /= len;
    const right = [nz, 0, -nx];
    const pts = [];
    for (let i = 0; i <= 40; i++) {
      const a = (i / 40) * Math.PI * 2;
      pts.push(project(
        ring.x + right[0] * Math.cos(a) * ring.r,
        ring.y + Math.sin(a) * ring.r,
        ring.z + right[2] * Math.cos(a) * ring.r,
      ));
    }
    if (pts.some((p) => !p)) return;
    const isNext = index === flight.ringIndex;
    const done = index < flight.ringIndex;
    const pulse = 0.75 + 0.25 * Math.sin(time * 4.2);
    const color = done ? 'rgba(84,220,140,0.55)' : isNext ? `rgba(255,196,54,${pulse})` : 'rgba(92,220,255,0.62)';
    if (isNext) {
      const top = project(ring.x, ring.y + 330, ring.z);
      const mid = project(ring.x, ring.y, ring.z);
      if (top && mid) {
        const grad = ctx.createLinearGradient(mid.x, mid.y, top.x, top.y);
        grad.addColorStop(0, 'rgba(255,205,80,0.34)');
        grad.addColorStop(1, 'rgba(255,205,80,0)');
        ctx.fillStyle = grad;
        const beamW = Math.max(3, mid.scale * 13);
        ctx.fillRect(mid.x - beamW / 2, top.y, beamW, mid.y - top.y);
      }
    }
    ctx.beginPath();
    pts.forEach((p, i) => (i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
    ctx.closePath();
    ctx.fillStyle = done ? 'rgba(84,220,140,0.08)' : isNext ? 'rgba(255,205,80,0.14)' : 'rgba(92,220,255,0.07)';
    ctx.fill();
    const scale = pts[0].scale;
    ctx.lineJoin = 'round';
    ctx.strokeStyle = color;
    ctx.lineWidth = Math.max(2, scale * (isNext ? 9 : 6));
    ctx.globalAlpha = 0.32;
    ctx.stroke();
    ctx.globalAlpha = 1;
    ctx.lineWidth = Math.max(1.6, scale * (isNext ? 4.6 : 3.2));
    ctx.stroke();
    // Chevron markers so the ring reads as a target, not a bubble.
    for (let i = 0; i < 4; i++) {
      const p = pts[i * 10];
      ctx.fillStyle = done ? '#54dc8c' : isNext ? '#ffd23e' : '#5cdcff';
      ctx.beginPath();
      ctx.arc(p.x, p.y, Math.max(2, scale * 3.4), 0, Math.PI * 2);
      ctx.fill();
    }
    if (isNext) {
      const c = project(ring.x, ring.y + ring.r + 26, ring.z);
      if (c) {
        ctx.fillStyle = '#ffe9a8';
        ctx.font = `800 ${Math.max(13, c.scale * 21)}px system-ui, sans-serif`;
        ctx.textAlign = 'center';
        ctx.fillText(`FIRE ${index + 1}`, c.x, c.y);
      }
    }
  });
}

function drawClouds(ctx, project, pal, time) {
  for (const cloud of CLOUDS) {
    const drift = Math.sin(time * 0.03 + cloud.z * 0.001) * 60;
    const c = project(cloud.x + drift, cloud.y, cloud.z);
    if (!c || c.z > 6200 || c.z < 650) continue;
    const s = c.scale * cloud.size;
    ctx.fillStyle = 'rgba(255,255,255,0.62)';
    for (let i = 0; i < cloud.puff; i++) {
      const ox = (i - cloud.puff / 2) * s * 0.34;
      const oy = Math.sin(i * 2.1 + cloud.x) * s * 0.08;
      ctx.beginPath();
      ctx.ellipse(c.x + ox, c.y + oy, s * (0.34 - i * 0.02), s * 0.16, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = 'rgba(190,205,225,0.35)';
    ctx.beginPath();
    ctx.ellipse(c.x, c.y + s * 0.1, s * 0.62, s * 0.13, 0, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawSmoke(ctx, project, time) {
  const volcano = ISLANDS.find((i) => i.kind === 'volcano');
  for (let i = 0; i < 9; i++) {
    const t = (time * 0.06 + i / 9) % 1;
    const c = project(volcano.x + t * 190, 470 + t * 260, volcano.z + t * 60);
    if (!c) continue;
    const r = c.scale * (26 + t * 88);
    ctx.fillStyle = `rgba(240,238,235,${0.34 - t * 0.26})`;
    ctx.beginPath();
    ctx.arc(c.x, c.y, r, 0, Math.PI * 2);
    ctx.fill();
  }
}

export function drawPlane(ctx, w, h, flight, time) {
  const cx = w / 2;
  const cy = h * 0.62 - flight.pitch * h * 0.1;
  const s = h / 720;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(flight.bank * 0.82);
  ctx.scale(s, s);

  // Soft shadow of the wings on the air below, for depth.
  ctx.fillStyle = 'rgba(10,30,50,0.16)';
  ctx.beginPath();
  ctx.ellipse(0, 118, 215, 26, 0, 0, Math.PI * 2);
  ctx.fill();

  // Tailplane and fin.
  ctx.fillStyle = '#e4572e';
  ctx.beginPath();
  ctx.moveTo(-14, 66); ctx.lineTo(-96, 96); ctx.lineTo(-88, 112); ctx.lineTo(-8, 88); ctx.closePath(); ctx.fill();
  ctx.beginPath();
  ctx.moveTo(14, 66); ctx.lineTo(96, 96); ctx.lineTo(88, 112); ctx.lineTo(8, 88); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#f2a03d';
  ctx.beginPath();
  ctx.moveTo(-7, 74); ctx.lineTo(0, 6); ctx.lineTo(16, 30); ctx.lineTo(12, 80); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#fff7e8';
  ctx.font = '900 17px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('K', 4, 58);

  // Main wing, high and broad, with orange tips and lit nav lights.
  const wingGrad = ctx.createLinearGradient(-260, 0, 260, 0);
  wingGrad.addColorStop(0, '#e4572e');
  wingGrad.addColorStop(0.14, '#fdf6e9');
  wingGrad.addColorStop(0.5, '#f7ead2');
  wingGrad.addColorStop(0.86, '#fdf6e9');
  wingGrad.addColorStop(1, '#e4572e');
  ctx.fillStyle = wingGrad;
  ctx.beginPath();
  ctx.moveTo(-262, -6); ctx.lineTo(-58, -34); ctx.lineTo(58, -34); ctx.lineTo(262, -6);
  ctx.lineTo(248, 16); ctx.lineTo(52, -6); ctx.lineTo(-52, -6); ctx.lineTo(-248, 16);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(90,60,30,0.35)';
  ctx.lineWidth = 2;
  ctx.stroke();
  const blink = Math.sin(time * 6) > 0.55;
  ctx.fillStyle = '#ff4040';
  ctx.beginPath(); ctx.arc(-258, 2, 7, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#2ee66b';
  ctx.beginPath(); ctx.arc(258, 2, 7, 0, Math.PI * 2); ctx.fill();
  if (blink) {
    ctx.fillStyle = 'rgba(255,255,255,0.95)';
    ctx.beginPath(); ctx.arc(0, 96, 6, 0, Math.PI * 2); ctx.fill();
  }

  // Wing struts down to the fuselage.
  ctx.strokeStyle = '#8a5a34';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(-150, 4); ctx.lineTo(-34, 62);
  ctx.moveTo(150, 4); ctx.lineTo(34, 62);
  ctx.stroke();

  // Fuselage: cream body, teal cheatline, mail sack behind the cabin.
  const body = ctx.createLinearGradient(-46, 0, 46, 0);
  body.addColorStop(0, '#e8dcc4');
  body.addColorStop(0.5, '#fffaf0');
  body.addColorStop(1, '#e2d2b2');
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.moveTo(0, -96);
  ctx.bezierCurveTo(40, -88, 48, -30, 42, 28);
  ctx.bezierCurveTo(38, 74, 20, 98, 0, 102);
  ctx.bezierCurveTo(-20, 98, -38, 74, -42, 28);
  ctx.bezierCurveTo(-48, -30, -40, -88, 0, -96);
  ctx.fill();
  ctx.fillStyle = '#0e7c86';
  ctx.beginPath();
  ctx.moveTo(-43, 30); ctx.lineTo(43, 30); ctx.lineTo(40, 48); ctx.lineTo(-40, 48); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#173a5e';
  ctx.font = '900 19px system-ui, sans-serif';
  ctx.fillText('KALA', 0, 70);

  // Glass cabin with the pilot's silhouette and lit instruments inside.
  const glass = ctx.createLinearGradient(0, -86, 0, -8);
  glass.addColorStop(0, '#bfe9f7');
  glass.addColorStop(1, '#2c6e9e');
  ctx.fillStyle = glass;
  ctx.beginPath();
  ctx.moveTo(0, -88);
  ctx.bezierCurveTo(30, -82, 36, -44, 33, -12);
  ctx.lineTo(-33, -12);
  ctx.bezierCurveTo(-36, -44, -30, -82, 0, -88);
  ctx.fill();
  ctx.fillStyle = 'rgba(20,36,54,0.88)';
  ctx.beginPath(); ctx.arc(0, -38, 15, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.ellipse(0, -8, 21, 15, 0, Math.PI, 0); ctx.fill();
  ctx.fillStyle = '#ffd23e';
  ctx.beginPath(); ctx.arc(-17, -16, 4.5, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#54dc8c';
  ctx.beginPath(); ctx.arc(17, -16, 4.5, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.55)';
  ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(-24, -76); ctx.lineTo(-8, -30); ctx.stroke();

  // Propeller blur disc and spinner at the nose.
  ctx.fillStyle = `rgba(30,34,44,${0.1 + flight.throttle * 0.16})`;
  ctx.beginPath(); ctx.ellipse(0, -100, 86, 15, 0, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = 'rgba(30,34,44,0.4)';
  ctx.lineWidth = 3;
  ctx.beginPath(); ctx.ellipse(0, -100, 86, 15, 0, 0, Math.PI * 2); ctx.stroke();
  ctx.fillStyle = '#e4572e';
  ctx.beginPath(); ctx.ellipse(0, -98, 15, 11, 0, 0, Math.PI * 2); ctx.fill();

  // Seaplane floats with scoop doors, struts up to the fuselage.
  ctx.strokeStyle = '#5a4632';
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.moveTo(-30, 58); ctx.lineTo(-62, 104);
  ctx.moveTo(30, 58); ctx.lineTo(62, 104);
  ctx.moveTo(-18, 76); ctx.lineTo(-62, 104);
  ctx.moveTo(18, 76); ctx.lineTo(62, 104);
  ctx.stroke();
  for (const side of [-1, 1]) {
    const floatGrad = ctx.createLinearGradient(side * 62 - 18, 0, side * 62 + 18, 0);
    floatGrad.addColorStop(0, '#c94f2a');
    floatGrad.addColorStop(0.5, '#f07a3c');
    floatGrad.addColorStop(1, '#c94f2a');
    ctx.fillStyle = floatGrad;
    ctx.beginPath();
    ctx.moveTo(side * 62 - 17, 96);
    ctx.quadraticCurveTo(side * 62, 84, side * 62 + 17, 96);
    ctx.lineTo(side * 62 + 14, 128);
    ctx.quadraticCurveTo(side * 62, 140, side * 62 - 14, 128);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#0e7c86';
    ctx.fillRect(side * 62 - 15, 112, 30, 7);
  }
  // Water streaming from the scoop doors while the tank fills.
  if (flight.spray > 0.05) {
    ctx.fillStyle = `rgba(235,250,255,${0.8 * flight.spray})`;
    for (const side of [-1, 1]) {
      for (let i = 0; i < 9; i++) {
        ctx.beginPath();
        ctx.arc(side * 62 + Math.sin(i * 8.3) * 22, 132 + i * 9, 4 + i * 0.9, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }
  ctx.restore();
}

function drawCockpitFrame(ctx, w, h, flight, time) {
  ctx.fillStyle = 'rgba(16,22,34,0.92)';
  ctx.beginPath();
  ctx.moveTo(0, h);
  ctx.lineTo(0, h * 0.78);
  ctx.quadraticCurveTo(w * 0.5, h * 0.66, w, h * 0.78);
  ctx.lineTo(w, h);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(16,22,34,0.9)';
  ctx.lineWidth = h * 0.035;
  ctx.beginPath();
  ctx.moveTo(w * 0.06, h);
  ctx.lineTo(w * 0.3, h * 0.52);
  ctx.moveTo(w * 0.94, h);
  ctx.lineTo(w * 0.7, h * 0.52);
  ctx.stroke();
  const blink = Math.sin(time * 6) > 0.55;
  ctx.fillStyle = blink ? '#ffe27a' : '#8a6d2f';
  ctx.beginPath();
  ctx.arc(w / 2, h * 0.8, h * 0.012, 0, Math.PI * 2);
  ctx.fill();
}
