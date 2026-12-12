// maze.js — how a court is carved and how anything finds its way through it.
// A recursive-backtracker labyrinth on an odd grid, braided so some dead
// ends become loops, then measured: distances from the entrance decide where
// the Sun Keys hide (far, spread out, worth the detour) and where the Tide
// Gate stands (the single farthest corner). Pure data in, pure data out.

import { makeRng, shuffle, randInt } from './random.js';

export const WALL = 1;
export const FLOOR = 0;
export const DIRS = [
  { x: 1, y: 0, name: 'east' },
  { x: -1, y: 0, name: 'west' },
  { x: 0, y: 1, name: 'south' },
  { x: 0, y: -1, name: 'north' },
];

export function tileKey(x, y) {
  return y * 4096 + x;
}

export function inBounds(grid, x, y) {
  return x >= 0 && y >= 0 && x < grid.cols && y < grid.rows;
}

export function isFloor(grid, x, y) {
  return inBounds(grid, x, y) && grid.tiles[y][x] === FLOOR;
}

/**
 * Carve one court. Returns the grid plus every placement the game needs:
 * entrance, Tide Gate, Sun Keys, glow shards and wisp patrol anchors.
 * Everything is derived from `seed`, so a court is a pure function of it.
 */
export function carveCourt(court, seed) {
  const rng = makeRng(seed);
  const cols = court.cols % 2 === 0 ? court.cols + 1 : court.cols;
  const rows = court.rows % 2 === 0 ? court.rows + 1 : court.rows;
  const tiles = Array.from({ length: rows }, () => new Array(cols).fill(WALL));
  const grid = { cols, rows, tiles };

  // Recursive backtracker over the odd cells, iterative so big courts are safe.
  const stack = [{ x: 1, y: 1 }];
  tiles[1][1] = FLOOR;
  while (stack.length > 0) {
    const cell = stack[stack.length - 1];
    const options = DIRS
      .map((d) => ({ x: cell.x + d.x * 2, y: cell.y + d.y * 2, wx: cell.x + d.x, wy: cell.y + d.y }))
      .filter((c) => c.x > 0 && c.y > 0 && c.x < cols - 1 && c.y < rows - 1 && tiles[c.y][c.x] === WALL);
    if (options.length === 0) {
      stack.pop();
      continue;
    }
    const next = options[randInt(rng, options.length)];
    tiles[next.wy][next.wx] = FLOOR;
    tiles[next.y][next.x] = FLOOR;
    stack.push({ x: next.x, y: next.y });
  }

  braidDeadEnds(grid, rng, court.braid);

  const entrance = { x: 1, y: 1 };
  const dist = distanceField(grid, entrance);
  const floors = allFloors(grid);

  // The Tide Gate stands at the farthest reachable tile from the entrance:
  // the way out is always worth finding, never a lucky first turn.
  const gate = floors.reduce((best, t) => (dist[tileKey(t.x, t.y)] > dist[tileKey(best.x, best.y)] ? t : best), entrance);

  // Sun Keys: far from the entrance, far from each other, off the direct
  // route where possible — greedily maximise the smallest distance.
  const keys = placeSpread(grid, dist, floors, court.keys, [entrance, gate], rng);

  // Glow shards reward exploring dead ends: prefer tiles with one neighbour.
  const deadEnds = shuffle(rng, floors.filter((t) => floorNeighbours(grid, t.x, t.y).length === 1));
  const taken = new Set([entrance, gate, ...keys].map((t) => tileKey(t.x, t.y)));
  const shards = [];
  for (const t of [...deadEnds, ...shuffle(rng, floors.slice())]) {
    if (shards.length >= court.shards) break;
    const k = tileKey(t.x, t.y);
    if (taken.has(k) || dist[k] < 6) continue;
    taken.add(k);
    shards.push({ x: t.x, y: t.y });
  }

  // Wisps patrol the middle distance: never on top of the entrance, never
  // camping the gate itself, spread so each guards its own quarter.
  const wispAnchors = placeSpread(grid, dist, floors, court.wisps, [entrance, gate, ...keys], rng, 10);

  return { grid, entrance, gate, keys, shards, wispAnchors, distFromEntrance: dist, seed };
}

