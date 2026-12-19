// Kala's flight model: throttle, bank and pitch with stall, fuel burn,
// crosswind gusts and airframe damage. Forgiving at cruise, honest at the
// edges, so throttle and turn discipline are what win a sortie.

import { RUNWAY, isOverRunway, terrainHeight } from './world.js';

export const STALL_SPEED = 52;
export const MAX_SPEED = 168;

export function newFlight(mission) {
  return {
    x: RUNWAY.x, y: 150, z: -980,
    heading: 0, pitch: 0.02, bank: 0,
    speed: 104, throttle: 0.72,
    fuel: mission.fuel, damage: 0,
    ringIndex: 0, seconds: 0,
    tank: 0, spray: 0, scooping: false, accuracy: 0, drops: 0,
    stalled: false, onGround: false,
    message: '', messageTime: 0,
    flare: 0, shake: 0,
  };
}

export function headingDegrees(flight) {
  const deg = Math.round((flight.heading * 180) / Math.PI) % 360;
  return (deg + 360) % 360;
}

export function altitudeFeet(flight) {
  return Math.max(0, Math.round(flight.y * 3.1));
}

export function stepFlight(flight, input, mission, dt) {
  flight.seconds += dt;
  flight.messageTime = Math.max(0, flight.messageTime - dt);
  flight.flare = Math.max(0, flight.flare - dt * 1.4);
  flight.shake = Math.max(0, flight.shake - dt * 2.2);

  // Throttle answers at every speed; an empty tank answers not at all.
  flight.throttle = clamp(flight.throttle + input.throttle * dt * 0.55, 0, 1);
  const power = flight.fuel > 0 ? flight.throttle : 0;
  flight.fuel = Math.max(0, flight.fuel - dt * (0.22 + power * 0.85));

  if (flight.touchedDown) {
    // Rolling out: brakes and grass drag win over the idling engine.
    flight.speed = Math.max(0, flight.speed - dt * 52);
    flight.x += Math.sin(flight.heading) * flight.speed * 1.55 * dt;
    flight.z += Math.cos(flight.heading) * flight.speed * 1.55 * dt;
    flight.verticalSpeed = 0;
    return checkGround(flight, dt);
  }

  const bankTarget = input.bank * 0.92;
  flight.bank += (bankTarget - flight.bank) * Math.min(1, dt * 3.4);
  const pitchTarget = input.pitch * 0.42;
  flight.pitch += (pitchTarget - flight.pitch) * Math.min(1, dt * 2.6);

  const thrustSpeed = 34 + power * 150;
  const drag = Math.sin(flight.pitch) * 58 + Math.abs(flight.bank) * 13;
  flight.speed += ((thrustSpeed - drag) - flight.speed) * Math.min(1, dt * 0.55);
  flight.speed = clamp(flight.speed, 24, MAX_SPEED + 26);
  flight.stalled = flight.speed < STALL_SPEED;

  const turnRate = Math.tan(flight.bank) * 0.52 * (96 / Math.max(56, flight.speed));
  flight.heading += turnRate * dt;

  // Gusts push the little plane sideways; the pilot feels them in the bank.
  const gust = Math.sin(flight.seconds * 0.9 + flight.z * 0.0016) * mission.gust;
  const windX = mission.wind * 16 + gust * 13;

  const climb = Math.sin(flight.pitch) * flight.speed * 0.62
    - (flight.stalled ? 34 : 0)
    - Math.abs(flight.bank) * 4.5;
  const forward = Math.cos(flight.pitch) * flight.speed * 1.55;
  flight.x += (Math.sin(flight.heading) * forward + windX) * dt;
  flight.z += Math.cos(flight.heading) * forward * dt;
  flight.y += climb * dt;
  flight.y = Math.min(flight.y, 1250);
  flight.verticalSpeed = climb;

  // Scooping: skim low and fast over open water and the tank fills,
  // spray flying. Too slow or over land and nothing happens.
  const overWater = terrainHeight(flight.x, flight.z) < 2;
  flight.scooping = overWater && flight.y < 34 && flight.y > 9 && flight.speed > 66;
  if (flight.scooping && flight.tank < 100) {
    flight.tank = Math.min(100, flight.tank + dt * 42);
    flight.spray = 1;
    if (flight.tank >= 100 && flight.messageTime <= 0) {
      flight.message = 'Tank full — climb to the fire!';
      flight.messageTime = 2.2;
    }
  } else {
    flight.spray = Math.max(0, flight.spray - dt * 1.8);
  }

  return checkGround(flight, dt);
}

