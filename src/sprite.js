// The lantern bearer, 16x16, drawn from above. Pixel art keeps the silhouette
// readable at 40 px, where vector shapes turn into blobs.
export const SPRITE = {
  o: '#0d121c',
  c: '#3b4a6b',
  C: '#5c6f96',
  d: '#232c42',
  h: '#151b28',
  s: '#cfd8e8',
  a: '#ffb454',
  A: '#ffe3b8'
};

const IDLE = [
  '.....oooooo.....',
  '....oCCCCCCo....',
  '...oChhhhhhCo...',
  '...oChhhhhhCo...',
  '...oChAhhAhCo...',
  '...oChhhhhhCo...',
  '...oCCChhCCCo...',
  '..oCCCCCCCCCCo..',
  '..oCCCCCCCCCCo..',
  '..oCCCCCCCCCCo..',
  '..oCCdCCCCdCCo..',
  '..oCCdCCCCdCCo..',
  '..ooCCCCCCCCoo..',
  '...oddddddddo...',
  '....oo....oo....',
  '....oo....oo....'
];

const STEP_A = [
  '.....oooooo.....',
  '....oCCCCCCo....',
  '...oChhhhhhCo...',
  '...oChhhhhhCo...',
  '...oChAhhAhCo...',
  '...oChhhhhhCo...',
  '...oCCChhCCCo...',
  '..oCCCCCCCCCCo..',
  '..oCCCCCCCCCCo..',
  '..oCCCCCCCCCCo..',
  '..oCCdCCCCdCCo..',
  '..oCCdCCCCdCCo..',
  '..ooCCCCCCCCoo..',
  '...oddddddddo...',
  '....oo...oo.....',
  '...oo.....oo....'
];

const STEP_B = [
  '.....oooooo.....',
  '....oCCCCCCo....',
  '...oChhhhhhCo...',
  '...oChhhhhhCo...',
  '...oChAhhAhCo...',
  '...oChhhhhhCo...',
  '...oCCChhCCCo...',
  '..oCCCCCCCCCCo..',
  '..oCCCCCCCCCCo..',
  '..oCCCCCCCCCCo..',
  '..oCCdCCCCdCCo..',
  '..oCCdCCCCdCCo..',
  '..ooCCCCCCCCoo..',
  '...oddddddddo...',
  '....oo...oo.....',
  '.....oo...oo....'
];

export const FRAMES = [IDLE, STEP_A, STEP_B];

export function drawSprite(ctx, frame, scale, palette) {
  const rows = FRAMES[frame % FRAMES.length];
  const half = (rows.length * scale) / 2;
  ctx.save();
  ctx.translate(-half, -half);
  for (let y = 0; y < rows.length; y++) {
    const row = rows[y];
    for (let x = 0; x < row.length; x++) {
      const key = row[x];
      const color = palette[key];
      if (!color) continue;
      ctx.fillStyle = color;
      ctx.fillRect(x * scale, y * scale, scale + 0.35, scale + 0.35);
    }
  }
  ctx.restore();
}
