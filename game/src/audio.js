// audio.js — tiny WebAudio bleeps synthesized in code: card snaps,
// hits, shields, intent alarms and end-of-run jingles. No audio assets.

let audioCtx = null;
let muted = false;

export function isMuted() {
  return muted;
}

export function toggleMute() {
  muted = !muted;
  return muted;
}

function ensureContext() {
  if (typeof window === 'undefined') return null;
  if (!audioCtx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    audioCtx = new AC();
  }
  if (audioCtx.state === 'suspended') audioCtx.resume();
  return audioCtx;
}

function tone(freq, durationMs, type = 'square', gainValue = 0.05, slideTo = null, delayMs = 0) {
  if (muted) return;
  const ctx = ensureContext();
  if (!ctx) return;
  const start = ctx.currentTime + delayMs / 1000;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, start);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, start + durationMs / 1000);
  gain.gain.setValueAtTime(gainValue, start);
  gain.gain.exponentialRampToValueAtTime(0.0001, start + durationMs / 1000);
  osc.connect(gain).connect(ctx.destination);
  osc.start(start);
  osc.stop(start + durationMs / 1000 + 0.02);
}

export function playCardSnapSound() {
  tone(880, 70, 'triangle', 0.06, 1320);
}

export function playHitSound(big = false) {
  tone(big ? 140 : 220, big ? 220 : 130, 'sawtooth', 0.07, 70);
}

export function playShieldSound() {
  tone(520, 160, 'sine', 0.06, 780);
}

export function playMoveSound() {
  tone(330, 180, 'sine', 0.05, 660);
}

export function playIntentAlarmSound() {
  tone(1180, 90, 'square', 0.035);
  tone(1180, 90, 'square', 0.035, null, 130);
}

export function playCoinSound() {
  tone(1560, 80, 'triangle', 0.05);
  tone(2090, 120, 'triangle', 0.05, null, 70);
}

export function playWinJingle() {
  [523, 659, 784, 1046].forEach((f, i) => tone(f, 220, 'triangle', 0.07, null, i * 140));
}

export function playLoseJingle() {
  [392, 330, 262, 196].forEach((f, i) => tone(f, 260, 'triangle', 0.07, null, i * 170));
}
