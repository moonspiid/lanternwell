// Lanternwell: one lantern, a well that keeps going down, and moths that like light.
import { makeFloor, repairFloor, solidAt, moveWithWalls, rngFrom } from './world.js?v=1.0';
import { view, resize } from './view.js?v=1.0';
import { render } from './render.js?v=1.0';
import { installInput, move, held } from './input.js?v=1.0';
import { initAudio, resumeAudio, toggleMute, isMuted, sfx, setDrone, setHiss, audioState, stepSound,
  startMusic, tickMusic, setMusicState, getVolumes, setMusicVolume, setSfxVolume, setMothVolume } from './audio.js?v=1.0';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const BEST_KEY = 'lanternwell-best-v1';
const SAVE_KEY = 'lanternwell-run-v1';
const DAILY_KEY = 'lanternwell-daily-best-v1';
const SAVE_EVERY = 3000;

const LIGHT_BRIGHT = 250;
const LIGHT_DIM = 78;
const PLAYER_R = 12;

const s = {
  mode: 'title',
  floor: null,
  cam: { x: 0, y: 0 },
  player: { x: 0, y: 0, vx: 0, vy: 0, face: 0 },
  light: LIGHT_BRIGHT,
  dim: false,
  moths: [],
  particles: [],
  wicks: 3,
  maxWicks: 3,
  stepDist: 0,
  steps: 0,
  walkPhase: 0,
  moving: false,
  flares: 3,
  flareCd: 0,
  shots: [],
  flashes: [],
  aim: { x: 0, y: 0, on: false },
  relics: 0,
  score: 0,
  best: 0,
  hurt: 0,
  shake: 0,
  fade: 0,
  paused: false,
  cover: new URLSearchParams(location.search).has('cover'),
  seed: 1,
  daily: null,
  dailyBest: 0,
  savedRun: null,
  keys: new Set(),
  time: 0
};

try {
  s.best = Number(localStorage.getItem(BEST_KEY)) || 0;
} catch { /* storage blocked */ }

function buildFloor(depth) {
  s.floor = makeFloor(depth, s.seed);
  s.mothRng = rngFrom((s.seed ^ Math.imul(depth, 2654435761)) >>> 0);
  s.player.x = s.floor.start.x;
  s.player.y = s.floor.start.y;
  s.player.vx = 0;
  s.player.vy = 0;
  s.moths = [];
  s.particles = [];
  s.shots = [];
  s.flashes = [];
  s.flares = 3;
  s.flareCd = 0;
  s.stepDist = 0;
  const want = Math.min(11, 3 + Math.round(depth * 1.4));
  for (let i = 0; i < want; i++) spawnMoth();
}

function spawnMoth() {
  const rand = s.mothRng || Math.random;
  for (let attempt = 0; attempt < 80; attempt++) {
    const x = rand() * s.floor.width;
    const y = rand() * s.floor.height;
    if (solidAt(s.floor, x, y)) continue;
    if (Math.hypot(x - s.player.x, y - s.player.y) < 480) continue;
    s.moths.push({
      x, y, vx: 0, vy: 0, angle: 0,
      phase: rand() * Math.PI * 2,
      wander: rand() * Math.PI * 2
    });
    return;
  }
}

function burst(x, y, color, count, speed) {
  for (let i = 0; i < count; i++) {
    const a = Math.random() * Math.PI * 2;
    const v = speed * (0.4 + Math.random() * 0.8);
    s.particles.push({
      x, y,
      vx: Math.cos(a) * v,
      vy: Math.sin(a) * v,
      life: 0.7 + Math.random() * 0.4,
      size: 2 + Math.random() * 2,
      color
    });
  }
}

const FLARE_RANGE = 460;

function pointSegment(px, py, x0, y0, x1, y1) {
  const dx = x1 - x0;
  const dy = y1 - y0;
  const len2 = dx * dx + dy * dy || 1;
  let t = ((px - x0) * dx + (py - y0) * dy) / len2;
  t = Math.max(0, Math.min(1, t));
  return Math.hypot(px - (x0 + t * dx), py - (y0 + t * dy));
}

