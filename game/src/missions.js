// Mission logic for Skyhaul: the ring sequence, the landing check and scoring.
// The course loops out over the river, the coast and the town, then bends back
// so the final approach lines up with the home runway from the north.

export const RUNWAY = { x: 0, zMin: 0, zMax: 700, halfWidth: 26 };

export const RINGS = [
  { x: 0,    y: 55,  z: 1500, r: 34 },
  { x: 260,  y: 70,  z: 2600, r: 34 },
  { x: 620,  y: 85,  z: 3700, r: 36 },
  { x: 880,  y: 95,  z: 4900, r: 36 },
  { x: 760,  y: 110, z: 6200, r: 38 },
  { x: 260,  y: 100, z: 7200, r: 36 },
  { x: -420, y: 90,  z: 7400, r: 36 },
  { x: -820, y: 80,  z: 6400, r: 36 },
  { x: -760, y: 70,  z: 5100, r: 34 },
  { x: -380, y: 60,  z: 3900, r: 34 },
  { x: -120, y: 48,  z: 2600, r: 32 },
  { x: 0,    y: 36,  z: 1500, r: 32 },
];

export function createMission() {
  return {
    ringIndex: 0,
    ringsDone: 0,
    score: 0,
    fuel: 100,          // percent
    startedAt: null,
    phase: 'brief',     // brief | fly | approach | complete | crashed
    message: 'Throttle up with W. Rotate with the up arrow past 60 knots.',
    messageUntil: 0,
    flash: 0,
  };
}

export function stepMission(m, p, now) {
  if (m.phase === 'complete' || m.phase === 'crashed') return m;
  if (m.startedAt === null && p.speed > 2) { m.startedAt = now; m.phase = 'fly'; }

  // Fuel burns with throttle; gliding is nearly free.
  if (!p.onGround || p.speed > 1) m.fuel = Math.max(0, m.fuel - now.dt * (0.10 + p.throttle * 0.30));
  if (m.fuel <= 0 && !p.onGround && p.speed < 8) return crash(m, 'Out of fuel. The Skyhaul glides no further.');
  if (m.fuel <= 0) p.throttle = 0;

  // Ring passing: close to the ring centre in 3D while crossing its plane.
  if (m.ringIndex < RINGS.length) {
    const ring = RINGS[m.ringIndex];
    const dx = p.x - ring.x, dy = p.y - ring.y, dz = p.z - ring.z;
    const dist = Math.hypot(dx, dy, dz);
    if (dist < ring.r + 6) {
      const centreBonus = Math.max(0, Math.round((1 - dist / (ring.r + 6)) * 400));
      m.score += 600 + centreBonus;
      m.ringsDone += 1;
      m.ringIndex += 1;
      m.flash = 1;
      if (m.ringIndex >= RINGS.length) {
        m.phase = 'approach';
        say(m, now, 'All rings clear. Turn for home and land on the runway.', 6);
      } else {
        say(m, now, `Ring ${m.ringsDone} of ${RINGS.length}. Next ring marked gold.`, 3);
      }
    }
  }

  // Ground contact away from the strip, too fast or too steep, is a crash.
  if (p.touchdown) {
    const onStrip = Math.abs(p.x - RUNWAY.x) <= RUNWAY.halfWidth && p.z >= RUNWAY.zMin && p.z <= RUNWAY.zMax;
    if (!onStrip) return crash(m, 'Touched down off the runway.');
    if (p.touchdownVy < -7.5) return crash(m, 'Too hard. The gear folded on touchdown.');
    if (p.touchdownSpeed > 52) return crash(m, 'Too fast. The Skyhaul ran out of strip.');
    if (m.phase === 'approach') {
      const timeBonus = m.startedAt ? Math.max(0, 3000 - Math.round((now.t - m.startedAt) * 10)) : 0;
      const fuelBonus = Math.round(m.fuel * 25);
      m.score += 1500 + timeBonus + fuelBonus;
      m.phase = 'complete';
      say(m, now, 'Down and safe. Mission complete.', 999);
    } else {
      say(m, now, 'Back on the ground. Throttle up and finish the course.', 4);
    }
  }
  return m;
}

export function crash(m, why) {
  m.phase = 'crashed';
  m.message = why;
  m.messageUntil = Infinity;
  return m;
}

export function say(m, now, text, seconds) {
  m.message = text;
  m.messageUntil = now.t + seconds;
}

export function nextTarget(m) {
  if (m.ringIndex < RINGS.length) return { ...RINGS[m.ringIndex], kind: 'ring' };
  return { x: RUNWAY.x, y: 4, z: 620, r: RUNWAY.halfWidth, kind: 'runway' };
}
