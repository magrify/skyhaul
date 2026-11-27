// Aircraft physics for Skyhaul: throttle, pitch, roll, lift, stall, ground roll.
// Units are loose arcade units: metres, metres per second, radians.

export const GROUND_Y = 0;

export function createPlane() {
  return {
    x: 0, y: GROUND_Y, z: 120,          // position; runway strip runs z 0..700 at x 0
    heading: 0,                          // 0 = north (+z), positive turns east
    pitch: 0, roll: 0,                   // radians
    speed: 0,                            // forward speed m/s
    vy: 0,                               // vertical speed m/s
    throttle: 0,                         // 0..1
    brake: false,
    onGround: true,
    stalled: false,
    crashed: false,
    gearDown: true,
  };
}

const STALL_SPEED = 26;
const ROTATE_SPEED = 30;
const MAX_SPEED = 95;

export function stepPlane(p, input, dt) {
  if (p.crashed) return p;

  // Throttle: keys nudge it, it stays where the pilot leaves it.
  if (input.throttleUp) p.throttle = Math.min(1, p.throttle + dt * 0.55);
  if (input.throttleDown) p.throttle = Math.max(0, p.throttle - dt * 0.7);
  p.brake = !!input.brake;

  // Control surfaces answer at every speed, a little softer when slow.
  const authority = p.onGround ? 0.55 : 0.75 + Math.min(0.45, p.speed / 160);
  const pitchRate = 0.9 * authority;
  const rollRate = 1.5 * authority;
  const targetPitch = input.pitch * 0.42;
  const targetRoll = input.roll * 0.95;
  p.pitch += clamp(targetPitch - p.pitch, -pitchRate * dt, pitchRate * dt);
  p.roll += clamp(targetRoll - p.roll, -rollRate * dt, rollRate * dt);

  // Engine, drag, brakes.
  const thrust = p.throttle * 16;
  let drag = 0.012 * p.speed * p.speed * 0.06 + p.speed * 0.055;
  if (p.brake && p.onGround) drag += p.speed * 0.9 + 4;
  if (p.brake && !p.onGround) drag += p.speed * 0.25;
  p.speed = clamp(p.speed + (thrust - drag) * dt, 0, MAX_SPEED);

  // Turning: banked flight yaws the nose, on the ground the nosewheel steers gently.
  if (p.onGround) {
    p.heading += input.roll * dt * 0.25 * Math.min(1, p.speed / 18);
  } else {
    p.heading += Math.sin(p.roll) * dt * (0.55 + p.speed / 220);
  }

  // Lift and stall.
  const liftFactor = clamp((p.speed - 12) / (STALL_SPEED - 12), 0, 1.4);
  p.stalled = !p.onGround && p.speed < STALL_SPEED;
  if (p.onGround) {
    p.vy = 0;
    if (p.speed > ROTATE_SPEED && p.pitch > 0.10) {
      p.onGround = false;
      p.vy = 2.2;
    }
  } else {
    const climb = Math.sin(p.pitch) * p.speed * 0.82 * Math.min(1, liftFactor);
    let sink = 2.6;
    if (p.stalled) sink = 11 + (STALL_SPEED - p.speed) * 0.35;
    p.vy = climb - sink * (1 - p.throttle * 0.35);
    if (p.stalled) p.pitch += (-0.22 - p.pitch) * dt * 1.6; // nose drops on its own
  }

  // Integrate.
  const fx = Math.sin(p.heading), fz = Math.cos(p.heading);
  p.x += fx * p.speed * dt;
  p.z += fz * p.speed * dt;
  p.y += p.vy * dt;

  // Terrain is flat at the field elevation away from the hills' visual slopes,
  // so the ground is y = 0 everywhere for collision purposes.
  p.touchdown = false;
  if (p.y <= GROUND_Y) {
    if (!p.onGround) {
      p.touchdown = true;
      p.touchdownVy = p.vy;
      p.touchdownSpeed = p.speed;
    }
    p.y = GROUND_Y;
    p.onGround = true;
    p.vy = 0;
  }
  p.wasAirborne = !p.onGround;
  return p;
}

export function clamp(v, lo, hi) { return v < lo ? lo : v > hi ? hi : v; }