function fire(dx, dy) {
  if (s.mode !== 'run' || s.flareCd > 0) return;
  if (s.flares <= 0) {
    s.flareCd = 0.25;
    sfx('empty');
    return;
  }
  const len = Math.hypot(dx, dy) || 1;
  dx /= len;
  dy /= len;
  s.flares -= 1;
  s.flareCd = 0.5;
  const p = s.player;
  let hitX = p.x;
  let hitY = p.y;
  for (let d = 14; d < FLARE_RANGE; d += 8) {
    const nx = p.x + dx * d;
    const ny = p.y + dy * d;
    if (solidAt(s.floor, nx, ny)) break;
    hitX = nx;
    hitY = ny;
  }
  s.shots.push({ x0: p.x, y0: p.y, x1: hitX, y1: hitY, life: 1 });
  s.flashes.push({ x: hitX, y: hitY, t: 1 });
  sfx('flare');
  burst(hitX, hitY, '#ffe0a8', 10, 1.8);
  for (const m of s.moths) {
    if (pointSegment(m.x, m.y, p.x, p.y, hitX, hitY) > 32) continue;
    const mx = m.x - p.x;
    const my = m.y - p.y;
    const ml = Math.hypot(mx, my) || 1;
    m.vx += (mx / ml) * 5.5;
    m.vy += (my / ml) * 5.5;
    m.stun = 2.4;
    s.score += 25;
    sfx('zap');
    burst(m.x, m.y, '#cee2ff', 8, 2.2);
  }
}

const followEl = document.getElementById('follow');
let followOpen = false;

function showFollow(depth) {
  if (!followEl) return;
  const label = document.getElementById('followFloor');
  if (label) label.textContent = `FLOOR ${depth}`;
  followOpen = true;
  followEl.classList.add('on');
}

function hideFollow() {
  if (!followEl || !followOpen) return;
  followOpen = false;
  followEl.classList.remove('on');
}

for (const el of document.querySelectorAll('[data-follow]')) {
  el.addEventListener('click', () => hideFollow());
}

const muteBtn = document.querySelector('#pad [data-act="mute"]');
const fullBtn = document.querySelector('#pad [data-act="full"]');
const pauseBtns = document.querySelectorAll('[data-act="pause"]');
const settingsBtn = document.getElementById('settingsBtn');
const settingsEl = document.getElementById('settings');
const settingsClose = document.getElementById('settingsClose');
const continueBtn = document.getElementById('continueBtn');
const dailyBtn = document.getElementById('dailyBtn');
const musicVol = document.getElementById('musicVol');
const sfxVol = document.getElementById('sfxVol');
const mothVol = document.getElementById('mothVol');
const musicOut = document.getElementById('musicOut');
const sfxOut = document.getElementById('sfxOut');
const mothOut = document.getElementById('mothOut');

function isFullscreen() {
  const native = window.LanternwellNative;
  if (native?.toggleFullscreen) {
    return native.isLandscape ? native.isLandscape() : matchMedia('(orientation: landscape)').matches;
  }
  return !!document.fullscreenElement;
}

let hudKey = '';
function syncHud() {
  const muted = isMuted();
  const full = isFullscreen();
  const key = `${muted}|${s.paused}|${full}`;
  if (key === hudKey) return;
  hudKey = key;
  muteBtn?.classList.toggle('on', muted);
  fullBtn?.classList.toggle('on', full);
  for (const el of pauseBtns) el.classList.toggle('on', s.paused);
}

addEventListener('fullscreenchange', syncHud);
addEventListener('orientationchange', syncHud);
addEventListener('resize', syncHud);

let settingsOpen = false;

function syncSettingsUI() {
  const v = getVolumes();
  if (musicVol) {
    musicVol.value = String(Math.round(v.music * 100));
    if (musicOut) musicOut.textContent = musicVol.value;
  }
  if (sfxVol) {
    sfxVol.value = String(Math.round(v.sfx * 100));
    if (sfxOut) sfxOut.textContent = sfxVol.value;
  }
  if (mothVol) {
    mothVol.value = String(Math.round(v.moth * 100));
    if (mothOut) mothOut.textContent = mothVol.value;
  }
}

