// The well: stone, one lantern, and whatever the lantern wakes up.
import { view, isCompact } from './view.js?v=1.0';
import { TILE } from './world.js?v=1.0';
import { drawSprite, SPRITE } from './sprite.js?v=1.0';

export const UI = {
  ink: '#f4e9d2',
  dim: '#8d8168',
  amber: '#ffb454',
  amberSoft: '#ffd39a',
  blood: '#ff6f5e',
  stone: '#2b3854',
  stoneAlt: '#33415f',
  wall: '#0b1017',
  wallTop: '#50679a'
};

const NAME = 'LANTERNWEL' + 'L';

const hash = (x, y) => {
  let h = Math.imul(x, 374761393) + Math.imul(y, 668265263);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967295;
};

function text(ctx, str, x, y, size, color, weight = '600', align = 'left') {
  ctx.font = `${weight} ${size}px ui-monospace, Menlo, Consolas, monospace`;
  ctx.fillStyle = color;
  ctx.textAlign = align;
  ctx.fillText(str, x, y);
}

function drawTiles(ctx, s, cam) {
  const floor = s.floor;
  const c0 = Math.max(0, Math.floor(cam.x / TILE) - 1);
  const r0 = Math.max(0, Math.floor(cam.y / TILE) - 1);
  const c1 = Math.min(floor.cols - 1, Math.ceil((cam.x + view.w) / TILE) + 1);
  const r1 = Math.min(floor.rows - 1, Math.ceil((cam.y + view.h) / TILE) + 1);

  for (let ry = r0; ry <= r1; ry++) {
    for (let cx = c0; cx <= c1; cx++) {
      const x = cx * TILE - cam.x;
      const y = ry * TILE - cam.y;
      const n = hash(cx, ry);
      if (floor.grid[ry][cx] === 1) {
        ctx.fillStyle = UI.wall;
        ctx.fillRect(x, y, TILE + 1, TILE + 1);
        if (ry > 0 && floor.grid[ry - 1][cx] === 0) {
          ctx.fillStyle = UI.wallTop;
          ctx.fillRect(x, y, TILE + 1, 5);
          ctx.fillStyle = 'rgba(0,0,0,0.25)';
          ctx.fillRect(x, y + 5, TILE + 1, 3);
        }
        if (n > 0.72) {
          ctx.fillStyle = 'rgba(140,165,210,0.07)';
          ctx.fillRect(x + 6 + n * 34, y + 12 + n * 30, 10, 6);
        }
      } else {
        ctx.fillStyle = n > 0.9 ? UI.stoneAlt : UI.stone;
        ctx.fillRect(x, y, TILE + 1, TILE + 1);
        ctx.fillStyle = 'rgba(0,0,0,0.22)';
        ctx.fillRect(x, y + TILE - 1, TILE + 1, 1);
        ctx.fillRect(x + TILE - 1, y, 1, TILE);
        if (n > 0.55) {
          ctx.fillStyle = 'rgba(160,180,220,0.20)';
          ctx.fillRect(x + 8 + n * 30, y + 12 + n * 24, 4, 3);
          if (n > 0.78) ctx.fillRect(x + 16 + n * 22, y + 26 + n * 16, 3, 2);
        }
        if (n < 0.045) {
          ctx.strokeStyle = 'rgba(120,150,190,0.16)';
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.moveTo(x + 14, y + 40);
          ctx.lineTo(x + 24, y + 30);
          ctx.lineTo(x + 20, y + 20);
          ctx.stroke();
        }
      }
    }
  }
}

