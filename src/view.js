// Canvas sizing: CSS pixels for layout, device pixels for sharpness.
export const view = { w: 1, h: 1, dpr: 1 };

export function resize(canvas, ctx) {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  const w = Math.max(1, Math.round(canvas.clientWidth || innerWidth));
  const h = Math.max(1, Math.round(canvas.clientHeight || innerHeight));
  if (w === view.w && h === view.h && dpr === view.dpr) return false;
  view.w = w;
  view.h = h;
  view.dpr = dpr;
  canvas.width = Math.round(w * dpr);
  canvas.height = Math.round(h * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  return true;
}

export const isCompact = () => view.w < 760 || view.h < 520;
