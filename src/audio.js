// Everything is synthesised: a well drone, a hiss that tracks the nearest moth,
// and short voices for relics, damage and the descent.
let ac = null;
let master = null;
let droneGain = null;
let hissGain = null;
let noiseBuf = null;
let muted = false;
let musicBus = null;
let sfxBus = null;
let mothBus = null;

const VOL_KEY = 'lanternwell-audio-v1';
const vols = { music: 1, sfx: 1, moth: 0.6 };
try {
  const saved = JSON.parse(localStorage.getItem(VOL_KEY) || 'null');
  for (const k of Object.keys(vols)) {
    if (typeof saved?.[k] === 'number') vols[k] = Math.max(0, Math.min(1, saved[k]));
  }
} catch { /* storage blocked */ }
const clamp01 = (v) => Math.max(0, Math.min(1, Number(v) || 0));
function saveVols() {
  try { localStorage.setItem(VOL_KEY, JSON.stringify(vols)); } catch { /* ignore */ }
}

export function initAudio() {
  if (ac) return;
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return;
  ac = new AC();
  master = ac.createGain();
  master.gain.value = 0.85;
  master.connect(ac.destination);

  musicBus = ac.createGain();
  musicBus.gain.value = vols.music;
  musicBus.connect(master);
  sfxBus = ac.createGain();
  sfxBus.gain.value = vols.sfx;
  sfxBus.connect(master);
  mothBus = ac.createGain();
  mothBus.gain.value = vols.moth;
  mothBus.connect(master);

  droneGain = ac.createGain();
  droneGain.gain.value = 0.0;
  const lp = ac.createBiquadFilter();
  lp.type = 'lowpass';
  lp.frequency.value = 300;
  lp.connect(droneGain);
  droneGain.connect(musicBus);
  for (const [freq, type, level] of [[55, 'sine', 0.5], [82.5, 'triangle', 0.18], [110, 'sine', 0.12]]) {
    const osc = ac.createOscillator();
    const g = ac.createGain();
    osc.type = type;
    osc.frequency.value = freq;
    g.gain.value = level;
    osc.connect(g).connect(lp);
    osc.start();
  }

  const len = ac.sampleRate * 2;
  const buf = ac.createBuffer(1, len, ac.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
  noiseBuf = buf;
  // Moths: a soft wing flutter, not a hiss. Narrow band low enough to read as
  // wings, tremolo from a slow LFO, and a second faint air band on top.
  const noise = ac.createBufferSource();
  noise.buffer = buf;
  noise.loop = true;
  const bp = ac.createBiquadFilter();
  bp.type = 'bandpass';
  bp.frequency.value = 720;
  bp.Q.value = 1.1;
  const flutter = ac.createGain();
  flutter.gain.value = 0.5;
  const lfo = ac.createOscillator();
  lfo.type = 'sine';
  lfo.frequency.value = 13;
  const lfoDepth = ac.createGain();
  lfoDepth.gain.value = 0.46;
  lfo.connect(lfoDepth).connect(flutter.gain);
  const air = ac.createBiquadFilter();
  air.type = 'bandpass';
  air.frequency.value = 1500;
  air.Q.value = 2.6;
  const airGain = ac.createGain();
  airGain.gain.value = 0.12;
  hissGain = ac.createGain();
  hissGain.gain.value = 0;
  noise.connect(bp).connect(flutter);
  flutter.connect(hissGain);
  noise.connect(air).connect(airGain).connect(hissGain);
  hissGain.connect(mothBus);
  noise.start();
  lfo.start();
  startMusic();
}

export function resumeAudio() {
  ac?.resume?.();
}

export function toggleMute() {
  muted = !muted;
  if (master) master.gain.value = muted ? 0 : 0.85;
  return muted;
}

export const isMuted = () => muted;
export const audioState = () => (ac ? `${ac.state}@${Math.round(ac.currentTime * 10) / 10}` : 'none');

export const getVolumes = () => ({ ...vols });
export function setMusicVolume(v) {
  vols.music = clamp01(v);
  if (musicBus) musicBus.gain.value = vols.music;
  saveVols();
}
export function setSfxVolume(v) {
  vols.sfx = clamp01(v);
  if (sfxBus) sfxBus.gain.value = vols.sfx;
  saveVols();
}
export function setMothVolume(v) {
  vols.moth = clamp01(v);
  if (mothBus) mothBus.gain.value = vols.moth;
  saveVols();
}

export function setDrone(level) {
  if (droneGain) droneGain.gain.value = level;
}

export function setHiss(level) {
  // level arrives as 0..0.55 from the game; keep the moth under the music bed
  if (hissGain) hissGain.gain.value = Math.min(0.18, Math.max(0, level) * 0.32);
}


// ---- music: a slow minor bed for the well -------------------------------
const A_MINOR = [220.0, 246.94, 261.63, 293.66, 329.63, 349.23, 392.0, 440.0];
const MOTIF = [0, 4, 2, 5, 3, 7, 4, 2, 1, 3, 0, 4];
let music = null;
let musicWanted = 0;

function makeImpulse(seconds = 2.8, decay = 3.4) {
  const rate = ac.sampleRate;
  const len = Math.floor(rate * seconds);
  const buf = ac.createBuffer(2, len, rate);
  for (let ch = 0; ch < 2; ch++) {
    const d = buf.getChannelData(ch);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, decay);
  }
  return buf;
}

