// Tiny WebAudio synth: engine hum, pickup chime, boost whoosh, cracker pop.
// Everything is generated; no audio files. Starts on first key or click.
let ctx = null;
let engineOsc = null;
let engineGain = null;
let muted = false;

export function initAudio() {
  if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
  try {
    ctx = new (window.AudioContext || window.webkitAudioContext)();
    engineOsc = ctx.createOscillator();
    engineOsc.type = 'sawtooth';
    engineGain = ctx.createGain();
    engineGain.gain.value = 0;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 620;
    engineOsc.connect(filter).connect(engineGain).connect(ctx.destination);
    engineOsc.start();
  } catch { ctx = null; }
}

export function setMuted(value) {
  muted = value;
  if (engineGain) engineGain.gain.value = 0;
}
export function isMuted() { return muted; }

export function engine(speedRatio, boosting) {
  if (!ctx || muted) return;
  const t = ctx.currentTime;
  engineOsc.frequency.setTargetAtTime(58 + speedRatio * 165 + (boosting ? 42 : 0), t, 0.06);
  engineGain.gain.setTargetAtTime(0.012 + speedRatio * 0.028, t, 0.08);
}

function tone(freq, dur, type = 'sine', gain = 0.08, slideTo = null, delay = 0) {
  if (!ctx || muted) return;
  const t = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  const g = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
  g.gain.setValueAtTime(gain, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  osc.connect(g).connect(ctx.destination);
  osc.start(t);
  osc.stop(t + dur + 0.02);
}

export const sfx = {
  count(final) { tone(final ? 880 : 440, final ? 0.42 : 0.16, 'square', 0.05); },
  pickup() { tone(740, 0.09, 'sine', 0.07); tone(1108, 0.14, 'sine', 0.07, null, 0.07); },
  boost() { tone(220, 0.34, 'sawtooth', 0.05, 980); },
  pad() { tone(392, 0.1, 'triangle', 0.09); tone(587, 0.16, 'triangle', 0.09, null, 0.06); },
  cracker() {
    tone(1400, 0.05, 'square', 0.06, 300);
    tone(900, 0.07, 'square', 0.05, 200, 0.05);
    tone(180, 0.22, 'triangle', 0.1, 60, 0.03);
  },
  spin() { tone(620, 0.4, 'sine', 0.07, 160); },
  shield() { tone(523, 0.12, 'sine', 0.06); tone(784, 0.2, 'sine', 0.06, null, 0.09); },
  bump() { tone(120, 0.12, 'triangle', 0.09, 70); },
  lap() { tone(659, 0.11, 'square', 0.045); tone(988, 0.18, 'square', 0.045, null, 0.1); },
  finish() { [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.24, 'triangle', 0.08, null, i * 0.13)); },
};
