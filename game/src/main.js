// Kala Skies — Scoop & Douse. Game loop and state: title, flying, paused,
// fires out or down. One clear job per sortie — skim the bay to fill the
// tank, drop water on every fire in order, then land on runway 36 — with
// fuel, damage and the clock making
// each flight a set of decisions. Deterministic ?shot= scenes render the
// same game code for the entry screenshots.

import { createAudio } from './audio.js';
import { dropWater, newFlight, stepFlight } from './flight.js';
import { drawHud, drawPaused, drawResult, drawTitle } from './hud.js';
import { createInput } from './input.js';
import { MISSIONS, missionByIndex, scoreSortie } from './missions.js';
import { drawScene } from './render.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const status = document.getElementById('status');
const audio = createAudio();
const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');

const state = {
  mode: 'title',
  missionIndex: 0,
  mission: MISSIONS[0],
  flight: null,
  time: 0,
  cameraMode: 'chase',
  resultText: '',
  dropAnim: null,
  resultLines: [],
  campaignScore: 0,
  best: Number(window.localStorage.getItem('kala-skies-best') || 0),
};
state.flight = newFlight(state.mission);
poseForTitle();

function poseForTitle() {
  // The title screen is the game itself, already airborne over home island.
  Object.assign(state.flight, {
    x: -260, y: 235, z: -620, heading: 0.34, pitch: 0.03, bank: -0.18,
    speed: 112, throttle: 0.78, fuel: 92, ringIndex: 0,
  });
}

function startSortie(index) {
  state.missionIndex = Math.max(0, Math.min(MISSIONS.length - 1, index));
  state.mission = missionByIndex(state.missionIndex);
  state.flight = newFlight(state.mission);
  state.mode = 'flying';
  state.flight.message = state.mission.brief;
  state.flight.messageTime = 3.2;
  audio.unlock();
  status.textContent = `${state.mission.name}. ${state.mission.brief}`;
}

function finishSortie(outcome) {
  const flight = state.flight;
  const mission = state.mission;
  if (outcome.kind === 'landed' && flight.ringIndex >= mission.rings.length) {
    const score = scoreSortie(mission, flight.seconds, flight.fuel, flight.damage, outcome.grade, flight.accuracy);
    state.campaignScore += score;
    state.mode = 'won';
    state.resultText = `${mission.name} complete — every fire out, ${outcome.grade} landing.`;
    state.resultLines = [
      `Fires ${mission.rings.length}/${mission.rings.length} out · drops ${flight.drops} · time ${formatTime(flight.seconds)} (par ${formatTime(mission.parSeconds)})`,
      `Fuel left ${Math.round(flight.fuel)} · airframe ${Math.round(100 - flight.damage)}%`,
      `Sortie score ${score} · campaign ${state.campaignScore}`,
    ];
    if (state.campaignScore > state.best) {
      state.best = state.campaignScore;
      window.localStorage.setItem('kala-skies-best', String(state.best));
    }
    audio.thump();
    audio.fanfare();
  } else if (outcome.kind === 'landed') {
    state.mode = 'down';
    state.resultText = 'Safe landing, but hillsides are still burning.';
    state.resultLines = [
      `Fires ${flight.ringIndex}/${mission.rings.length} out — every fire must be doused first.`,
      `Time ${formatTime(flight.seconds)} · fuel left ${Math.round(flight.fuel)}`,
      'The islanders are still watching the smoke.',
    ];
    audio.thump();
  } else {
    state.mode = 'down';
    state.resultText = outcome.reason;
    state.resultLines = [
      `Fires ${flight.ringIndex}/${mission.rings.length} out · time ${formatTime(flight.seconds)}`,
      `Fuel left ${Math.round(flight.fuel)} · airframe ${Math.round(100 - flight.damage)}%`,
      'Kala will be patched up by morning. Fly her again.',
    ];
    audio.crash();
  }
  status.textContent = state.resultText;
}

function formatTime(seconds) {
  const mins = Math.floor(seconds / 60);
  const secs = String(Math.floor(seconds % 60)).padStart(2, '0');
  return `${mins}:${secs}`;
}

