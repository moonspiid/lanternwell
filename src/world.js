// Floors carved from rooms and corridors. One grid, one seed per depth.
export const TILE = 64;

export function rngFrom(seed) {
  let a = seed >>> 0;
  return () => {
    a += 0x6d2b79f5;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const overlaps = (a, b, pad) =>
  a.x - pad < b.x + b.w && a.x + a.w + pad > b.x && a.y - pad < b.y + b.h && a.y + a.h + pad > b.y;

function carveRoom(grid, r) {
  for (let y = r.y; y < r.y + r.h; y++) {
    for (let x = r.x; x < r.x + r.w; x++) grid[y][x] = 0;
  }
}

function carveCorridor(grid, ax, ay, bx, by) {
  let x = ax;
  let y = ay;
  while (x !== bx) { grid[y][x] = 0; grid[y][x + 1] = 0; x += Math.sign(bx - x); }
  while (y !== by) { grid[y][x] = 0; grid[y + 1] && (grid[y + 1][x] = 0); y += Math.sign(by - y); }
  grid[y][x] = 0;
}

function roomCentre(r) {
  return { x: Math.floor(r.x + r.w / 2), y: Math.floor(r.y + r.h / 2) };
}

// Steps from the start room, used to push relics and stairs away from the player.
function distances(grid, from) {
  const rows = grid.length;
  const cols = grid[0].length;
  const dist = grid.map((row) => row.map(() => -1));
  const queue = [[from.x, from.y]];
  dist[from.y][from.x] = 0;
  for (let i = 0; i < queue.length; i++) {
    const [x, y] = queue[i];
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = x + dx;
      const ny = y + dy;
      if (nx < 0 || ny < 0 || ny >= rows || nx >= cols) continue;
      if (grid[ny][nx] !== 0 || dist[ny][nx] >= 0) continue;
      dist[ny][nx] = dist[y][x] + 1;
      queue.push([nx, ny]);
    }
  }
  return dist;
}

export function makeFloor(depth, seed = 0) {
  const rng = rngFrom(((4211 + depth * 7919) ^ (seed >>> 0)) >>> 0);
  const cols = Math.min(46, 28 + depth * 2);
  const rows = Math.min(30, 19 + depth);
  const grid = Array.from({ length: rows }, () => new Array(cols).fill(1));

  const rooms = [];
  const wanted = 8 + Math.min(7, depth);
  for (let attempt = 0; attempt < 260 && rooms.length < wanted; attempt++) {
    const w = 6 + Math.floor(rng() * 6);
    const h = 4 + Math.floor(rng() * 5);
    const x = 2 + Math.floor(rng() * (cols - w - 4));
    const y = 2 + Math.floor(rng() * (rows - h - 4));
    const room = { x, y, w, h };
    if (rooms.some((other) => overlaps(room, other, 2))) continue;
    rooms.push(room);
    carveRoom(grid, room);
  }

  for (let i = 1; i < rooms.length; i++) {
    const a = roomCentre(rooms[i - 1]);
    const b = roomCentre(rooms[i]);
    carveCorridor(grid, a.x, a.y, b.x, b.y);
  }
  // Pillars break the rooms up without ever sealing a doorway.
  for (const room of rooms) {
    const count = rng() > 0.55 ? 1 + Math.floor(rng() * 2) : 0;
    const centre = roomCentre(room);
    for (let i = 0; i < count; i++) {
      const px = room.x + 2 + Math.floor(rng() * Math.max(1, room.w - 4));
      const py = room.y + 2 + Math.floor(rng() * Math.max(1, room.h - 4));
      if (px === centre.x && py === centre.y) continue;
      grid[py][px] = 1;
    }
  }

  for (let i = 0; i < 2 + depth; i++) {
    const a = roomCentre(rooms[Math.floor(rng() * rooms.length)]);
    const b = roomCentre(rooms[Math.floor(rng() * rooms.length)]);
    carveCorridor(grid, a.x, a.y, b.x, b.y);
  }

  const startRoom = rooms[0];
  const start = roomCentre(startRoom);
  const dist = distances(grid, start);
  const ranked = rooms
    .slice(1)
    .map((room) => {
      const c = roomCentre(room);
      return { room, c, d: dist[c.y][c.x] };
    })
    .sort((a, b) => b.d - a.d);

  const relicRooms = ranked.slice(0, 3);
  // With fewer than four rooms past the start, ranked[3] is empty and the last
  // ranked room is already a relic room: putting the stairs there would make the
  // third relic descend on the spot. Fall back to the start room instead.
  const stairRoom = ranked[3] || { c: start };
  const toWorld = (c) => ({ x: c.x * TILE + TILE / 2, y: c.y * TILE + TILE / 2 });

  const decor = [];
  for (const room of rooms) {
    const items = 2 + Math.floor(rng() * 4);
    for (let i = 0; i < items; i++) {
      const gx = room.x + 1 + Math.floor(rng() * Math.max(1, room.w - 2));
      const gy = room.y + 1 + Math.floor(rng() * Math.max(1, room.h - 2));
      if (grid[gy][gx] !== 0) continue;
      const roll = rng();
      decor.push({
        x: gx * TILE + 12 + rng() * (TILE - 24),
        y: gy * TILE + 12 + rng() * (TILE - 24),
        type: roll > 0.82 ? 'mushroom' : roll > 0.5 ? 'rubble' : 'puddle',
        seed: rng()
      });
    }
  }

  return repairFloor({
    depth,
    cols,
    rows,
    grid,
    decor,
    width: cols * TILE,
    height: rows * TILE,
    start: toWorld(start),
    relics: relicRooms.map((r) => ({ ...toWorld(r.c), taken: false })),
    stairs: { ...toWorld(stairRoom.c), open: false },
    rooms: rooms.map((r) => ({ ...r, cx: toWorld(roomCentre(r)).x, cy: toWorld(roomCentre(r)).y }))
  });
}

export function solidAt(floor, x, y) {
  const cx = Math.floor(x / TILE);
  const cy = Math.floor(y / TILE);
  if (cy < 0 || cx < 0 || cy >= floor.rows || cx >= floor.cols) return true;
  return floor.grid[cy][cx] !== 0;
}

function nearestOpen(floor, x, y) {
  const cx = Math.floor(x / TILE);
  const cy = Math.floor(y / TILE);
  if (cy >= 0 && cx >= 0 && cy < floor.rows && cx < floor.cols && floor.grid[cy][cx] === 0) return { x, y };
  const seen = new Set([`${cx},${cy}`]);
  const queue = [[cx, cy]];
  for (let i = 0; i < queue.length; i++) {
    const [qx, qy] = queue[i];
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = qx + dx;
      const ny = qy + dy;
      if (nx < 0 || ny < 0 || ny >= floor.rows || nx >= floor.cols) continue;
      const key = `${nx},${ny}`;
      if (seen.has(key)) continue;
      seen.add(key);
      if (floor.grid[ny][nx] === 0) return { x: nx * TILE + TILE / 2, y: ny * TILE + TILE / 2 };
      queue.push([nx, ny]);
    }
  }
  return { x, y };
}

