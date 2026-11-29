// Procedural surf + wind sound with Web Audio — no audio files. Off by default; follows the wind gusts.
/** live wind level fed by the cover each frame (0..1 strength, 0..1 gust) */
export const surfWind = { s: 0.2, gust: 0 };
const wind = surfWind;

let ctx: AudioContext | null = null, master: GainNode | null = null, windGain: GainNode | null = null, raf = 0;

function noiseBuffer(c: AudioContext) {
  const len = c.sampleRate * 4, b = c.createBuffer(2, len, c.sampleRate);
  for (let ch = 0; ch < 2; ch++) { const d = b.getChannelData(ch); let last = 0; for (let i = 0; i < len; i++) { last = (last + 0.02 * (Math.random() * 2 - 1)) / 1.02; d[i] = last * 3.5; } } // brown noise
  return b;
}

export function startSurf() {
  if (ctx) { ctx.resume(); master!.gain.setTargetAtTime(0.9, ctx.currentTime, 0.6); return; }
  ctx = new AudioContext();
  master = ctx.createGain(); master.gain.value = 0; master.connect(ctx.destination);
  const buf = noiseBuffer(ctx);
  // waves: low-passed noise with a slow swell (each wave ≈ 7 s)
  const surf = ctx.createBufferSource(); surf.buffer = buf; surf.loop = true;
  const lp = ctx.createBiquadFilter(); lp.type = "lowpass"; lp.frequency.value = 600;
  const swell = ctx.createGain(); swell.gain.value = 0.35;
  const lfo = ctx.createOscillator(); lfo.frequency.value = 1 / 7; const lfoGain = ctx.createGain(); lfoGain.gain.value = 0.3;
  lfo.connect(lfoGain).connect(swell.gain);
  surf.connect(lp).connect(swell).connect(master);
  // wind: band-passed noise, louder in gusts
  const air = ctx.createBufferSource(); air.buffer = buf; air.loop = true; air.playbackRate.value = 1.6;
  const bp = ctx.createBiquadFilter(); bp.type = "bandpass"; bp.frequency.value = 900; bp.Q.value = 0.7;
  windGain = ctx.createGain(); windGain.gain.value = 0;
  air.connect(bp).connect(windGain).connect(master);
  surf.start(); air.start(Math.random()); lfo.start();
  master.gain.setTargetAtTime(0.9, ctx.currentTime, 0.8);
  const tick = () => { if (ctx && windGain) { windGain.gain.setTargetAtTime(0.04 + wind.gust * 0.22, ctx.currentTime, 0.3); bp.frequency.setTargetAtTime(700 + wind.s * 900, ctx.currentTime, 0.4); } raf = requestAnimationFrame(tick); };
  tick();
}

export function stopSurf() {
  if (!ctx || !master) return;
  master.gain.setTargetAtTime(0, ctx.currentTime, 0.4);
  const c = ctx; setTimeout(() => c.state === "running" && master!.gain.value < 0.01 && c.suspend(), 1500);
}
export const surfPlaying = () => !!ctx && ctx.state === "running" && !!master && master.gain.value > 0.01;
void raf;
