// World rendering for Skyhaul: sky, terrain, river, coast, town, hills,
// runway and rings, drawn with a simple perspective projection on a 2D canvas.
// The chase camera sits behind and above the plane and looks along its heading,
// with a gentle lag on roll so the view never fights the pilot.

import { RINGS, RUNWAY } from './missions.js';

export function createCamera() {
  return { x: 0, y: 14, z: 60, heading: 0, smoothRoll: 0 };
}

export function updateCamera(cam, p, dt) {
  const back = 40, up = 14;
  const fx = Math.sin(p.heading), fz = Math.cos(p.heading);
  cam.x = p.x - fx * back;
  cam.z = p.z - fz * back;
  cam.y = Math.max(5, p.y + up);
  cam.heading = p.heading;
  cam.smoothRoll += (p.roll - cam.smoothRoll) * Math.min(1, dt * 3.5);
  return cam;
}

// Deterministic hash noise so the terrain looks the same on every load.
function hash(a, b) {
  let h = Math.sin(a * 127.1 + b * 311.7) * 43758.5453;
  return h - Math.floor(h);
}

export function terrainType(x, z) {
  const riverX = 520 + Math.sin(z * 0.00055) * 320;
  if (z > 1900 && z < 8600 && Math.abs(x - riverX) < 78) return 'river';
  if (x > 1780) return 'sea';
  if (x > 1560) return 'sand';
  if (x > -1180 && x < -480 && z > 4700 && z < 5900) return 'town';
  if (z > -300 && z < 1000 && Math.abs(x) < 46) return 'field';
  return 'grass';
}

const TERRAIN_COLORS = {
  river: '#2e6fb7', sea: '#1d5f9e', sand: '#d9c084', town: '#8d8578', field: '#7fae56',
};

export function drawWorld(ctx, w, h, cam, p, mission, t) {
  const focal = h * 1.05;
  const cx = w / 2, horizon = h * 0.47 - p.pitch * h * 0.55 - cam.smoothRoll * 0; // roll tilts via world rotation below
  const cosH = Math.cos(cam.heading), sinH = Math.sin(cam.heading);

  function project(x, y, z) {
    const dx = x - cam.x, dz = z - cam.z;
    const lx = dx * cosH - dz * sinH;
    const lz = dx * sinH + dz * cosH;
    if (lz < 2) return null;
    // Apply a fraction of the camera roll to the whole view.
    const rollA = -cam.smoothRoll * 0.45;
    const rx = lx * Math.cos(rollA) - (y - cam.y) * Math.sin(rollA);
    const ry = lx * Math.sin(rollA) + (y - cam.y) * Math.cos(rollA);
    return { x: cx + (rx / lz) * focal, y: horizon - (ry / lz) * focal, z: lz };
  }

  drawSky(ctx, w, h, horizon, t);
  // Base ground fill from the horizon down, so no gap can open between the
  // sky and the farthest terrain band when the camera is high.
  ctx.fillStyle = '#6f9e4e';
  ctx.fillRect(0, Math.max(0, horizon), w, h);
  drawHills(ctx, project, cam);
  drawGround(ctx, project, cam, w, h);
  drawTown(ctx, project);
  drawTrees(ctx, project, cam);
  drawRunway(ctx, project, t);
  drawRings(ctx, project, mission, t);
  return { project, focal, cx, horizon };
}

function drawSky(ctx, w, h, horizon, t) {
  const g = ctx.createLinearGradient(0, 0, 0, Math.max(1, horizon));
  g.addColorStop(0, '#2c4a7c');
  g.addColorStop(0.55, '#7fa8c9');
  g.addColorStop(0.85, '#f2b879');
  g.addColorStop(1, '#ffd9a0');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, Math.max(0, horizon + 2));
  // Low dawn sun, ahead and to the left of the home strip.
  const sunX = w * 0.30, sunY = horizon - h * 0.10;
  const rg = ctx.createRadialGradient(sunX, sunY, 4, sunX, sunY, 120);
  rg.addColorStop(0, 'rgba(255,236,180,0.95)');
  rg.addColorStop(0.25, 'rgba(255,205,120,0.55)');
  rg.addColorStop(1, 'rgba(255,205,120,0)');
  ctx.fillStyle = rg;
  ctx.fillRect(sunX - 130, sunY - 130, 260, 260);
  ctx.fillStyle = '#fff3cf';
  ctx.beginPath(); ctx.arc(sunX, sunY, 17, 0, Math.PI * 2); ctx.fill();
  // Clouds: soft dawn-lit blobs.
  ctx.fillStyle = 'rgba(255,235,220,0.75)';
  for (let i = 0; i < 7; i++) {
    const bx = ((i * 331 + 80) % 1200) / 1200 * w;
    const by = horizon - 60 - (i % 3) * 46 - (t * 2 % 30);
    blob(ctx, bx, by, 46 + (i % 3) * 16);
  }
}

