// Generated audio for Skyhaul: a small WebAudio engine hum and wind noise.
// No audio files. Everything starts only after the first pilot input, which
// keeps the browser autoplay policy happy.

export function createAudio() {
  let ctx = null, engineOsc = null, engineGain = null, windGain = null, started = false;

  function start() {
    if (started) return;
    started = true;
    try {
      ctx = new (window.AudioContext || window.webkitAudioContext)();
      engineOsc = ctx.createOscillator();
      engineOsc.type = 'sawtooth';
      engineOsc.frequency.value = 55;
      const engineFilter = ctx.createBiquadFilter();
      engineFilter.type = 'lowpass';
      engineFilter.frequency.value = 320;
      engineGain = ctx.createGain();
      engineGain.gain.value = 0.0;
      engineOsc.connect(engineFilter).connect(engineGain).connect(ctx.destination);
      engineOsc.start();

      const len = ctx.sampleRate * 2;
      const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
      const wind = ctx.createBufferSource();
      wind.buffer = buffer;
      wind.loop = true;
      const windFilter = ctx.createBiquadFilter();
      windFilter.type = 'bandpass';
      windFilter.frequency.value = 700;
      windGain = ctx.createGain();
      windGain.gain.value = 0.0;
      wind.connect(windFilter).connect(windGain).connect(ctx.destination);
      wind.start();
    } catch {
      ctx = null;
    }
  }

  function update(p) {
    if (!ctx || !engineGain) return;
    const t = ctx.currentTime;
    engineOsc.frequency.setTargetAtTime(48 + p.throttle * 68 + p.speed * 0.22, t, 0.08);
    engineGain.gain.setTargetAtTime(0.015 + p.throttle * 0.05, t, 0.1);
    windGain.gain.setTargetAtTime(Math.min(0.11, p.speed * p.speed * 0.000012), t, 0.15);
  }

  function chime() {
    if (!ctx) return;
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = 'sine';
    o.frequency.value = 880;
    g.gain.value = 0.08;
    o.connect(g).connect(ctx.destination);
    o.start();
    o.frequency.setValueAtTime(1320, ctx.currentTime + 0.09);
    g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.35);
    o.stop(ctx.currentTime + 0.4);
  }

  return { start, update, chime };
}