export function startMusic() {
  if (!ac || music) return;
  const bus = ac.createGain();
  bus.gain.value = 0.0001;
  const lp = ac.createBiquadFilter();
  lp.type = 'lowpass';
  lp.frequency.value = 900;
  lp.Q.value = 0.5;
  const verb = ac.createConvolver();
  verb.buffer = makeImpulse();
  const wet = ac.createGain();
  wet.gain.value = 0.5;
  lp.connect(bus);
  lp.connect(verb).connect(wet).connect(bus);
  bus.connect(musicBus);

  const padGain = ac.createGain();
  padGain.gain.value = 0.05;
  const padLp = ac.createBiquadFilter();
  padLp.type = 'lowpass';
  padLp.frequency.value = 380;
  padLp.connect(padGain).connect(lp);
  for (const [f, det, type, lvl] of [[110, -6, 'sawtooth', 0.5], [110, 7, 'sawtooth', 0.45], [164.81, 2, 'triangle', 0.35]]) {
    const o = ac.createOscillator();
    o.type = type;
    o.frequency.value = f;
    o.detune.value = det;
    const g = ac.createGain();
    g.gain.value = lvl;
    o.connect(g).connect(padLp);
    o.start();
  }

  music = { bus, lp, next: ac.currentTime + 0.6, step: 0, beat: 2.6 };
  musicWanted = 0.42;
  bus.gain.linearRampToValueAtTime(musicWanted, ac.currentTime + 4);
}