function blob(ctx, x, y, r) {
  ctx.beginPath();
  ctx.arc(x, y, r * 0.42, 0, Math.PI * 2);
  ctx.arc(x + r * 0.5, y + 4, r * 0.32, 0, Math.PI * 2);
  ctx.arc(x - r * 0.5, y + 5, r * 0.3, 0, Math.PI * 2);
  ctx.fill();
}

const HILLS = [
  { x: -2600, z: 5200, w: 1500, h: 260 }, { x: -1500, z: 6800, w: 1200, h: 200 },
  { x: 2400, z: 6800, w: 1600, h: 300 }, { x: 900, z: 9200, w: 2200, h: 340 },
  { x: -900, z: 9600, w: 2000, h: 300 }, { x: -3200, z: 2400, w: 1300, h: 210 },
  { x: 3200, z: 3000, w: 1400, h: 230 },
];

function drawHills(ctx, project, cam) {
  const sorted = [...HILLS].sort((a, b) => dist2(b, cam) - dist2(a, cam));
  for (const hill of sorted) {
    const l = project(hill.x - hill.w / 2, 0, hill.z);
    const r = project(hill.x + hill.w / 2, 0, hill.z);
    const peak = project(hill.x, hill.h, hill.z);
    if (!l || !r || !peak) continue;
    ctx.fillStyle = '#5d7d5a';
    ctx.beginPath();
    ctx.moveTo(l.x, l.y); ctx.lineTo(peak.x, peak.y); ctx.lineTo(r.x, r.y);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = 'rgba(255,220,170,0.35)';
    ctx.beginPath();
    ctx.moveTo(peak.x, peak.y); ctx.lineTo(r.x, r.y); ctx.lineTo(peak.x, l.y);
    ctx.closePath(); ctx.fill();
  }
}

function dist2(o, cam) { const dx = o.x - cam.x, dz = o.z - cam.z; return dx * dx + dz * dz; }

function drawGround(ctx, project, cam, w, h) {
  // Distance bands, far to near, each split laterally; colour from terrain type.
  const bands = [];
  let d = 6;
  while (d < 5200) { bands.push(d); d *= 1.16; }
  bands.push(5200);
  const cosH = Math.cos(cam.heading), sinH = Math.sin(cam.heading);
  const SEG = 16, SPAN = 5200;
  for (let i = bands.length - 2; i >= 0; i--) {
    const dNear = bands[i], dFar = bands[i + 1];
    for (let s = 0; s < SEG; s++) {
      const l0 = -SPAN + (s / SEG) * SPAN * 2;
      const l1 = -SPAN + ((s + 1) / SEG) * SPAN * 2;
      const corners = [
        groundPoint(cam, cosH, sinH, l0, dFar), groundPoint(cam, cosH, sinH, l1, dFar),
        groundPoint(cam, cosH, sinH, l1, dNear), groundPoint(cam, cosH, sinH, l0, dNear),
      ];
      const mid = groundPoint(cam, cosH, sinH, (l0 + l1) / 2, (dNear + dFar) / 2);
      const type = terrainType(mid.x, mid.z);
      let color = TERRAIN_COLORS[type];
      if (!color) {
        const n = hash(Math.floor(mid.x / 160), Math.floor(mid.z / 160));
        color = n > 0.5 ? '#79a854' : '#6f9e4e';
        if (type === 'grass' && n > 0.86) color = '#8fae5f';
      }
      const pts = corners.map((c) => project(c.x, 0, c.z));
      if (pts.some((q) => !q)) continue;
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.moveTo(pts[0].x, pts[0].y);
      for (let k = 1; k < 4; k++) ctx.lineTo(pts[k].x, pts[k].y);
      ctx.closePath(); ctx.fill();
    }
  }
  // Below the horizon line the far plane colour fills any gap at screen edges.
  ctx.fillStyle = '#6f9e4e';
  ctx.fillRect(0, h - 2, w, 2);
}