function openSettings() {
  if (!settingsEl) return;
  settingsOpen = true;
  settingsEl.classList.add('on');
  syncSettingsUI();
}

function closeSettings() {
  settingsOpen = false;
  settingsEl?.classList.remove('on');
}

function toggleSettings() {
  if (settingsOpen) closeSettings();
  else openSettings();
}

settingsBtn?.addEventListener('click', openSettings);
settingsClose?.addEventListener('click', closeSettings);
// Close on the backdrop press, not on click: on touch the synthetic click from
// the tap that opened the panel lands on the overlay and would close it at once.
const closeSettingsOnBackdrop = (e) => { if (e.target === settingsEl) closeSettings(); };
settingsEl?.addEventListener('pointerdown', closeSettingsOnBackdrop);
settingsEl?.addEventListener('touchstart', closeSettingsOnBackdrop, { passive: true });
musicVol?.addEventListener('input', () => {
  setMusicVolume(Number(musicVol.value) / 100);
  if (musicOut) musicOut.textContent = musicVol.value;
});
sfxVol?.addEventListener('input', () => {
  setSfxVolume(Number(sfxVol.value) / 100);
  if (sfxOut) sfxOut.textContent = sfxVol.value;
});
mothVol?.addEventListener('input', () => {
  setMothVolume(Number(mothVol.value) / 100);
  if (mothOut) mothOut.textContent = mothVol.value;
});
continueBtn?.addEventListener('click', continueRun);
dailyBtn?.addEventListener('click', startDaily);

function setPaused(on) {
  s.paused = on;
  document.body.classList.toggle('paused', on);
  for (const el of document.querySelectorAll('[data-act="pause"]')) {
    el.textContent = on ? 'RESUME' : 'PAUSE';
  }
  if (on) saveRun(true);
  syncHud();
}

function newSeed() {
  return (Math.random() * 0xffffffff) >>> 0;
}