function drawDecor(ctx, s, cam) {
  for (const d of s.floor.decor) {
    const x = d.x - cam.x;
    const y = d.y - cam.y;
    if (x < -40 || y < -40 || x > view.w + 40 || y > view.h + 40) continue;
    if (d.type === 'mushroom') {
      const glow = ctx.createRadialGradient(x, y, 0, x, y, 26);
      glow.addColorStop(0, 'rgba(120,230,210,0.20)');
      glow.addColorStop(1, 'rgba(120,230,210,0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(x, y, 26, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(190,240,235,0.55)';
      ctx.fillRect(x - 1, y - 2, 2, 7);
      ctx.fillStyle = 'rgba(120,230,210,0.85)';
      ctx.beginPath();
      ctx.ellipse(x, y - 3, 5, 3, 0, 0, Math.PI * 2);
      ctx.fill();
    } else if (d.type === 'rubble') {
      ctx.fillStyle = 'rgba(90,105,130,0.5)';
      for (let i = 0; i < 4; i++) {
        const a = d.seed * 6 + i * 1.7;
        ctx.fillRect(x + Math.cos(a) * (4 + i * 3), y + Math.sin(a) * (3 + i * 2), 4 - i * 0.4, 3);
      }
    } else {
      ctx.fillStyle = 'rgba(30,48,72,0.55)';
      ctx.beginPath();
      ctx.ellipse(x, y, 16 + d.seed * 8, 7 + d.seed * 4, d.seed, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(140,190,240,0.10)';
      ctx.beginPath();
      ctx.ellipse(x - 3, y - 2, 7, 3, d.seed, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

function drawRelics(ctx, s, now) {
  for (const r of s.floor.relics) {
    if (r.taken) continue;
    const x = r.x - s.cam.x;
    const y = r.y - s.cam.y;
    const pulse = 0.6 + 0.4 * Math.sin(now * 0.004 + r.x * 0.01);
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(Math.sin(now * 0.001 + r.y) * 0.15);
    ctx.shadowColor = UI.amber;
    ctx.shadowBlur = 18 * pulse;
    ctx.fillStyle = UI.amberSoft;
    ctx.beginPath();
    ctx.moveTo(0, -11);
    ctx.lineTo(8, 0);
    ctx.lineTo(0, 11);
    ctx.lineTo(-8, 0);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }
}

function drawStairs(ctx, s, now) {
  const st = s.floor.stairs;
  const x = st.x - s.cam.x;
  const y = st.y - s.cam.y;
  ctx.save();
  ctx.translate(x, y);
  ctx.strokeStyle = st.open ? UI.amber : 'rgba(140,150,175,0.35)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(0, 0, 22, 0, Math.PI * 2);
  ctx.stroke();
  ctx.lineWidth = 2;
  const spin = now * (st.open ? 0.0012 : 0.0003);
  for (let i = 0; i < 3; i++) {
    ctx.beginPath();
    ctx.arc(0, 0, 13 - i * 4, spin + i, spin + i + 1.6);
    ctx.stroke();
  }
  if (st.open) {
    const g = ctx.createRadialGradient(0, 0, 0, 0, 0, 46);
    g.addColorStop(0, 'rgba(255,180,84,0.22)');
    g.addColorStop(1, 'rgba(255,180,84,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(0, 0, 46, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawMoths(ctx, s, now) {
  for (const m of s.moths) {
    const x = m.x - s.cam.x;
    const y = m.y - s.cam.y;
    const flap = Math.abs(Math.sin(now * 0.018 + m.phase));
    const spread = 0.55 + 0.45 * flap;

    ctx.save();
    ctx.translate(x, y);
    ctx.scale(0.92, 0.92);

    const halo = ctx.createRadialGradient(0, 0, 0, 0, 0, 17);
    halo.addColorStop(0, 'rgba(190,215,255,0.18)');
    halo.addColorStop(1, 'rgba(190,215,255,0)');
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(0, 0, 17, 0, Math.PI * 2);
    ctx.fill();

    ctx.rotate(m.angle + Math.PI / 2);

    for (const side of [-1, 1]) {
      ctx.save();
      ctx.scale(side * spread, 1);
      ctx.fillStyle = 'rgba(216,233,255,0.94)';
      ctx.beginPath();
      ctx.moveTo(0, -2);
      ctx.bezierCurveTo(7, -13, 15, -10, 13, -2);
      ctx.bezierCurveTo(12, 4, 6, 4, 0, 1);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = 'rgba(120,152,205,0.45)';
      ctx.lineWidth = 0.9;
      ctx.stroke();
      ctx.fillStyle = 'rgba(158,184,224,0.8)';
      ctx.beginPath();
      ctx.moveTo(0, 1);
      ctx.bezierCurveTo(6, 4, 11, 8, 8, 12);
      ctx.bezierCurveTo(4, 13, 0, 7, 0, 3);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }

    ctx.fillStyle = '#0d131e';
    ctx.beginPath();
    ctx.ellipse(0, 0.5, 2.6, 6.6, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = 'rgba(222,236,255,0.85)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(-1.3, -5.6);
    ctx.quadraticCurveTo(-4, -10.5, -6.2, -13);
    ctx.moveTo(1.3, -5.6);
    ctx.quadraticCurveTo(4, -10.5, 6.2, -13);
    ctx.stroke();

    ctx.restore();
  }
}

function drawParticles(ctx, s) {
  for (const p of s.particles) {
    const x = p.x - s.cam.x;
    const y = p.y - s.cam.y;
    ctx.globalAlpha = Math.max(0, Math.min(1, p.life));
    ctx.fillStyle = p.color;
    if (p.ring) {
      ctx.strokeStyle = p.color;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(x, y, p.size * (1.6 - p.life), 0, Math.PI * 2);
      ctx.stroke();
    } else {
      ctx.fillRect(x, y, p.size, p.size);
    }
  }
  ctx.globalAlpha = 1;
}

function drawHeroAt(ctx, x, y, scale, now, opts = {}) {
  const k = scale / 2.8;
  const flicker = opts.flicker ?? (0.75 + 0.25 * Math.sin(now * 0.02) * Math.sin(now * 0.0071));
  const bob = opts.bob ?? 0;
  const frame = opts.frame ?? 0;
  const swing = opts.swing ?? 0;

  ctx.save();
  ctx.translate(x, y);
  if (opts.alpha != null) ctx.globalAlpha = opts.alpha;

  if (opts.shadow !== false) {
    ctx.fillStyle = 'rgba(4,6,12,0.5)';
    ctx.beginPath();
    ctx.ellipse(0, 8 * k, 13 * k, 8 * k, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.save();
  ctx.translate(0, bob);
  drawSprite(ctx, frame, scale, SPRITE);
  ctx.restore();

  if (opts.lantern === false) {
    ctx.restore();
    return;
  }

  const lx = (19 + swing) * k;
  const ly = 12 * k;

  ctx.save();
  ctx.shadowColor = UI.amber;
  ctx.shadowBlur = 34 * flicker * k;
  ctx.beginPath();
  ctx.arc(lx, ly - 6.5 * k, 3 * k, Math.PI * 1.05, Math.PI * 1.95);
  ctx.strokeStyle = 'rgba(255,196,120,0.85)';
  ctx.lineWidth = 1.3 * k;
  ctx.stroke();
  ctx.fillStyle = '#3d2a16';
  ctx.beginPath();
  ctx.arc(lx, ly, 5.6 * k, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,196,120,0.95)';
  ctx.lineWidth = 1.6 * k;
  ctx.stroke();
  ctx.fillStyle = UI.amberSoft;
  ctx.beginPath();
  ctx.arc(lx, ly, 3.5 * flicker * k, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  ctx.restore();
}

function drawPlayer(ctx, s, now) {
  const p = s.player;
  const bob = s.moving ? Math.sin(s.walkPhase * Math.PI) * 1.6 : Math.sin(now * 0.003) * 0.7;
  const frame = s.moving ? (Math.floor(s.walkPhase * 2) % 2 ? 1 : 2) : 0;
  const swing = s.moving ? Math.sin(s.walkPhase * Math.PI) * 2 : 0;
  const alpha = s.hurt > 0 && Math.floor(s.hurt * 20) % 2 === 0 ? 0.5 : 1;
  drawHeroAt(ctx, p.x - s.cam.x, p.y - s.cam.y, 2.8, now, { bob, frame, swing, alpha });
}

function drawLight(ctx, s, now) {
  const p = s.player;
  const px = p.x - s.cam.x;
  const py = p.y - s.cam.y;
  const r = s.light * (0.97 + 0.03 * Math.sin(now * 0.011));

  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const wide = ctx.createRadialGradient(px, py, 0, px, py, r * 1.25);
  wide.addColorStop(0, 'rgba(255,186,110,0.16)');
  wide.addColorStop(0.5, 'rgba(255,160,80,0.07)');
  wide.addColorStop(1, 'rgba(255,140,60,0)');
  ctx.fillStyle = wide;
  ctx.fillRect(px - r * 1.3, py - r * 1.3, r * 2.6, r * 2.6);
  const core = ctx.createRadialGradient(px, py, 0, px, py, r * 0.55);
  core.addColorStop(0, 'rgba(255,224,170,0.38)');
  core.addColorStop(0.6, 'rgba(255,190,120,0.14)');
  core.addColorStop(1, 'rgba(255,170,90,0)');
  ctx.fillStyle = core;
  ctx.fillRect(px - r * 0.6, py - r * 0.6, r * 1.2, r * 1.2);
  ctx.restore();

  const dark = ctx.createRadialGradient(px, py, r * 0.18, px, py, r * 1.05);
  dark.addColorStop(0, 'rgba(4,5,9,0)');
  dark.addColorStop(0.52, 'rgba(4,5,9,0.03)');
  dark.addColorStop(0.82, 'rgba(4,5,9,0.62)');
  dark.addColorStop(0.95, 'rgba(4,5,9,0.94)');
  dark.addColorStop(1, 'rgba(4,5,9,1)');
  ctx.fillStyle = dark;
  ctx.fillRect(0, 0, view.w, view.h);

  // Relics and open stairs read as faint points in the dark, so there is always a pull.
  for (const rel of s.floor.relics) {
    if (rel.taken) continue;
    const dx = rel.x - p.x;
    const dy = rel.y - p.y;
    if (Math.hypot(dx, dy) < r * 0.9) continue;
    ctx.fillStyle = 'rgba(255,180,84,0.34)';
    ctx.beginPath();
    ctx.arc(rel.x - s.cam.x, rel.y - s.cam.y, 2.6, 0, Math.PI * 2);
    ctx.fill();
  }
  if (s.floor.stairs.open) {
    const st = s.floor.stairs;
    if (Math.hypot(st.x - p.x, st.y - p.y) > r * 0.9) {
      ctx.fillStyle = 'rgba(255,180,84,0.22)';
      ctx.beginPath();
      ctx.arc(st.x - s.cam.x, st.y - s.cam.y, 3.2, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

function wicks(ctx, s, x, y) {
  for (let i = 0; i < s.maxWicks; i++) {
    ctx.beginPath();
    ctx.arc(x + i * 18, y, 5, 0, Math.PI * 2);
    ctx.fillStyle = i < s.wicks ? UI.amber : 'rgba(255,180,84,0.18)';
    ctx.fill();
  }
}

function drawShots(ctx, s) {
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.lineCap = 'round';
  for (const sh of s.shots) {
    const a = Math.max(0, Math.min(1, sh.life));
    ctx.strokeStyle = `rgba(255,226,170,${0.9 * a})`;
    ctx.lineWidth = 1.5 + 4 * a;
    ctx.beginPath();
    ctx.moveTo(sh.x0 - s.cam.x, sh.y0 - s.cam.y);
    ctx.lineTo(sh.x1 - s.cam.x, sh.y1 - s.cam.y);
    ctx.stroke();
    ctx.strokeStyle = `rgba(255,255,255,${0.5 * a})`;
    ctx.lineWidth = 1 + a;
    ctx.beginPath();
    ctx.moveTo(sh.x0 - s.cam.x, sh.y0 - s.cam.y);
    ctx.lineTo(sh.x1 - s.cam.x, sh.y1 - s.cam.y);
    ctx.stroke();
  }
  for (const f of s.flashes) {
    const x = f.x - s.cam.x;
    const y = f.y - s.cam.y;
    const r = 26 + (1 - f.t) * 64;
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, `rgba(255,236,190,${0.55 * f.t})`);
    g.addColorStop(0.5, `rgba(255,180,90,${0.18 * f.t})`);
    g.addColorStop(1, 'rgba(255,160,70,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawAim(ctx, s) {
  if (!s.aim.on || document.body.classList.contains('touch')) return;
  const { x, y } = s.aim;
  ctx.save();
  ctx.strokeStyle = 'rgba(255,190,110,0.65)';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.arc(x, y, 9, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(x - 16, y);
  ctx.lineTo(x - 4, y);
  ctx.moveTo(x + 4, y);
  ctx.lineTo(x + 16, y);
  ctx.moveTo(x, y - 16);
  ctx.lineTo(x, y - 4);
  ctx.moveTo(x, y + 4);
  ctx.lineTo(x, y + 16);
  ctx.stroke();
  ctx.restore();
}

function drawHUD(ctx, s) {
  const narrow = isCompact();
  const pad = narrow ? 14 : 22;
  text(ctx, `DEPTH ${s.floor.depth}`, pad, pad + 16, narrow ? 12 : 14, UI.dim, '700');
  wicks(ctx, s, pad + 4, pad + 34);
  const taken = s.floor.relics.filter((r) => r.taken).length;
  text(ctx, `RELICS ${taken}/3`, pad, pad + (narrow ? 62 : 66), narrow ? 11 : 13, taken === 3 ? UI.amber : UI.dim, '700');

  text(ctx, 'FLARE', pad, pad + (narrow ? 88 : 92), narrow ? 11 : 13, s.flares ? UI.dim : 'rgba(255,111,94,0.7)', '700');
  for (let i = 0; i < 3; i++) {
    const fx = pad + (narrow ? 52 : 58) + i * 16;
    const fy = pad + (narrow ? 84 : 88);
    ctx.save();
    ctx.translate(fx, fy);
    ctx.rotate(Math.PI / 4);
    ctx.fillStyle = i < s.flares ? UI.amberSoft : 'rgba(255,180,84,0.16)';
    ctx.fillRect(-4, -4, 8, 8);
    ctx.restore();
  }

  text(ctx, String(s.score).padStart(4, '0'), view.w - pad, pad + 30, narrow ? 26 : 34, UI.ink, '700', 'right');
  text(ctx, `BEST ${String(s.best).padStart(4, '0')}`, view.w - pad, pad + (narrow ? 50 : 56), 10, UI.dim, '600', 'right');

  if (s.dim) {
    text(ctx, 'DIM', view.w / 2, pad + 18, 12, UI.amber, '700', 'center');
  }
  if (!narrow && !document.body.classList.contains('touch')) {
    text(ctx, 'WASD move  ·  SPACE dim  ·  V mute  ·  F fullscreen  ·  O audio  ·  ESC pause',
      view.w / 2, view.h - 16, 11, 'rgba(141,129,104,0.75)', '500', 'center');
  }
}

function overlay(ctx, alpha) {
  ctx.fillStyle = `rgba(3,4,8,${alpha})`;
  ctx.fillRect(0, 0, view.w, view.h);
}

export function renderTitle(ctx, s) {
  const W = view.w;
  const H = view.h;
  const narrow = isCompact();
  const now = performance.now();
  const t = now * 0.001;
  // A flame that breathes: two slow sines for the body, a fast one for the lick.
  const flick = 0.84 + 0.16 * Math.sin(t * 11.3) * Math.sin(t * 4.1) + 0.05 * Math.sin(t * 27.7);
  const sway = Math.sin(t * 3.3) * 0.9 + Math.sin(t * 7.9) * 0.35;
  overlay(ctx, 0.88);
  const cx = W / 2;
  const top = Math.max(96, H * 0.24);
  const ls = narrow ? 1.3 : 1.2;
  const ly = top - (narrow ? 58 : 76);
  const haloR = (narrow ? 46 : 64) * ls * (0.94 + 0.08 * flick);
  const halo = ctx.createRadialGradient(cx, ly, 0, cx, ly, haloR);
  halo.addColorStop(0, `rgba(255,180,84,${(0.24 + 0.12 * flick).toFixed(3)})`);
  halo.addColorStop(1, 'rgba(255,180,84,0)');
  ctx.fillStyle = halo;
  ctx.beginPath();
  ctx.arc(cx, ly, haloR, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = UI.amber;
  ctx.lineWidth = 2 * ls;
  ctx.beginPath();
  ctx.arc(cx, ly - 17 * ls, 6 * ls, Math.PI, 0);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(cx - 10 * ls, ly - 12 * ls);
  ctx.lineTo(cx + 10 * ls, ly - 12 * ls);
  ctx.lineTo(cx + 12 * ls, ly + 14 * ls);
  ctx.lineTo(cx - 12 * ls, ly + 14 * ls);
  ctx.closePath();
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(cx - 14 * ls, ly + 18 * ls);
  ctx.lineTo(cx + 14 * ls, ly + 18 * ls);
  ctx.stroke();
  // A teardrop, not a ball: the tip leans with the sway, the body breathes.
  const fh = 10.2 * ls * (0.8 + 0.36 * flick);
  const fw = 4.0 * ls * (0.88 + 0.18 * Math.sin(t * 5.1));
  const fx = cx + sway * 0.45 * ls;
  const fy = ly + 5 * ls;
  const tipX = fx + sway * 1.7 * ls;
  const bloom = ctx.createRadialGradient(fx, fy - fh * 0.45, 0, fx, fy - fh * 0.45, 15 * (0.82 + 0.3 * flick));
  bloom.addColorStop(0, 'rgba(255,192,110,0.34)');
  bloom.addColorStop(1, 'rgba(255,150,60,0)');
  ctx.fillStyle = bloom;
  ctx.beginPath();
  ctx.arc(fx, fy - fh * 0.45, 15 * (0.82 + 0.3 * flick), 0, Math.PI * 2);
  ctx.fill();

  const flame = ctx.createLinearGradient(fx, fy - fh, fx, fy);
  flame.addColorStop(0, 'rgba(255,150,48,0.5)');
  flame.addColorStop(0.45, 'rgba(255,206,116,0.92)');
  flame.addColorStop(1, 'rgba(255,250,226,1)');
  ctx.fillStyle = flame;
  ctx.beginPath();
  ctx.moveTo(tipX, fy - fh);
  ctx.bezierCurveTo(fx + fw, fy - fh * 0.52, fx + fw * 1.05, fy - fh * 0.04, fx, fy);
  ctx.bezierCurveTo(fx - fw * 1.05, fy - fh * 0.04, fx - fw, fy - fh * 0.52, tipX, fy - fh);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = 'rgba(255,252,238,0.85)';
  ctx.beginPath();
  ctx.ellipse(fx + sway * 0.3, fy - fh * 0.26, fw * 0.4, fh * 0.28, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.save();
  ctx.shadowColor = 'rgba(255,170,80,0.55)';
  ctx.shadowBlur = narrow ? 18 : 28;
  text(ctx, NAME, cx, top, narrow ? 30 : 50, UI.ink, '700', 'center');
  ctx.restore();
  text(ctx, 'descend · gather · do not be seen', cx, top + (narrow ? 24 : 32), narrow ? 11 : 14, UI.amber, '600', 'center');

  const lines = narrow
    ? ['your light wakes the moths', 'hold DIM to vanish — but you go blind', 'tap to fire a flare, 3 per floor', 'take 3 relics, find the stair ring']
    : ['your lantern wakes the moths that live in the dark',
       'hold SPACE to dim it: they lose you, and so do you',
       'click or E to fire a flare: 3 per floor, it scatters them',
       'take 3 relics, then step into the stair ring'];
  const startY = top + (narrow ? 66 : 86);
  lines.forEach((line, i) => text(ctx, line, cx, startY + i * (narrow ? 22 : 26), narrow ? 12 : 14, '#b9ad95', '500', 'center'));

  const pulse = 0.6 + 0.4 * Math.sin(performance.now() * 0.004);
  ctx.globalAlpha = pulse;
  text(ctx, document.body.classList.contains('touch') ? 'TAP TO DESCEND' : 'ENTER · DESCEND',
    cx, startY + (narrow ? 112 : 132), narrow ? 15 : 18, UI.amber, '700', 'center');
  ctx.globalAlpha = 1;
  text(ctx, `BEST ${String(s.best).padStart(4, '0')}`, cx, startY + (narrow ? 140 : 164), 11, UI.dim, '600', 'center');

  // The band under the copy is dead space on a tall phone: stand the bearer in it.
  const bandTop = startY + (narrow ? 158 : 186);
  const bandBottom = view.h - (narrow ? 46 : 50);
  const band = bandBottom - bandTop;
  if (band > 80) {
    const scale = Math.max(2.4, Math.min(14, (band * 0.72) / 16));
    const hx = cx;
    const hy = bandTop + band / 2 - scale * 2;
    const glow = ctx.createRadialGradient(hx, hy, 0, hx, hy, 11 * scale);
    glow.addColorStop(0, 'rgba(255,182,92,0.11)');
    glow.addColorStop(0.55, 'rgba(255,160,80,0.04)');
    glow.addColorStop(1, 'rgba(255,150,70,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(hx - 11 * scale, hy - 11 * scale, 22 * scale, 22 * scale);
    const bob = Math.sin(now * 0.0022) * (1 + scale * 0.22);
    drawHeroAt(ctx, hx, hy, scale, now, { bob, frame: 0, lantern: false });
  }
}

export function renderEnd(ctx, s) {
  const W = view.w;
  const H = view.h;
  const narrow = isCompact();
  overlay(ctx, 0.9);
  const cx = W / 2;
  const cy = H / 2;
  text(ctx, 'THE LIGHT GOES OUT', cx, cy - (narrow ? 54 : 64), narrow ? 22 : 34, UI.blood, '700', 'center');
  text(ctx, `${s.score} points · depth ${s.floor.depth} · ${s.relics} relics`, cx, cy - (narrow ? 16 : 18), narrow ? 12 : 15, UI.ink, '600', 'center');
  text(ctx, `BEST ${String(s.best).padStart(4, '0')}`, cx, cy + 12, narrow ? 12 : 15, UI.dim, '600', 'center');
  if (s.daily) {
    text(ctx, `DAILY BEST ${String(s.dailyBest).padStart(4, '0')}`, cx, cy + 30, narrow ? 11 : 12, UI.dim, '600', 'center');
  }
  const pulse = 0.6 + 0.4 * Math.sin(performance.now() * 0.004);
  ctx.globalAlpha = pulse;
  text(ctx, document.body.classList.contains('touch') ? 'TAP TO GO AGAIN' : 'ENTER · GO AGAIN',
    cx, cy + (s.daily ? (narrow ? 74 : 88) : (narrow ? 56 : 70)), narrow ? 14 : 17, UI.amber, '700', 'center');
  ctx.globalAlpha = 1;
}

export function render(ctx, s, now) {
  ctx.fillStyle = '#04050a';
  ctx.fillRect(0, 0, view.w, view.h);
  drawTiles(ctx, s, s.cam);
  drawDecor(ctx, s, s.cam);
  drawRelics(ctx, s, now);
  drawStairs(ctx, s, now);
  drawMoths(ctx, s, now);
  drawParticles(ctx, s);
  drawLight(ctx, s, now);
  drawPlayer(ctx, s, now);
  drawShots(ctx, s);
  drawAim(ctx, s);
  if (!s.cover && s.mode === 'run' && !s.paused) drawHUD(ctx, s);

  if (s.shake > 0) {
    ctx.fillStyle = `rgba(255,80,60,${Math.min(0.35, s.shake * 0.5)})`;
    ctx.fillRect(0, 0, view.w, view.h);
  }
  if (s.fade > 0) overlay(ctx, s.fade);

  if (s.mode === 'title') renderTitle(ctx, s);
  if (s.mode === 'end') renderEnd(ctx, s);
  if (s.paused) {
    overlay(ctx, 0.62);
    text(ctx, 'PAUSED', view.w / 2, view.h / 2 - 10, 26, UI.ink, '700', 'center');
    text(ctx, document.body.classList.contains('touch') ? 'tap PAUSE to go on' : 'ESC or PAUSE to go on',
      view.w / 2, view.h / 2 + 22, 12, UI.dim, '600', 'center');
  }
}