function groundPoint(cam, cosH, sinH, lateral, dist) {
  // Inverse of the projection rotation: world = cam + right*lateral + fwd*dist.
  return { x: cam.x + lateral * cosH + dist * sinH, z: cam.z - lateral * sinH + dist * cosH };
}

function drawTown(ctx, project) {
  for (let i = 0; i < 42; i++) {
    const bx = -1120 + hash(i, 7) * 560;
    const bz = 4780 + hash(i, 13) * 1020;
    const bw = 26 + hash(i, 3) * 30, bh = 14 + hash(i, 5) * 42, bd = 26;
    const a = project(bx, 0, bz), b = project(bx + bw, 0, bz), c = project(bx + bw, bh, bz), d = project(bx, bh, bz);
    if (!a || !b || !c || !d || a.z > 4200) continue;
    ctx.fillStyle = hash(i, 9) > 0.5 ? '#b8a88f' : '#9c8f7a';
    ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.lineTo(c.x, c.y); ctx.lineTo(d.x, d.y); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#6e5a49';
    ctx.beginPath(); ctx.moveTo(d.x, d.y); ctx.lineTo(c.x, c.y);
    const roof = project(bx + bw / 2, bh + 9, bz);
    if (roof) { ctx.lineTo(roof.x, roof.y); ctx.closePath(); ctx.fill(); }
  }
}

function drawTrees(ctx, project, cam) {
  for (let i = 0; i < 90; i++) {
    const tx = -2400 + hash(i, 21) * 4800;
    const tz = hash(i, 33) * 9000 - 200;
    if (Math.abs(tx) < 70 && tz > -100 && tz < 900) continue;
    if (terrainType(tx, tz) !== 'grass' && terrainType(tx, tz) !== 'field') continue;
    const dx = tx - cam.x, dz = tz - cam.z;
    if (dx * dx + dz * dz > 2600 * 2600) continue;
    const base = project(tx, 0, tz), top = project(tx, 15, tz);
    if (!base || !top) continue;
    const wdt = Math.max(1.5, 26 * 60 / base.z);
    ctx.fillStyle = '#3f7038';
    ctx.beginPath();
    ctx.moveTo(base.x - wdt, base.y); ctx.lineTo(top.x, top.y); ctx.lineTo(base.x + wdt, base.y);
    ctx.closePath(); ctx.fill();
  }
}

function drawRunway(ctx, project, t) {
  const hw = RUNWAY.halfWidth;
  // Drawn in segments along its length so the strip still renders when one
  // end is behind the camera.
  ctx.fillStyle = '#4a4d52';
  for (let z = RUNWAY.zMin; z < RUNWAY.zMax; z += 44) {
    const seg = [
      project(-hw, 0, z), project(hw, 0, z),
      project(hw, 0, z + 44), project(-hw, 0, z + 44),
    ];
    if (!seg.every(Boolean)) continue;
    ctx.beginPath();
    ctx.moveTo(seg[0].x, seg[0].y);
    for (let k = 1; k < 4; k++) ctx.lineTo(seg[k].x, seg[k].y);
    ctx.closePath(); ctx.fill();
  }
  {
    const corners = [
      project(-hw, 0, RUNWAY.zMin), project(hw, 0, RUNWAY.zMin),
      project(hw, 0, RUNWAY.zMax), project(-hw, 0, RUNWAY.zMax),
    ];
    if (corners.every(Boolean)) {
    // Centreline dashes.
    ctx.fillStyle = '#e8e4da';
    for (let z = RUNWAY.zMin + 40; z < RUNWAY.zMax - 30; z += 62) {
      const a = project(-1.6, 0, z), b = project(1.6, 0, z), c = project(1.6, 0, z + 30), d = project(-1.6, 0, z + 30);
      if (!a || !b || !c || !d) continue;
      ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.lineTo(c.x, c.y); ctx.lineTo(d.x, d.y); ctx.closePath(); ctx.fill();
    }
    }
  }
  // Threshold bars at both ends.
    for (const zEnd of [RUNWAY.zMin + 8, RUNWAY.zMax - 8]) {
      for (let k = -3; k <= 3; k++) {
        if (k === 0) continue;
        const a = project(k * 6 - 2, 0, zEnd), b = project(k * 6 + 2, 0, zEnd + (zEnd < 100 ? 16 : -16));
        if (a && b) { ctx.fillRect(Math.min(a.x, b.x), Math.min(a.y, b.y), Math.max(2, Math.abs(b.x - a.x)), Math.max(1.5, Math.abs(b.y - a.y))); }
      }
    }
  // Edge lights, warm at dawn.
  ctx.fillStyle = '#ffd98a';
  for (let z = RUNWAY.zMin; z <= RUNWAY.zMax; z += 58) {
    for (const sx of [-hw - 3, hw + 3]) {
      const q = project(sx, 1.2, z);
      if (!q) continue;
      const r = Math.max(1, 90 / q.z * 3);
      ctx.beginPath(); ctx.arc(q.x, q.y, r, 0, Math.PI * 2); ctx.fill();
    }
  }
}