/** Knock through a share of dead ends so the court has loops to escape by. */
export function braidDeadEnds(grid, rng, share) {
  const deadEnds = allFloors(grid).filter((t) => floorNeighbours(grid, t.x, t.y).length === 1);
  shuffle(rng, deadEnds);
  const toOpen = Math.floor(deadEnds.length * share);
  let opened = 0;
  for (const t of deadEnds) {
    if (opened >= toOpen) break;
    const walls = DIRS
      .map((d) => ({ x: t.x + d.x, y: t.y + d.y, beyond: { x: t.x + d.x * 2, y: t.y + d.y * 2 } }))
      .filter((w) => inBounds(grid, w.beyond.x, w.beyond.y)
        && grid.tiles[w.y][w.x] === WALL
        && grid.tiles[w.beyond.y][w.beyond.x] === FLOOR
        && w.x > 0 && w.y > 0 && w.x < grid.cols - 1 && w.y < grid.rows - 1);
    if (walls.length === 0) continue;
    const w = walls[randInt(rng, walls.length)];
    grid.tiles[w.y][w.x] = FLOOR;
    opened++;
  }
  return opened;
}

export function allFloors(grid) {
  const floors = [];
  for (let y = 0; y < grid.rows; y++) {
    for (let x = 0; x < grid.cols; x++) {
      if (grid.tiles[y][x] === FLOOR) floors.push({ x, y });
    }
  }
  return floors;
}

export function floorNeighbours(grid, x, y) {
  return DIRS
    .map((d) => ({ x: x + d.x, y: y + d.y }))
    .filter((t) => isFloor(grid, t.x, t.y));
}

/** Breadth-first distances from `from` to every floor tile. */
export function distanceField(grid, from) {
  const dist = {};
  const queue = [{ x: from.x, y: from.y }];
  dist[tileKey(from.x, from.y)] = 0;
  for (let head = 0; head < queue.length; head++) {
    const t = queue[head];
    const d = dist[tileKey(t.x, t.y)];
    for (const n of floorNeighbours(grid, t.x, t.y)) {
      const k = tileKey(n.x, n.y);
      if (dist[k] === undefined) {
        dist[k] = d + 1;
        queue.push(n);
      }
    }
  }
  return dist;
}

/**
 * Shortest corridor path from `from` to `to` (both floor tiles), as a list
 * of tiles excluding the start. Empty when already there or unreachable.
 * This is the click-to-move brain and the wisps' hunting sense.
 */
export function findPath(grid, from, to) {
  if (!isFloor(grid, to.x, to.y)) return [];
  const startK = tileKey(from.x, from.y);
  const goalK = tileKey(to.x, to.y);
  if (startK === goalK) return [];
  const prev = new Map([[startK, null]]);
  const queue = [{ x: from.x, y: from.y }];
  for (let head = 0; head < queue.length; head++) {
    const t = queue[head];
    if (tileKey(t.x, t.y) === goalK) break;
    for (const n of floorNeighbours(grid, t.x, t.y)) {
      const k = tileKey(n.x, n.y);
      if (!prev.has(k)) {
        prev.set(k, t);
        queue.push(n);
      }
    }
  }
  if (!prev.has(goalK)) return [];
  const path = [];
  let cur = { x: to.x, y: to.y };
  while (cur && tileKey(cur.x, cur.y) !== startK) {
    path.push(cur);
    cur = prev.get(tileKey(cur.x, cur.y));
  }
  return path.reverse();
}

/**
 * Greedy farthest-point placement: each new point maximises its distance to
 * everything already placed (and to the entrance), so keys and wisps spread
 * across the whole court instead of clustering in one lucky corner.
 */
function placeSpread(grid, distFromEntrance, floors, count, avoid, rng, minEntranceDist = 8) {
  const placed = [];
  const blocked = new Set(avoid.map((t) => tileKey(t.x, t.y)));
  const candidates = floors.filter((t) => !blocked.has(tileKey(t.x, t.y))
    && (distFromEntrance[tileKey(t.x, t.y)] ?? 0) >= minEntranceDist);
  const fields = avoid.map((t) => distanceField(grid, t));
  for (let i = 0; i < count && candidates.length > 0; i++) {
    let best = null;
    let bestScore = -1;
    for (const t of candidates) {
      if (blocked.has(tileKey(t.x, t.y))) continue;
      let nearest = Infinity;
      for (const f of fields) nearest = Math.min(nearest, f[tileKey(t.x, t.y)] ?? 999);
      // A whisper of randomness so equal courts do not place identically.
      const score = nearest + rng() * 2;
      if (score > bestScore) {
        bestScore = score;
        best = t;
      }
    }
    if (!best) break;
    placed.push({ x: best.x, y: best.y });
    blocked.add(tileKey(best.x, best.y));
    fields.push(distanceField(grid, best));
  }
  return placed;
}

/** How much of the court the chart has filled, as explored floor share. */
export function exploredShare(grid, explored) {
  let floors = 0;
  let seen = 0;
  for (let y = 0; y < grid.rows; y++) {
    for (let x = 0; x < grid.cols; x++) {
      if (grid.tiles[y][x] !== FLOOR) continue;
      floors++;
      if (explored.has(tileKey(x, y))) seen++;
    }
  }
  return floors === 0 ? 0 : seen / floors;
}
