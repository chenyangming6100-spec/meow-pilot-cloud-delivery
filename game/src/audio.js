// audio.js — WebAudio 合成音效，无外部音频文件。
// 引擎嗡鸣（振荡器，随油门变调）、穿环叮、投中哨声、坠毁闷响、胜利掌声。

let ctx = null;
let engineOsc = null;
let engineGain = null;
let muted = false;

export function ensureAudio() {
  if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
  try {
    ctx = new (window.AudioContext || window.webkitAudioContext)();
    engineOsc = ctx.createOscillator();
    engineOsc.type = 'sawtooth';
    engineOsc.frequency.value = 70;
    const low = ctx.createBiquadFilter();
    low.type = 'lowpass'; low.frequency.value = 420;
    engineGain = ctx.createGain();
    engineGain.gain.value = 0;
    engineOsc.connect(low); low.connect(engineGain); engineGain.connect(ctx.destination);
    engineOsc.start();
  } catch { ctx = null; }
}

export function setEngine(throttle, flying) {
  if (!ctx || !engineOsc || muted) return;
  const t = ctx.currentTime;
  engineOsc.frequency.setTargetAtTime(55 + throttle * 95, t, 0.1);
  engineGain.gain.setTargetAtTime(flying ? 0.035 + throttle * 0.035 : 0, t, 0.15);
}

function tone(freq, dur, type = 'sine', vol = 0.12, when = 0) {
  if (!ctx || muted) return;
  const t = ctx.currentTime + when;
  const o = ctx.createOscillator(); o.type = type; o.frequency.value = freq;
  const g = ctx.createGain();
  g.gain.setValueAtTime(vol, t);
  g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  o.connect(g); g.connect(ctx.destination);
  o.start(t); o.stop(t + dur + 0.02);
}

export const sfx = {
  ring() { tone(880, 0.18); tone(1318, 0.3, 'sine', 0.1, 0.08); },
  drop() { tone(520, 0.12, 'triangle', 0.1); },
  hit() { tone(660, 0.15); tone(990, 0.25, 'sine', 0.1, 0.1); },
  miss() { tone(220, 0.25, 'triangle', 0.08); },
  thud() { tone(90, 0.4, 'sine', 0.22); tone(60, 0.5, 'sine', 0.18, 0.05); },
  win() { [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.35, 'triangle', 0.11, i * 0.13)); },
  click() { tone(700, 0.06, 'square', 0.05); },
};

export function toggleMute() { muted = !muted; if (engineGain) engineGain.gain.value = 0; return muted; }