function checkGround(flight, dt) {
  const ground = Math.max(terrainHeight(flight.x, flight.z), 0);
  const clearance = flight.y - ground;
  flight.onGround = false;
  if (clearance > 9 && !flight.touchedDown) return null;
  if (flight.touchedDown && flight.speed < 9) {
    return { kind: 'landed', grade: landingGrade(flight) };
  }

  const overStrip = isOverRunway(flight.x, flight.z, 6);
  const aligned = Math.abs(angleGap(flight.heading, RUNWAY.heading)) < 0.34
    || Math.abs(angleGap(flight.heading, RUNWAY.heading + Math.PI)) < 0.34;

  if (overStrip && aligned && clearance <= 9 && flight.speed < 128) {
    if (!flight.touchedDown) {
      flight.touchedDown = true;
      const sink = flight.verticalSpeed || 0;
      if (sink < -30) flight.damage = Math.min(100, flight.damage + 30);
      else if (sink < -20) flight.damage = Math.min(100, flight.damage + 12);
      flight.message = sink < -30 ? 'Hard arrival!' : 'Touchdown — roll her out.';
      flight.messageTime = 2.2;
      flight.shake = sink < -30 ? 0.9 : 0.35;
    }
    flight.y = ground + 7;
    flight.onGround = true;
    flight.verticalSpeed = 0;
    flight.speed = Math.max(0, flight.speed - dt * 46);
    flight.bank *= 0.82;
    flight.pitch *= 0.82;
    if (flight.speed < 9) return { kind: 'landed', grade: landingGrade(flight) };
    return null;
  }
  if (ground <= 1 && clearance <= 9 && flight.speed > 58 && !flight.touchedDown) {
    // Kala is a seaplane: her floats kiss the bay and she skims on.
    flight.y = 10;
    flight.spray = 1;
    flight.damage = Math.min(100, flight.damage + dt * 2.2);
    return null;
  }
  if (clearance <= 2) {
    if (overStrip && !aligned) return { kind: 'crashed', reason: 'You touched down across the strip.' };
    if (ground <= 1) return { kind: 'crashed', reason: 'Kala stalled onto the lagoon.' };
    return { kind: 'crashed', reason: 'Kala met the hillside.' };
  }
  if (clearance <= 7 && (flight.verticalSpeed || 0) < -30
    && flight.seconds - (flight.lastScrape || -9) > 1.2) {
    flight.lastScrape = flight.seconds;
    flight.damage = Math.min(100, flight.damage + 26);
    flight.shake = 1;
    flight.y = ground + 9;
    flight.message = 'Hard scrape — airframe damaged!';
    flight.messageTime = 2.4;
    if (flight.damage >= 100) return { kind: 'crashed', reason: 'The airframe gave up.' };
  }
  return null;
}

export function landingGrade(flight) {
  if (flight.damage > 45) return 'hard';
  if (flight.damage > 12) return 'firm';
  return 'greased';
}

export function ringPassed(flight, ring, previous) {
  // A ring counts when the flight path crosses its disc, not on a near miss.
  const dx = flight.x - ring.x;
  const dy = flight.y - ring.y;
  const dz = flight.z - ring.z;
  const dist = Math.sqrt(dx * dx + dy * dy + dz * dz);
  if (dist > ring.r * 1.9) return false;
  const px = previous.x - ring.x;
  const py = previous.y - ring.y;
  const pz = previous.z - ring.z;
  const before = Math.sqrt(px * px + py * py + pz * pz);
  return dist < ring.r * 0.96 && before >= dist - 1;
}

export function dropWater(flight, mission) {
  // One press, one bellyful. The drop only counts inside the target ring
  // over the current fire; accuracy pays for a centred drop.
  const fire = mission.rings[flight.ringIndex];
  if (!fire) return { kind: 'none' };
  if (flight.tank < 25) return { kind: 'empty' };
  flight.tank = Math.max(0, flight.tank - 48);
  flight.drops += 1;
  const dx = flight.x - fire.x;
  const dz = flight.z - fire.z;
  const dist = Math.hypot(dx, dz);
  const heightOk = flight.y < fire.y + 190 && flight.y > fire.y - 130;
  if (dist < fire.r * 2.3 && heightOk) {
    const centred = Math.max(0, 1 - dist / (fire.r * 2.3));
    flight.accuracy += 60 + centred * 190;
    flight.ringIndex += 1;
    return { kind: 'doused', centred, fire };
  }
  return { kind: 'missed', dist: Math.round(dist), fire };
}

export function angleGap(a, b) {
  let d = (a - b) % (Math.PI * 2);
  if (d > Math.PI) d -= Math.PI * 2;
  if (d < -Math.PI) d += Math.PI * 2;
  return d;
}

export function clamp(v, lo, hi) {
  return Math.max(lo, Math.min(hi, v));
}