function dayKey(d = new Date()) {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function hashSeed(text) {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function readDailyBests() {
  try { return JSON.parse(localStorage.getItem(DAILY_KEY) || '{}') || {}; } catch { return {}; }
}

function dailyBest(key) {
  return Number(readDailyBests()[key]) || 0;
}

function recordDailyBest(key, score) {
  const all = readDailyBests();
  if (score > (Number(all[key]) || 0)) {
    all[key] = score;
    try { localStorage.setItem(DAILY_KEY, JSON.stringify(all)); } catch { /* ignore */ }
  }
}

function loadSaveMeta() {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return null;
    const data = JSON.parse(raw);
    if (!data || data.v !== 1) return null;
    const f = data.floor;
    if (!f || !Number.isFinite(f.cols) || !Number.isFinite(f.rows) ||
        !Number.isInteger(f.cols) || !Number.isInteger(f.rows) || f.cols < 1 || f.rows < 1) return null;
    if (!Array.isArray(f.grid) || f.grid.length < f.rows || !Array.isArray(f.grid[0]) || f.grid[0].length < f.cols) return null;
    if (f.grid.some((row) => !Array.isArray(row) || row.length < f.cols)) return null;
    if (!Array.isArray(f.relics) || !f.stairs || !f.start || !Array.isArray(f.decor)) return null;
    if (!data.player || !Number.isFinite(data.player.x) || !Number.isFinite(data.player.y)) return null;
    if (!Number.isFinite(f.stairs.x) || !Number.isFinite(f.stairs.y) ||
        !Number.isFinite(f.start.x) || !Number.isFinite(f.start.y)) return null;
    if (f.relics.some((r) => !r || !Number.isFinite(r.x) || !Number.isFinite(r.y))) return null;
    return data;
  } catch { return null; }
}

function clearSave() {
  try { localStorage.removeItem(SAVE_KEY); } catch { /* ignore */ }
  s.savedRun = null;
}

let lastSave = 0;
function saveRun(force = false) {
  if (s.mode !== 'run' || !s.floor) return;
  const now = performance.now();
  if (!force && now - lastSave < SAVE_EVERY) return;
  lastSave = now;
  const data = {
    v: 1,
    floor: s.floor,
    player: s.player,
    light: s.light,
    dim: s.dim,
    moths: s.moths,
    wicks: s.wicks,
    maxWicks: s.maxWicks,
    stepDist: s.stepDist,
    steps: s.steps,
    walkPhase: s.walkPhase,
    moving: s.moving,
    flares: s.flares,
    flareCd: s.flareCd,
    relics: s.relics,
    score: s.score,
    hurt: s.hurt,
    shake: s.shake,
    fade: s.fade,
    seed: s.seed,
    daily: s.daily
  };
  try { localStorage.setItem(SAVE_KEY, JSON.stringify(data)); } catch { /* ignore */ }
}

function updateTitleUI() {
  const saved = loadSaveMeta();
  s.savedRun = saved;
  if (continueBtn) {
    continueBtn.hidden = !saved;
    if (saved) continueBtn.textContent = `CONTINUE — FLOOR ${saved.floor.depth}${saved.daily ? ' · DAILY' : ''}`;
  }
  if (dailyBtn) {
    const key = dayKey();
    const best = dailyBest(key);
    dailyBtn.textContent = `DAILY ${key}${best ? ` · BEST ${best}` : ''}`;
  }
}

function startRun({ seed = newSeed(), daily = null } = {}) {
  s.seed = seed >>> 0;
  s.daily = daily;
  s.dailyBest = daily ? dailyBest(daily) : 0;
  s.mode = 'run';
  s.score = 0;
  s.relics = 0;
  s.wicks = s.maxWicks;
  s.hurt = 0;
  setPaused(false);
  s.fade = 1;
  s.light = LIGHT_BRIGHT;
  clearSave();
  buildFloor(1);
  saveRun(true);
  updateTitleUI();
  sfx('start');
}

function endRun() {
  s.mode = 'end';
  if (s.score > s.best) {
    s.best = s.score;
    try { localStorage.setItem(BEST_KEY, String(s.best)); } catch { /* ignore */ }
  }
  if (s.daily) {
    recordDailyBest(s.daily, s.score);
    s.dailyBest = dailyBest(s.daily);
  }
  clearSave();
  updateTitleUI();
}

function descend() {
  s.fade = 1;
  s.score += 500;
  s.light = LIGHT_BRIGHT;
  buildFloor(s.floor.depth + 1);
  saveRun(true);
  sfx('descend');
  showFollow(s.floor.depth);
}

function continueRun() {
  const data = loadSaveMeta();
  if (!data) return;
  Object.assign(s, data);
  repairFloor(s.floor);
  if (solidAt(s.floor, s.player.x, s.player.y)) {
    s.player.x = s.floor.start.x;
    s.player.y = s.floor.start.y;
  }
  s.mode = 'run';
  s.paused = false;
  s.dailyBest = s.daily ? dailyBest(s.daily) : 0;
  s.cover = new URLSearchParams(location.search).has('cover');
  s.keys = new Set();
  s.aim = { x: 0, y: 0, on: false };
  s.shots = [];
  s.flashes = [];
  s.particles = [];
  s.player.vx = 0;
  s.player.vy = 0;
  s.fade = 0;
  s.hurt = 0;
  s.shake = 0;
  s.flareCd = 0;
  s.mothRng = rngFrom((s.seed ^ Math.imul(s.floor.depth, 2654435761)) >>> 0);
  s.cam.x = s.player.x - view.w / 2;
  s.cam.y = s.player.y - view.h / 2;
  setPaused(false);
  syncHud();
  updateTitleUI();
  initAudio();
  resumeAudio();
  startMusic();
  sfx('start');
}

function startDaily() {
  const key = dayKey();
  startRun({ seed: hashSeed(key), daily: key });
}

function damage() {
  s.wicks -= 1;
  s.hurt = 1.4;
  s.shake = 0.9;
  sfx('hurt');
  s.particles.push({ x: s.player.x, y: s.player.y, vx: 0, vy: 0, life: 1, size: 30, color: '#ff6f5e', ring: true });
  burst(s.player.x, s.player.y, '#ff9b86', 14, 2.4);
  for (const m of s.moths) {
    const dx = m.x - s.player.x;
    const dy = m.y - s.player.y;
    const d = Math.hypot(dx, dy) || 1;
    m.vx += (dx / d) * 2.6;
    m.vy += (dy / d) * 2.6;
  }
  saveRun(true);
  if (s.wicks <= 0) endRun();
}

function axis() {
  let x = 0;
  let y = 0;
  if (s.keys.has('KeyA') || s.keys.has('ArrowLeft')) x -= 1;
  if (s.keys.has('KeyD') || s.keys.has('ArrowRight')) x += 1;
  if (s.keys.has('KeyW') || s.keys.has('ArrowUp')) y -= 1;
  if (s.keys.has('KeyS') || s.keys.has('ArrowDown')) y += 1;
  if (x || y) {
    const len = Math.hypot(x, y);
    x /= len;
    y /= len;
  } else if (Math.hypot(move.x, move.y) > 0) {
    x = move.x;
    y = move.y;
  }
  return { x, y };
}

function update(dt) {
  s.dim = held.dim || s.keys.has('Space');
  const scale = Math.max(0.72, Math.min(1.1, Math.min(view.w, view.h * 1.35) / 900));
  const target = (s.dim ? LIGHT_DIM : LIGHT_BRIGHT) * scale;
  s.light += (target - s.light) * Math.min(1, 0.14 * dt);

  if (s.mode !== 'run') {
    s.hurt = Math.max(0, s.hurt - 0.02 * dt);
    s.shake = Math.max(0, s.shake - 0.04 * dt);
    s.fade = Math.max(0, s.fade - 0.04 * dt);
    return;
  }

  const a = axis();
  const accel = s.dim ? 0.14 : 0.34;
  s.player.vx += a.x * accel * dt;
  s.player.vy += a.y * accel * dt;
  const drag = Math.pow(0.87, dt);
  s.player.vx *= drag;
  s.player.vy *= drag;
  const cap = s.dim ? 1.7 : 3.3;
  const sp = Math.hypot(s.player.vx, s.player.vy);
  if (sp > cap) {
    s.player.vx = (s.player.vx / sp) * cap;
    s.player.vy = (s.player.vy / sp) * cap;
  }
  const before = { x: s.player.x, y: s.player.y };
  moveWithWalls(s.floor, s.player, s.player.vx * dt, s.player.vy * dt, PLAYER_R);
  const travelled = Math.hypot(s.player.x - before.x, s.player.y - before.y);
  s.stepDist += travelled;
  s.walkPhase += travelled / 34;
  s.moving = travelled > 0.6;
  if (s.stepDist > 34) {
    s.stepDist = 0;
    stepSound(Math.min(1, 0.55 + sp / 3.3));
    s.steps += 1;
    burst(s.player.x, s.player.y + 10, 'rgba(160,170,200,0.45)', 2, 0.5);
  }
  if (sp > 0.2) s.player.face = Math.atan2(s.player.vy, s.player.vx);

  for (const r of s.floor.relics) {
    if (r.taken) continue;
    if (Math.hypot(r.x - s.player.x, r.y - s.player.y) < 26) {
      r.taken = true;
      s.score += 100;
      s.relics += 1;
      saveRun(true);
      sfx('relic');
      burst(r.x, r.y, '#ffd39a', 18, 2.2);
      s.particles.push({ x: r.x, y: r.y, vx: 0, vy: 0, life: 1, size: 22, color: '#ffb454', ring: true });
      if (s.floor.relics.every((q) => q.taken) && !s.floor.stairs.open) {
        s.floor.stairs.open = true;
        sfx('open');
      }
    }
  }

  if (s.floor.stairs.open && Math.hypot(s.floor.stairs.x - s.player.x, s.floor.stairs.y - s.player.y) < 30) {
    descend();
  }

  for (const m of s.moths) {
    const dx = s.player.x - m.x;
    const dy = s.player.y - m.y;
    const d = Math.hypot(dx, dy) || 1;
    if (m.stun > 0) {
      m.stun -= dt / 60;
      m.vx *= Math.pow(0.94, dt);
      m.vy *= Math.pow(0.94, dt);
      m.x += m.vx * dt;
      m.y += m.vy * dt;
      if (Math.hypot(m.vx, m.vy) > 0.05) m.angle = Math.atan2(m.vy, m.vx);
      continue;
    }
    const drawn = !s.dim && d < s.light * 1.75;
    if (drawn) {
      m.vx += (dx / d) * 0.075 * dt;
      m.vy += (dy / d) * 0.075 * dt;
    } else {
      m.wander += (Math.random() - 0.5) * 0.35 * dt;
      m.vx += Math.cos(m.wander) * 0.03 * dt;
      m.vy += Math.sin(m.wander) * 0.03 * dt;
    }
    m.vx *= Math.pow(0.96, dt);
    m.vy *= Math.pow(0.96, dt);
    const msp = Math.hypot(m.vx, m.vy);
    const mcap = drawn ? 1.55 : 0.6;
    if (msp > mcap) {
      m.vx = (m.vx / msp) * mcap;
      m.vy = (m.vy / msp) * mcap;
    }
    const nx = m.x + m.vx * dt;
    const ny = m.y + m.vy * dt;
    if (!solidAt(s.floor, nx, m.y)) m.x = nx;
    else m.vx *= -0.6;
    if (!solidAt(s.floor, m.x, ny)) m.y = ny;
    else m.vy *= -0.6;
    if (msp > 0.05) m.angle = Math.atan2(m.vy, m.vx);
    if (d < 17 && s.hurt <= 0) damage();
  }

  const nearest = s.moths.reduce((best, m) => Math.min(best, Math.hypot(m.x - s.player.x, m.y - s.player.y)), 1e9);
  setHiss(Math.max(0, (320 - nearest) / 320) * (s.dim ? 0.35 : 0.55));
  setDrone(0.09 + (s.dim ? 0.05 : 0));

  s.hurt = Math.max(0, s.hurt - 0.02 * dt);
  s.shake = Math.max(0, s.shake - 0.04 * dt);
  s.fade = Math.max(0, s.fade - 0.035 * dt);
  s.flareCd = Math.max(0, s.flareCd - dt / 60);
  for (const sh of s.shots) sh.life -= (dt / 60) / 0.45;
  s.shots = s.shots.filter((sh) => sh.life > 0);
  for (const f of s.flashes) f.t -= (dt / 60) / 0.5;
  s.flashes = s.flashes.filter((f) => f.t > 0);

  for (const p of s.particles) {
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vx *= Math.pow(0.94, dt);
    p.vy *= Math.pow(0.94, dt);
    p.life -= 0.02 * dt;
  }
  s.particles = s.particles.filter((p) => p.life > 0);

  const halfW = view.w / 2;
  const halfH = view.h / 2;
  s.cam.x = s.floor.width <= view.w ? (s.floor.width - view.w) / 2 : Math.max(0, Math.min(s.floor.width - view.w, s.player.x - halfW));
  s.cam.y = s.floor.height <= view.h ? (s.floor.height - view.h) / 2 : Math.max(0, Math.min(s.floor.height - view.h, s.player.y - halfH));
}

let last = performance.now();
function loop(now) {
  const dt = (s.paused || followOpen || settingsOpen) ? 0 : Math.min(2.4, (now - last) / 16.6667);
  last = now;
  resize(canvas, ctx);
  if (dt > 0) update(dt);
  tickMusic();
  setMusicState({ dim: s.dim, depth: s.floor.depth, playing: !s.paused });
  const running = s.mode === 'run';
  document.body.classList.toggle('run', running);
  document.body.classList.toggle('title', s.mode === 'title');
  document.body.classList.toggle('end', s.mode === 'end');
  if (running && !s.paused && !settingsOpen) saveRun();
  render(ctx, s, now);
  requestAnimationFrame(loop);
}

addEventListener('keydown', (e) => {
  if (followOpen) {
    if (e.code === 'Enter' || e.code === 'Escape' || e.code === 'Space' || e.code === 'KeyX') {
      e.preventDefault();
      hideFollow();
    }
    return;
  }
  if (settingsOpen) {
    if (e.code === 'Escape' || e.code === 'KeyO') {
      e.preventDefault();
      closeSettings();
    }
    return;
  }
  if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) e.preventDefault();
  initAudio();
  resumeAudio();
  s.keys.add(e.code);
  if (e.repeat) return;
  if (e.code === 'KeyO') {
    e.preventDefault();
    toggleSettings();
    return;
  }
  if (e.code === 'KeyD' && (s.mode === 'title' || s.mode === 'end')) {
    e.preventDefault();
    startDaily();
    return;
  }
  if (e.code === 'Enter') {
    if (s.mode === 'title' || s.mode === 'end') startRun();
    return;
  }
  if (e.code === 'KeyE') {
    const px = s.player.x - s.cam.x;
    const py = s.player.y - s.cam.y;
    if (s.aim.on) fire(s.aim.x - px, s.aim.y - py);
    else fire(Math.cos(s.player.face), Math.sin(s.player.face));
    return;
  }
  if (e.code === 'KeyV') { toggleMute(); syncHud(); return; }
  if (e.code === 'KeyF') { toggleFullscreen(); return; }
  if (e.code === 'Escape') {
    if (s.mode === 'run') setPaused(!s.paused);
    return;
  }
});
addEventListener('keyup', (e) => s.keys.delete(e.code));

