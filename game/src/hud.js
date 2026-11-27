// Heads-up display for Skyhaul: altitude, speed, heading and fuel at all
// times, a guidance cue to the next target, centre messages, and a small lit
// instrument panel along the bottom of the screen.

import { RINGS, nextTarget } from './missions.js';

export function knots(ms) { return Math.round(ms * 1.944); }
export function feet(m) { return Math.round(m * 3.281); }

export function drawHud(ctx, w, h, p, m, t, paused) {
  ctx.save();
  ctx.textBaseline = 'top';

  // Top-left cluster: the numbers that must never leave the screen.
  panel(ctx, 14, 14, 208, 118);
  label(ctx, 28, 24, 'ALTITUDE', `${feet(p.y)} ft`);
  label(ctx, 28, 56, 'SPEED', `${knots(p.speed)} kt`);
  label(ctx, 28, 88, 'HEADING', `${headingText(p.heading)}  ${compass(p.heading)}`);
  // Top-right cluster: mission state.
  panel(ctx, w - 222, 14, 208, 118);
  label(ctx, w - 208, 24, 'SCORE', `${m.score}`);
  label(ctx, w - 208, 56, 'RINGS', `${m.ringsDone} / ${RINGS.length}`);
  label(ctx, w - 208, 88, 'FUEL', `${Math.ceil(m.fuel)} %`);
  // Fuel bar under the right cluster.
  ctx.fillStyle = 'rgba(8,12,20,0.55)';
  ctx.fillRect(w - 222, 140, 208, 10);
  ctx.fillStyle = m.fuel < 20 ? '#e0483e' : '#f2b13e';
  ctx.fillRect(w - 220, 142, 204 * Math.max(0, m.fuel) / 100, 6);

  // Vertical speed and throttle, small, under the left cluster.
  ctx.font = '600 14px system-ui, sans-serif';
  ctx.fillStyle = '#cfe6ff';
  ctx.fillText(`V/S ${p.vy >= 0 ? '+' : ''}${Math.round(p.vy * 196.85)} fpm    THR ${Math.round(p.throttle * 100)}%`, 28, 142);

  if (p.stalled) {
    ctx.font = '700 30px system-ui, sans-serif';
    ctx.fillStyle = (Math.sin(t * 10) > 0) ? '#ff5a4e' : '#ffb3ad';
    ctx.textAlign = 'center';
    ctx.fillText('STALL', w / 2, h * 0.30);
    ctx.textAlign = 'left';
  }
  if (m.flash > 0.02) {
    ctx.font = '700 26px system-ui, sans-serif';
    ctx.fillStyle = `rgba(255,210,62,${Math.min(1, m.flash)})`;
    ctx.textAlign = 'center';
    ctx.fillText('RING CLEAR', w / 2, h * 0.24);
    ctx.textAlign = 'left';
  }

  drawGuidance(ctx, w, h, p, m);
  drawPanel(ctx, w, h, p, t);
  if (m.message && t < m.messageUntil) banner(ctx, w, h, m.message);

  if (m.phase === 'brief') overlay(ctx, w, h, 'SKYHAUL', [
    'Haul the mail: fly every glowing ring, then land back on the strip.',
    'W / S throttle    Arrow keys pitch and bank    A / D also bank',
    'Space brake    P pause    R restart    Mouse steers too',
    'Press W to roll.',
  ]);
  if (paused && m.phase !== 'complete' && m.phase !== 'crashed') overlay(ctx, w, h, 'PAUSED', ['Press P to fly on.']);
  if (m.phase === 'complete') overlay(ctx, w, h, 'MISSION COMPLETE', [
    `Final score ${m.score}`,
    `Rings ${m.ringsDone} of ${RINGS.length}    Fuel left ${Math.ceil(m.fuel)} %`,
    'Press R to fly it again.',
  ]);
  if (m.phase === 'crashed') overlay(ctx, w, h, 'CRASHED', [m.message, `Score ${m.score}`, 'Press R to try again.']);
  ctx.restore();
}

function headingText(heading) {
  let deg = Math.round(((heading * 180 / Math.PI) % 360 + 360) % 360);
  return `${String(deg).padStart(3, '0')}°`;
}
function compass(heading) {
  const names = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
  const deg = ((heading * 180 / Math.PI) % 360 + 360) % 360;
  return names[Math.round(deg / 45) % 8];
}

function panel(ctx, x, y, pw, ph) {
  ctx.fillStyle = 'rgba(8,12,20,0.55)';
  ctx.strokeStyle = 'rgba(160,200,255,0.35)';
  ctx.beginPath(); ctx.roundRect(x, y, pw, ph, 8); ctx.fill(); ctx.stroke();
}
function label(ctx, x, y, name, value) {
  ctx.font = '600 11px system-ui, sans-serif';
  ctx.fillStyle = '#8fb6d9';
  ctx.fillText(name, x, y);
  ctx.font = '700 19px system-ui, sans-serif';
  ctx.fillStyle = '#f4f9ff';
  ctx.fillText(value, x + 74, y - 4);
}

function banner(ctx, w, h, text) {
  ctx.font = '600 17px system-ui, sans-serif';
  const tw = ctx.measureText(text).width;
  ctx.fillStyle = 'rgba(8,12,20,0.6)';
  ctx.beginPath(); ctx.roundRect(w / 2 - tw / 2 - 16, h * 0.155, tw + 32, 34, 8); ctx.fill();
  ctx.fillStyle = '#ffe9b0';
  ctx.textAlign = 'center';
  ctx.fillText(text, w / 2, h * 0.155 + 8);
  ctx.textAlign = 'left';
}

