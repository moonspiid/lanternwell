// Touch and pointer input. The keyboard lives in main.js.
export const move = { x: 0, y: 0 };
export const held = { dim: false };
const STICK_R = 52;
const DEAD = 0.18;

export function installInput(canvas, { onStart, onMute, onFull, onTap, onPause, onSettings }) {
  const stick = { active: false, id: null, x0: 0, y0: 0, x: 0, y: 0 };
  const coarse = matchMedia('(pointer: coarse)').matches || 'ontouchstart' in window;
  if (coarse) document.body.classList.add('touch');

  // Older Android WebViews and some in-app browsers ship no Pointer Events.
  const hasPointer = 'PointerEvent' in window;
  const DOWN = hasPointer ? 'pointerdown' : 'touchstart';
  const UP = hasPointer ? 'pointerup' : 'touchend';
  const CANCEL = hasPointer ? 'pointercancel' : 'touchcancel';
  const LEAVE = hasPointer ? 'pointerleave' : null;
  const opts = hasPointer ? undefined : { passive: false };
  let lastTouchTap = -Infinity;

  const local = (e) => {
    const r = canvas.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top };
  };

  if (!hasPointer) {
    const start = (e) => {
      const t = e.changedTouches[0];
      if (!t) return;
      const p = local(t);
      Object.assign(stick, { active: true, id: t.identifier, x0: p.x, y0: p.y, x: p.x, y: p.y });
    };
    const drag = (e) => {
      if (!stick.active) return;
      const t = [...e.touches].find((x) => x.identifier === stick.id) || e.changedTouches[0];
      if (!t) return;
      const p = local(t);
      stick.x = p.x;
      stick.y = p.y;
      const dx = (p.x - stick.x0) / STICK_R;
      const dy = (p.y - stick.y0) / STICK_R;
      const len = Math.hypot(dx, dy);
      const k = len > 1 ? 1 / len : 1;
      move.x = dx * k;
      move.y = dy * k;
      if (Math.hypot(move.x, move.y) < DEAD) { move.x = 0; move.y = 0; }
      e.preventDefault();
    };
    const end = (e) => {
      if (!stick.active) return;
      const moved = Math.hypot(stick.x - stick.x0, stick.y - stick.y0);
      stick.active = false;
      move.x = 0;
      move.y = 0;
      if (moved < 14) {
        // Cancel the compatibility click a touch would otherwise synthesise:
        // without Pointer Events the same tap reached onTap twice (touchend +
        // click), which could burn a flare or start a run twice.
        e?.preventDefault?.();
        lastTouchTap = performance.now();
        onTap?.(stick.x0, stick.y0);
      }
    };
    canvas.addEventListener('touchstart', start, { passive: true });
    canvas.addEventListener('touchmove', drag, { passive: false });
    canvas.addEventListener('touchend', end);
    canvas.addEventListener('touchcancel', end);
  }

  canvas.addEventListener('pointerdown', (e) => {
    if (e.pointerType === 'mouse') return;
    const p = local(e);
    Object.assign(stick, { active: true, id: e.pointerId, x0: p.x, y0: p.y, x: p.x, y: p.y });
    canvas.setPointerCapture?.(e.pointerId);
  });

  canvas.addEventListener('pointermove', (e) => {
    if (!stick.active || e.pointerId !== stick.id) return;
    const p = local(e);
    stick.x = p.x;
    stick.y = p.y;
    const dx = (p.x - stick.x0) / STICK_R;
    const dy = (p.y - stick.y0) / STICK_R;
    const len = Math.hypot(dx, dy);
    const k = len > 1 ? 1 / len : 1;
    move.x = dx * k;
    move.y = dy * k;
    if (Math.hypot(move.x, move.y) < DEAD) { move.x = 0; move.y = 0; }
  });

  const release = (e) => {
    if (!stick.active || e.pointerId !== stick.id) return;
    const moved = Math.hypot(stick.x - stick.x0, stick.y - stick.y0);
    stick.active = false;
    move.x = 0;
    move.y = 0;
    if (moved < 14) onTap?.(stick.x0, stick.y0);
  };
  canvas.addEventListener('pointerup', release);
  canvas.addEventListener('pointercancel', release);

  canvas.addEventListener('click', (e) => {
    if (e.pointerType && e.pointerType !== 'mouse') return;
    // Belt and braces for browsers where preventDefault on touchend does not
    // suppress the synthetic click: ignore the echo of a touch tap.
    if (!hasPointer && performance.now() - lastTouchTap < 700) return;
    const r = canvas.getBoundingClientRect();
    onTap?.(e.clientX - r.left, e.clientY - r.top);
  });

  const dpad = { up: false, down: false, left: false, right: false };
  const applyDpad = () => {
    const x = (dpad.right ? 1 : 0) - (dpad.left ? 1 : 0);
    const y = (dpad.down ? 1 : 0) - (dpad.up ? 1 : 0);
    if (x || y) {
      move.x = x;
      move.y = y;
    } else if (!stick.active) {
      move.x = 0;
      move.y = 0;
    }
  };
  for (const el of document.querySelectorAll('[data-dir]')) {
    const dir = el.dataset.dir;
    const on = (e) => { e.preventDefault(); e.stopPropagation(); dpad[dir] = true; el.classList.add('on'); applyDpad(); };
    const off = (e) => { e.preventDefault(); dpad[dir] = false; el.classList.remove('on'); applyDpad(); };
    el.addEventListener(DOWN, on, opts);
    el.addEventListener(UP, off, opts);
    el.addEventListener(CANCEL, off, opts);
    if (LEAVE) el.addEventListener(LEAVE, off);
  }

  for (const el of document.querySelectorAll('[data-act]')) {
    const act = el.dataset.act;
    if (act === 'dim') {
      const on = (e) => { e.preventDefault(); held.dim = true; el.classList.add('on'); };
      const off = (e) => { e.preventDefault(); held.dim = false; el.classList.remove('on'); };
      el.addEventListener(DOWN, on, opts);
      el.addEventListener(UP, off, opts);
      el.addEventListener(CANCEL, off, opts);
      if (LEAVE) el.addEventListener(LEAVE, off);
    } else {
      let pressTimer = 0;
      const press = (e) => {
        e.preventDefault();
        e.stopPropagation();
        el.classList.add('press');
        clearTimeout(pressTimer);
        // A fullscreen rotation can swallow the release event, so clear the
        // flash on a timer as well as on pointerup.
        pressTimer = setTimeout(() => el.classList.remove('press'), 300);
        if (act === 'start') onStart?.();
        if (act === 'mute') onMute?.();
        if (act === 'full') onFull?.();
        if (act === 'pause') onPause?.();
        if (act === 'settings') onSettings?.();
      };
      const release = () => {
        clearTimeout(pressTimer);
        el.classList.remove('press');
      };
      el.addEventListener(DOWN, press, opts);
      el.addEventListener(UP, release, opts);
      el.addEventListener(CANCEL, release, opts);
      if (LEAVE) el.addEventListener(LEAVE, release);
    }
  }

  return stick;
}