function toggleFullscreen() {
  // The Android app already owns the window, so let its native host rotate the
  // screen instead of asking the WebView for a fullscreen it cannot provide.
  if (window.LanternwellNative?.toggleFullscreen) {
    window.LanternwellNative.toggleFullscreen();
    syncHud();
    return;
  }
  if (document.fullscreenElement) {
    screen.orientation?.unlock?.();
    document.exitFullscreen?.();
    syncHud();
    return;
  }
  const request = document.documentElement.requestFullscreen?.({ navigationUI: 'hide' });
  if (!request) return;
  Promise.resolve(request)
    .then(() => {
      const lock = screen.orientation?.lock?.('landscape');
      lock?.catch?.(() => {});
    })
    .catch(() => {});
}

canvas.addEventListener('pointermove', (e) => {
  if (e.pointerType && e.pointerType !== 'mouse') return;
  const r = canvas.getBoundingClientRect();
  s.aim.x = e.clientX - r.left;
  s.aim.y = e.clientY - r.top;
  s.aim.on = true;
});

installInput(canvas, {
  onStart: () => {
    initAudio();
    resumeAudio();
    startMusic();
    if (s.mode === 'title' || s.mode === 'end') startRun();
  },
  onMute: () => { toggleMute(); syncHud(); },
  onPause: () => {
    if (s.mode === 'run') setPaused(!s.paused);
  },
  onFull: toggleFullscreen,
  onSettings: toggleSettings,
  onTap: (x, y) => {
    initAudio();
    resumeAudio();
    startMusic();
    if (followOpen) { hideFollow(); return; }
    if (s.mode === 'title' || s.mode === 'end') startRun();
    else if (!s.paused && x != null) fire(x - (s.player.x - s.cam.x), y - (s.player.y - s.cam.y));
  }
});

if (new URLSearchParams(location.search).has('debug')) {
  window.__lw = {
    s, startRun, startDaily, continueRun, descend, damage, spawnMoth, hideFollow,
    makeFloor, repairFloor,
    audioState, setHiss, getVolumes, setMusicVolume, setSfxVolume, setMothVolume,
    saveRun, loadSaveMeta, updateTitleUI, dayKey, openSettings, closeSettings, toggleSettings
  };
}

document.body.classList.toggle('cover', s.cover);
addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'hidden') saveRun(true);
});
addEventListener('pagehide', () => saveRun(true));
addEventListener('beforeunload', () => saveRun(true));

buildFloor(1);
s.cam.x = s.player.x - view.w / 2;
s.cam.y = s.player.y - view.h / 2;
resize(canvas, ctx);
syncHud();
syncSettingsUI();
updateTitleUI();
setInterval(updateTitleUI, 30000);
requestAnimationFrame(loop);
