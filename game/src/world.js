// The island chain Kala flies over: a home island with the runway, a smoking
// volcano, green sister islands and pale sand cays, all placed by hand so the
// terrain reads at a glance from the chase camera. Heights are analytic, so
// collision, rendering and the minimap always agree.

export const RUNWAY = {
  x: 0, z: 0, heading: 0, length: 720, width: 46,
  name: 'Kala Field 36',
};

export const ISLANDS = [
  { x: 0, z: 260, r: 980, h: 74, kind: 'home', seed: 11 },
  { x: -1150, z: 2350, r: 760, h: 210, kind: 'green', seed: 23 },
  { x: 950, z: 3300, r: 840, h: 300, kind: 'volcano', seed: 37 },
  { x: -350, z: 4050, r: 640, h: 150, kind: 'green', seed: 41 },
  { x: 1550, z: 1500, r: 560, h: 120, kind: 'green', seed: 53 },
  { x: -1750, z: 900, r: 520, h: 96, kind: 'cay', seed: 67 },
  { x: 1750, z: 4200, r: 700, h: 170, kind: 'green', seed: 71 },
  { x: -1900, z: 3800, r: 620, h: 140, kind: 'green', seed: 83 },
  { x: 420, z: -1250, r: 580, h: 88, kind: 'cay', seed: 97 },
  { x: -900, z: -900, r: 460, h: 70, kind: 'cay', seed: 103 },
];

export const TOWNS = [
  { x: 210, z: 520, name: 'Kala Town' },
  { x: -1080, z: 2280, name: 'Rimba' },
  { x: 1480, z: 1420, name: 'Pantai' },
  { x: -320, z: 3980, name: 'Sawah' },
];

function smoothstep(a, b, v) {
  const t = Math.max(0, Math.min(1, (v - a) / (b - a)));
  return t * t * (3 - 2 * t);
}

export function terrainHeight(x, z) {
  let h = 0;
  for (const isle of ISLANDS) {
    const dx = x - isle.x;
    const dz = z - isle.z;
    const d = Math.sqrt(dx * dx + dz * dz);
    if (d >= isle.r) continue;
    const t = 1 - d / isle.r;
    const ridge = 0.82 + 0.18 * Math.sin(Math.atan2(dz, dx) * 3 + isle.seed);
    let lift = Math.pow(t, 1.55) * isle.h * ridge;
    if (isle.kind === 'volcano') lift += Math.pow(t, 4) * 190 - smoothstep(0.86, 1, t) * 70;
    if (isle.kind === 'home') lift = Math.min(lift, 46 + t * 30);
    h = Math.max(h, lift);
  }
  // Flatten the airfield plateau so the runway sits on honest ground.
  const rx = Math.abs(x - RUNWAY.x);
  const rz = Math.abs(z - RUNWAY.z);
  const flat = smoothstep(620, 260, Math.max(rx * 1.7, rz));
  return h * (1 - flat) + 14 * flat;
}

export function isOverRunway(x, z, margin = 0) {
  return Math.abs(x - RUNWAY.x) <= RUNWAY.width / 2 + margin
    && Math.abs(z - RUNWAY.z) <= RUNWAY.length / 2 + margin;
}

export function seededRandom(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

export function palmSpots() {
  const spots = [];
  for (const isle of ISLANDS) {
    const rand = seededRandom(isle.seed * 7919);
    const count = isle.kind === 'cay' ? 26 : 44;
    for (let i = 0; i < count; i++) {
      const a = rand() * Math.PI * 2;
      const d = isle.r * (0.42 + rand() * 0.5);
      const x = isle.x + Math.cos(a) * d;
      const z = isle.z + Math.sin(a) * d;
      const y = terrainHeight(x, z);
      if (y > 6 && y < 120 && !isOverRunway(x, z, 90)) {
        spots.push({ x, y, z, lean: (rand() - 0.5) * 0.5, size: 13 + rand() * 9 });
      }
    }
  }
  return spots;
}

export function cloudSpots() {
  const rand = seededRandom(424243);
  const clouds = [];
  for (let i = 0; i < 46; i++) {
    clouds.push({
      x: (rand() - 0.5) * 6200,
      y: 680 + rand() * 460,
      z: -1400 + rand() * 6800,
      size: 130 + rand() * 240,
      puff: 3 + Math.floor(rand() * 4),
    });
  }
  return clouds;
}