// A pillar used to be able to land on a room centre, which is exactly where a
// relic, the stair ring, or the player starts. Nudge those points to open floor.
export function repairFloor(floor) {
  for (const r of floor.relics) {
    if (r.taken) continue;
    const p = nearestOpen(floor, r.x, r.y);
    r.x = p.x;
    r.y = p.y;
  }
  const st = nearestOpen(floor, floor.stairs.x, floor.stairs.y);
  floor.stairs.x = st.x;
  floor.stairs.y = st.y;
  const start = nearestOpen(floor, floor.start.x, floor.start.y);
  floor.start.x = start.x;
  floor.start.y = start.y;
  return floor;
}

// Circle against the tile grid, resolved one axis at a time so sliding works.
export function moveWithWalls(floor, body, dx, dy, radius) {
  const step = (ax, ay) => {
    if (ax) {
      const nx = body.x + ax;
      const probe = nx + Math.sign(ax) * radius;
      if (!solidAt(floor, probe, body.y - radius * 0.6) && !solidAt(floor, probe, body.y + radius * 0.6)) body.x = nx;
      else body.vx = 0;
    }
    if (ay) {
      const ny = body.y + ay;
      const probe = ny + Math.sign(ay) * radius;
      if (!solidAt(floor, body.x - radius * 0.6, probe) && !solidAt(floor, body.x + radius * 0.6, probe)) body.y = ny;
      else body.vy = 0;
    }
  };
  step(dx, 0);
  step(0, dy);
}