function drawGuidance(ctx, w, h, p, m) {
  if (m.phase === 'complete' || m.phase === 'crashed' || m.phase === 'brief') return;
  const target = nextTarget(m);
  const dx = target.x - p.x, dz = target.z - p.z;
  const dist = Math.hypot(dx, dz, target.y - p.y);
  let rel = Math.atan2(dx, dz) - p.heading;
  while (rel > Math.PI) rel -= Math.PI * 2;
  while (rel < -Math.PI) rel += Math.PI * 2;
  const cx = w / 2, cy = 44;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.font = '600 12px system-ui, sans-serif';
  ctx.fillStyle = '#8fb6d9';
  ctx.textAlign = 'center';
  ctx.fillText(target.kind === 'ring' ? 'NEXT RING' : 'HOME STRIP', 0, -26);
  ctx.rotate(Math.max(-1.1, Math.min(1.1, rel)));
  ctx.fillStyle = '#ffd23e';
  ctx.beginPath();
  ctx.moveTo(0, -13); ctx.lineTo(8, 8); ctx.lineTo(0, 3); ctx.lineTo(-8, 8);
  ctx.closePath(); ctx.fill();
  ctx.restore();
  ctx.font = '700 15px system-ui, sans-serif';
  ctx.fillStyle = '#f4f9ff';
  ctx.textAlign = 'center';
  ctx.fillText(`${Math.round(dist)} m`, cx, cy + 20);
  ctx.textAlign = 'left';
}

// The lit instrument panel: three round gauges and a row of lamps.
function drawPanel(ctx, w, h, p, t) {
  const pw = 340, ph = 104, x = w / 2 - pw / 2, y = h - ph - 10;
  ctx.fillStyle = 'rgba(10,12,16,0.88)';
  ctx.strokeStyle = 'rgba(200,210,220,0.25)';
  ctx.beginPath(); ctx.roundRect(x, y, pw, ph, 10); ctx.fill(); ctx.stroke();
  gauge(ctx, x + 58, y + 60, 30, knots(p.speed) / 200, `${knots(p.speed)}`, 'KT');
  gauge(ctx, x + 170, y + 60, 30, feet(p.y) / 3000, `${feet(p.y)}`, 'ALT FT');
  gauge(ctx, x + 282, y + 60, 30, p.throttle, `${Math.round(p.throttle * 100)}%`, 'THR');
  lamp(ctx, x + 18, y + 9, p.gearDown, '#57e389', 'GEAR');
  lamp(ctx, x + 104, y + 9, p.stalled, '#e0483e', 'STALL');
  lamp(ctx, x + 190, y + 9, p.onGround, '#f2b13e', 'GND');
  lamp(ctx, x + 262, y + 9, true, '#57e389', 'ENG');
}

function gauge(ctx, cx, cy, r, frac, value, unit) {
  ctx.fillStyle = '#141a21';
  ctx.strokeStyle = '#9fd8ff';
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  const a = Math.PI * 0.75 + Math.max(0, Math.min(1, frac)) * Math.PI * 1.5;
  ctx.strokeStyle = '#ffd23e';
  ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(cx + Math.cos(a) * r * 0.78, cy + Math.sin(a) * r * 0.78); ctx.stroke();
  ctx.font = '700 11px system-ui, sans-serif';
  ctx.fillStyle = '#eaf6ff';
  ctx.textAlign = 'center';
  ctx.fillText(value, cx, cy + r * 0.30);
  ctx.font = '600 8px system-ui, sans-serif';
  ctx.fillStyle = '#8fb6d9';
  ctx.fillText(unit, cx, cy + r * 0.68);
  ctx.textAlign = 'left';
  ctx.lineWidth = 1;
}

function lamp(ctx, x, y, on, color, name) {
  ctx.fillStyle = on ? color : '#2a3138';
  ctx.beginPath(); ctx.arc(x + 5, y + 5, 5, 0, Math.PI * 2); ctx.fill();
  ctx.font = '600 9px system-ui, sans-serif';
  ctx.fillStyle = '#aeb9c2';
  ctx.fillText(name, x + 14, y + 1);
}

function overlay(ctx, w, h, title, lines) {
  ctx.fillStyle = 'rgba(5,8,14,0.55)';
  ctx.fillRect(0, 0, w, h);
  const bw = Math.min(620, w - 60), bh = 120 + lines.length * 30;
  ctx.fillStyle = 'rgba(10,16,26,0.92)';
  ctx.strokeStyle = 'rgba(255,210,62,0.6)';
  ctx.beginPath(); ctx.roundRect(w / 2 - bw / 2, h / 2 - bh / 2, bw, bh, 12); ctx.fill(); ctx.stroke();
  ctx.textAlign = 'center';
  ctx.font = '800 40px system-ui, sans-serif';
  ctx.fillStyle = '#ffd23e';
  ctx.fillText(title, w / 2, h / 2 - bh / 2 + 26);
  ctx.font = '500 16px system-ui, sans-serif';
  ctx.fillStyle = '#e8f2fc';
  lines.forEach((line, i) => ctx.fillText(line, w / 2, h / 2 - bh / 2 + 84 + i * 30));
  ctx.textAlign = 'left';
}