function drawRings(ctx, project, mission, t) {
  for (let i = RINGS.length - 1; i >= 0; i--) {
    const ring = RINGS[i];
    const c = project(ring.x, ring.y, ring.z);
    if (!c || c.z > 5200) continue;
    const rPx = (ring.r / c.z) * 800;
    if (rPx < 3) continue;
    const isNext = i === mission.ringIndex;
    const done = i < mission.ringIndex;
    ctx.save();
    ctx.strokeStyle = done ? 'rgba(150,160,150,0.5)' : isNext ? '#ffd23e' : 'rgba(64,224,208,0.8)';
    ctx.lineWidth = Math.max(2, rPx * 0.10);
    ctx.shadowColor = isNext ? '#ffdf6b' : 'rgba(64,224,208,0.7)';
    ctx.shadowBlur = isNext ? 18 + Math.sin(t * 5) * 5 : 10;
    ctx.beginPath();
    ctx.ellipse(c.x, c.y, rPx, rPx * 0.92, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }
}

// The aircraft itself, drawn in frame from behind: fuselage, wing, tail,
// canopy and a spinning prop, banked and pitched with the plane.
export function drawPlane(ctx, w, h, p, t) {
  const cx = w / 2, cy = h * 0.66 + Math.sin(p.pitch) * -h * 0.05;
  const s = Math.min(w, h) / 520;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(p.roll * 0.85);
  ctx.scale(s, s);
  if (p.crashed) ctx.rotate(0.5);
  // Wing.
  ctx.fillStyle = '#c8442c';
  poly(ctx, [[-118, 26], [118, 26], [96, 44], [-96, 44]]);
  // Tailplane.
  poly(ctx, [[-46, -34], [46, -34], [38, -22], [-38, -22]]);
  // Fuselage.
  const body = ctx.createLinearGradient(0, -60, 0, 50);
  body.addColorStop(0, '#f2ede2');
  body.addColorStop(1, '#cfc8b8');
  ctx.fillStyle = body;
  poly(ctx, [[-17, -58], [17, -58], [22, 46], [10, 58], [-10, 58], [-22, 46]]);
  // Stripe.
  ctx.fillStyle = '#c8442c';
  poly(ctx, [[-20, 8], [20, 8], [21, 22], [-21, 22]]);
  // Fin.
  poly(ctx, [[-4, -58], [5, -58], [7, -84], [-2, -84]]);
  // Canopy.
  const can = ctx.createLinearGradient(0, -46, 0, -8);
  can.addColorStop(0, '#bfe6ff');
  can.addColorStop(1, '#3d6f96');
  ctx.fillStyle = can;
  poly(ctx, [[-11, -44], [11, -44], [13, -10], [-13, -10]]);
  // Prop blur and spinner, only while the engine turns.
  if (p.throttle > 0.03 || p.speed > 4) {
    ctx.fillStyle = 'rgba(230,230,230,0.20)';
    ctx.beginPath(); ctx.ellipse(0, 62, 30, 7 + Math.sin(t * 60) * 1.5, 0, 0, Math.PI * 2); ctx.fill();
  }
  ctx.fillStyle = '#333';
  ctx.beginPath(); ctx.arc(0, 60, 6, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}

function poly(ctx, pts) {
  ctx.beginPath();
  ctx.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
  ctx.closePath(); ctx.fill();
}