function onAction(action) {
  audio.unlock();
  if (action === 'mute') {
    const muted = audio.toggleMute();
    state.flight.message = muted ? 'Sound off' : 'Sound on';
    state.flight.messageTime = 1.4;
    return;
  }
  if (action === 'camera') {
    state.cameraMode = state.cameraMode === 'chase' ? 'cockpit' : 'chase';
    return;
  }
  if (action.startsWith('mission-')) {
    startSortie(Number(action.slice(-1)) - 1);
    return;
  }
  if (action === 'pause') {
    if (state.mode === 'flying') state.mode = 'paused';
    else if (state.mode === 'paused') state.mode = 'flying';
    return;
  }
  if (action === 'restart') {
    if (state.mode !== 'title') startSortie(state.missionIndex);
    return;
  }
  if (action === 'flare' && state.mode === 'flying') {
    const flight = state.flight;
    const result = dropWater(flight, state.mission);
    if (result.kind === 'empty') {
      flight.message = 'Tank too low — skim the bay to scoop first!';
      flight.messageTime = 2.2;
      return;
    }
    if (result.kind === 'none') return;
    state.dropAnim = {
      x: flight.x, y: flight.y - 8, z: flight.z, t: 0,
      vx: Math.sin(flight.heading) * flight.speed * 1.2,
      vz: Math.cos(flight.heading) * flight.speed * 1.2,
    };
    flight.flare = 0.5;
    if (result.kind === 'doused') {
      flight.message = flight.ringIndex >= state.mission.rings.length
        ? 'Last fire out! Bring her home to runway 36.'
        : `${result.fire.label} doused! Scoop again for fire ${flight.ringIndex + 1}.`;
      audio.ring();
    } else {
      flight.message = `Drop missed by ${result.dist} m — line up the ring.`;
      audio.flare();
    }
    flight.messageTime = 2.8;
    status.textContent = flight.message;
    return;
  }
  if (action === 'confirm' || action === 'pointer') {
    if (state.mode === 'title') startSortie(state.missionIndex);
    else if (state.mode === 'won') {
      startSortie(state.missionIndex < MISSIONS.length - 1 ? state.missionIndex + 1 : 0);
    } else if (state.mode === 'down') startSortie(state.missionIndex);
  }
}

const input = createInput(canvas, onAction);

function resize() {
  const ratio = Math.min(2, window.devicePixelRatio || 1);
  canvas.width = Math.round(window.innerWidth * ratio);
  canvas.height = Math.round(window.innerHeight * ratio);
}
window.addEventListener('resize', resize);
resize();

function update(dt) {
  state.time += dt;
  if (state.mode === 'title') {
    // A slow scenic circuit behind the title, flown by the same model.
    const f = state.flight;
    f.heading += dt * 0.055;
    f.bank = -0.22;
    f.x += Math.sin(f.heading) * 88 * dt;
    f.z += Math.cos(f.heading) * 88 * dt;
    f.y = 235 + Math.sin(state.time * 0.4) * 16;
    return;
  }
  if (state.mode !== 'flying') return;
  const flight = state.flight;
  const outcome = stepFlight(flight, input.poll(), state.mission, dt);
  if (state.dropAnim) {
    state.dropAnim.t += dt * 1.15;
    if (state.dropAnim.t >= 1.05) state.dropAnim = null;
  }
  audio.update(flight, true);
  if (outcome) finishSortie(outcome);
}

function draw() {
  const w = canvas.width;
  const h = canvas.height;
  drawScene(ctx, w, h, state);
  if (state.mode === 'title') drawTitle(ctx, w, h, state);
  else {
    drawHud(ctx, w, h, state);
    if (state.mode === 'paused') drawPaused(ctx, w, h);
    if (state.mode === 'won' || state.mode === 'down') drawResult(ctx, w, h, state);
  }
}

function applyShot(name) {
  // Fixed poses of the real game for the entry screenshots: same renderer,
  // same HUD, no compositing. Each shot shows a different promise.
  state.time = 12.5;
  if (name === 'cover') {
    state.missionIndex = 0;
    state.mission = MISSIONS[0];
    state.flight = newFlight(state.mission);
    Object.assign(state.flight, {
      x: -540, y: 50, z: 1600, heading: -0.64, pitch: 0.03, bank: -0.16,
      speed: 122, throttle: 0.86, fuel: 88, ringIndex: 0, seconds: 42,
      tank: 38, spray: 1, scooping: true,
    });
    state.mode = 'flying';
  } else if (name === 'storm') {
    state.missionIndex = 1;
    state.mission = MISSIONS[1];
    state.flight = newFlight(state.mission);
    Object.assign(state.flight, {
      x: 470, y: 356, z: 2480, heading: 0.46, pitch: 0.02, bank: 0.3,
      speed: 128, throttle: 0.82, fuel: 61, ringIndex: 0, seconds: 96,
      tank: 34,
    });
    state.dropAnim = { x: 620, y: 350, z: 2780, t: 0.55, vx: 62, vz: 128 };
    state.mode = 'flying';
  } else if (name === 'landing') {
    state.missionIndex = 2;
    state.mission = MISSIONS[2];
    state.flight = newFlight(state.mission);
    Object.assign(state.flight, {
      x: 120, y: 96, z: -860, heading: -0.05, pitch: -0.05, bank: 0.06,
      speed: 84, throttle: 0.34, fuel: 31, ringIndex: 5, seconds: 228, tank: 12,
    });
    state.mode = 'flying';
  } else if (name === 'title') {
    state.missionIndex = 0;
    state.mission = MISSIONS[0];
    state.flight = newFlight(state.mission);
    poseForTitle();
    state.mode = 'title';
  }
}

if (shot) {
  applyShot(shot);
  canvas.width = 1280;
  canvas.height = 720;
  draw();
  document.title = `shot-${shot}-ready`;
} else {
  let last = performance.now();
  const frame = (now) => {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    update(dt);
    draw();
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
}