function bell(freq, gain = 0.1, when = 0) {
  const t = ac.currentTime + when;
  for (const [mult, lvl, dur] of [[1, 1, 2.8], [2.01, 0.3, 1.7], [3.01, 0.12, 1.1]]) {
    const o = ac.createOscillator();
    o.type = 'sine';
    o.frequency.value = freq * mult;
    const g = ac.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(gain * lvl, t + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(music.lp);
    o.start(t);
    o.stop(t + dur + 0.05);
  }
}

function pulse(freq = 55, gain = 0.09) {
  const t = ac.currentTime;
  const o = ac.createOscillator();
  o.type = 'sine';
  o.frequency.setValueAtTime(freq * 1.6, t);
  o.frequency.exponentialRampToValueAtTime(freq, t + 0.5);
  const g = ac.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(gain, t + 0.03);
  g.gain.exponentialRampToValueAtTime(0.0001, t + 1.2);
  o.connect(g).connect(music.lp);
  o.start(t);
  o.stop(t + 1.3);
}

export function tickMusic() {
  if (!ac || !music) return;
  const horizon = ac.currentTime + 1.2;
  while (music.next < horizon) {
    const at = music.next;
    const delay = Math.max(0, at - ac.currentTime);
    const note = A_MINOR[MOTIF[music.step % MOTIF.length]];
    if (music.step % 4 === 0) pulse(55, 0.075);
    if (music.step % 2 === 0 || Math.random() < 0.45) {
      bell(note, music.step % 4 === 0 ? 0.11 : 0.075, delay);
      if (Math.random() < 0.22) bell(note * 2, 0.035, delay + music.beat * 0.5);
    }
    music.step += 1;
    music.next = at + music.beat;
  }
}

export function setMusicState({ dim = false, depth = 1, paused = false, playing = true } = {}) {
  if (!ac || !music) return;
  const t = ac.currentTime;
  const want = playing ? 0.42 : 0.0001;
  if (Math.abs(want - musicWanted) > 0.001) {
    musicWanted = want;
    music.bus.gain.cancelScheduledValues(t);
    music.bus.gain.setTargetAtTime(want, t, 0.5);
  }
  const cutoff = dim ? 340 : 900 + Math.min(700, depth * 70);
  music.lp.frequency.setTargetAtTime(cutoff, t, 0.35);
  music.beat = Math.max(1.5, 2.6 - depth * 0.07);
}

function voice({ type = 'triangle', from = 440, to = 440, dur = 0.18, gain = 0.2, delay = 0 }) {
  if (!ac) return;
  const t = ac.currentTime + delay;
  const osc = ac.createOscillator();
  const g = ac.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(from, t);
  osc.frequency.exponentialRampToValueAtTime(Math.max(20, to), t + dur);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(gain, t + 0.012);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  osc.connect(g).connect(sfxBus);
  osc.start(t);
  osc.stop(t + dur + 0.02);
}

function noiseHit({ dur = 0.08, gain = 0.1, freq = 1400, q = 1.3, delay = 0 }) {
  if (!ac || !noiseBuf) return;
  const t = ac.currentTime + delay;
  const src = ac.createBufferSource();
  src.buffer = noiseBuf;
  src.loop = true;
  const f = ac.createBiquadFilter();
  f.type = 'bandpass';
  f.frequency.value = freq;
  f.Q.value = q;
  const g = ac.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(gain, t + 0.005);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  src.connect(f).connect(g).connect(sfxBus);
  src.start(t, Math.random() * 1.4);
  src.stop(t + dur + 0.03);
}

let stepFoot = 1;

export function stepSound(level = 1) {
  if (!ac || muted) return;
  stepFoot *= -1;
  const lift = stepFoot > 0 ? 1 : 0.87;
  noiseHit({ dur: 0.07, gain: 0.13 * level, freq: 1250 * lift, q: 1.5 });
  voice({ type: 'sine', from: 132 * lift, to: 54, dur: 0.11, gain: 0.2 * level });
}

export function sfx(name) {
  if (!ac || muted) return;
  if (name === 'relic') {
    voice({ from: 720, to: 1080, dur: 0.22, gain: 0.24 });
    voice({ type: 'sine', from: 1080, to: 1440, dur: 0.3, gain: 0.15, delay: 0.05 });
  } else if (name === 'hurt') {
    voice({ type: 'sawtooth', from: 220, to: 60, dur: 0.34, gain: 0.3 });
  } else if (name === 'descend') {
    voice({ type: 'sine', from: 130, to: 42, dur: 0.9, gain: 0.32 });
  } else if (name === 'open') {
    voice({ from: 380, to: 560, dur: 0.28, gain: 0.18 });
  } else if (name === 'step') {
    voice({ type: 'sine', from: 90, to: 60, dur: 0.1, gain: 0.07 });
  } else if (name === 'flare') {
    voice({ type: 'square', from: 1100, to: 320, dur: 0.16, gain: 0.16 });
    voice({ type: 'sine', from: 620, to: 180, dur: 0.26, gain: 0.2, delay: 0.02 });
  } else if (name === 'zap') {
    voice({ type: 'triangle', from: 480, to: 900, dur: 0.12, gain: 0.16 });
  } else if (name === 'empty') {
    voice({ type: 'square', from: 180, to: 120, dur: 0.07, gain: 0.1 });
  } else if (name === 'start') {
    voice({ from: 300, to: 640, dur: 0.4, gain: 0.22 });
  }
}
