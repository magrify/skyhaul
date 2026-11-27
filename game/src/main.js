// Skyhaul boot and main loop: wires input, physics, mission, world and HUD
// together, owns pause and restart, and sets up the deterministic screenshot
// scenes (?shot=1..4) so the cover and gallery shots are real renders.

import { createPlane, stepPlane } from './flight.js';
import { createInput } from './input.js';
import { createMission, stepMission, RINGS } from './missions.js';
import { createCamera, updateCamera, drawWorld, drawPlane } from './world.js';
import { drawHud } from './hud.js';
import { createAudio } from './audio.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const status = document.getElementById('status');
const input = createInput(canvas);
const audio = createAudio();

let plane, mission, cam, paused = false, simTime = 0, lastRings = 0;

function reset() {
  plane = createPlane();
  mission = createMission();
  cam = createCamera();
  updateCamera(cam, plane, 1);
  paused = false;
  simTime = 0;
  lastRings = 0;
}
reset();

const shotParam = new URLSearchParams(location.search).get('shot');
const shotMode = ['1', '2', '3', '4'].includes(shotParam);
if (shotMode) setupShot(Number(shotParam));

function setupShot(n) {
  if (n === 1) {
    plane.z = 620; plane.throttle = 0.5; plane.speed = 12;
    mission.phase = 'fly'; mission.startedAt = 0;
    mission.message = 'Throttle up. Rotate past 60 knots.';
    mission.messageUntil = Infinity;
  } else if (n === 2) {
    plane.x = 545; plane.y = 76; plane.z = 3120; plane.speed = 56;
    plane.throttle = 0.72; plane.onGround = false; plane.heading = 0.13;
    mission.phase = 'fly'; mission.startedAt = 0; mission.ringIndex = 2;
    mission.ringsDone = 2; mission.score = 2050; mission.fuel = 78;
    mission.message = 'Ring 2 of 12. Next ring marked gold.';
    mission.messageUntil = Infinity;
  } else if (n === 3) {
    plane.x = 30; plane.y = 22; plane.z = 1000; plane.speed = 41;
    plane.throttle = 0.3; plane.onGround = false; plane.heading = Math.PI;
    plane.pitch = -0.07; plane.vy = -3.2;
    mission.phase = 'approach'; mission.startedAt = 0;
    mission.ringIndex = RINGS.length; mission.ringsDone = RINGS.length;
    mission.score = 8150; mission.fuel = 34;
    mission.message = 'All rings clear. Final approach, home strip ahead.';
    mission.messageUntil = Infinity;
  } else if (n === 4) {
    plane.z = 430; plane.speed = 0; plane.throttle = 0;
    mission.phase = 'complete'; mission.startedAt = 0;
    mission.ringIndex = RINGS.length; mission.ringsDone = RINGS.length;
    mission.score = 10625; mission.fuel = 31;
    mission.message = '';
    mission.messageUntil = 0;
  }
  updateCamera(cam, plane, 1);
}

function resize() {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  canvas.width = Math.round(innerWidth * dpr);
  canvas.height = Math.round(innerHeight * dpr);
}
addEventListener('resize', resize);
resize();

let last = performance.now();
function frame(nowMs) {
  requestAnimationFrame(frame);
  let dt = Math.min(0.033, (nowMs - last) / 1000);
  last = nowMs;
  const w = canvas.width, h = canvas.height;

  if (!shotMode) {
    if (input.consumeRestart()) reset();
    if (input.consumePause() && mission.phase !== 'complete' && mission.phase !== 'crashed') paused = !paused;
    const inp = input.poll();
    if (inp.anyPressed) audio.start();
    if (!paused && mission.phase !== 'crashed') {
      simTime += dt;
      const wasFlying = !plane.onGround;
      stepPlane(plane, inp, dt);
      if (mission.phase === 'complete') plane.throttle = 0;
      stepMission(mission, plane, { t: simTime, dt });
      if (mission.phase === 'crashed') plane.crashed = true;
      if (mission.ringsDone > lastRings) { audio.chime(); lastRings = mission.ringsDone; }
      if (wasFlying || true) audio.update(plane);
    }
    mission.flash = Math.max(0, mission.flash - dt * 1.4);
    updateCamera(cam, plane, dt);
  }

  drawWorld(ctx, w, h, cam, plane, mission, shotMode ? 1.2 : simTime);
  drawPlane(ctx, w, h, plane, shotMode ? 1.2 : simTime);
  drawHud(ctx, w, h, plane, mission, shotMode ? 1.2 : simTime, paused);
  status.textContent = `Altitude ${Math.round(plane.y * 3.281)} feet, speed ${Math.round(plane.speed * 1.944)} knots, ring ${mission.ringsDone} of ${RINGS.length}, score ${mission.score}.`;
}
requestAnimationFrame(frame);

// Read-only handle for automated checks and debugging.
window.Skyhaul = {
  snapshot() {
    return {
      x: plane.x, y: plane.y, z: plane.z, speed: plane.speed,
      heading: plane.heading, throttle: plane.throttle,
      phase: mission.phase, score: mission.score,
      ringsDone: mission.ringsDone, fuel: mission.fuel, paused,
    };
  },
};
