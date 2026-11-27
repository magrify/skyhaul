// Keyboard and mouse input. Produces a plain state object the physics reads.

export function createInput(canvas) {
  const keys = new Set();
  const state = {
    pitch: 0,        // -1 nose down .. +1 nose up
    roll: 0,         // -1 bank left .. +1 bank right
    throttleUp: false,
    throttleDown: false,
    brake: false,
    pausePressed: false,
    restartPressed: false,
    anyPressed: false,
  };
  let mouseX = null, mouseY = null, mouseSeen = false;

  addEventListener('keydown', (e) => {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
    if (e.code === 'KeyP' && !e.repeat) state.pausePressed = true;
    if (e.code === 'KeyR' && !e.repeat) state.restartPressed = true;
    keys.add(e.code);
    state.anyPressed = true;
  });
  addEventListener('keyup', (e) => keys.delete(e.code));
  addEventListener('blur', () => keys.clear());
  canvas.addEventListener('mousemove', (e) => {
    const r = canvas.getBoundingClientRect();
    mouseX = (e.clientX - r.left) / r.width;
    mouseY = (e.clientY - r.top) / r.height;
    mouseSeen = true;
    state.anyPressed = true;
  });
  canvas.addEventListener('mousedown', () => { state.anyPressed = true; });

  // Called once per frame; edge-triggered flags are consumed by main.
  state.poll = function () {
    let pitch = 0, roll = 0;
    if (keys.has('ArrowDown')) pitch -= 1;
    if (keys.has('ArrowUp')) pitch += 1;
    if (keys.has('ArrowLeft') || keys.has('KeyA')) roll -= 1;
    if (keys.has('ArrowRight') || keys.has('KeyD')) roll += 1;
    if (mouseSeen && pitch === 0 && roll === 0) {
      // Mouse steers when the keys are quiet: right of centre banks right,
      // below centre pulls the nose up.
      roll = clampN((mouseX - 0.5) * 2.2);
      pitch = clampN((mouseY - 0.5) * 1.8);
    }
    state.pitch = pitch;
    state.roll = roll;
    state.throttleUp = keys.has('KeyW') || keys.has('ShiftLeft') || keys.has('ShiftRight');
    state.throttleDown = keys.has('KeyS') || keys.has('ControlLeft');
    state.brake = keys.has('Space') || keys.has('KeyB');
    return state;
  };
  state.consumePause = function () { const v = state.pausePressed; state.pausePressed = false; return v; };
  state.consumeRestart = function () { const v = state.restartPressed; state.restartPressed = false; return v; };
  return state;
}

function clampN(v) { return v < -1 ? -1 : v > 1 ? 1 : v; }
