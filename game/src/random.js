// random.js — the seeded generator behind every court, wisp patrol and
// firefly. Same seed, same labyrinth: that is what makes the screenshots
// deterministic and a shared seed a fair race between two players.

/** Mulberry32: tiny, fast, good enough for stone and moss. */
export function makeRng(seed) {
  let state = (seed >>> 0) || 0x9e3779b9;
  return function next() {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Integer in [0, n). */
export function randInt(rng, n) {
  return Math.floor(rng() * n);
}

/** Pick one element of a non-empty array. */
export function pick(rng, list) {
  return list[randInt(rng, list.length)];
}

/** Fisher–Yates shuffle in place, driven by the seeded rng. */
export function shuffle(rng, list) {
  for (let i = list.length - 1; i > 0; i--) {
    const j = randInt(rng, i + 1);
    [list[i], list[j]] = [list[j], list[i]];
  }
  return list;
}

/**
 * A stable hash of a tile coordinate, in [0, 1). The renderer uses it to
 * vary stone, moss and cracks per tile without storing a texture — the same
 * wall looks the same on every frame and every visit.
 */
export function tileHash(x, y, salt = 0) {
  let h = Math.imul(x + 1, 374761393) + Math.imul(y + 1, 668265263) + Math.imul(salt + 7, 2246822519);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

/** Derive a fresh seed for court `level` from the run's base seed. */
export function courtSeed(baseSeed, level) {
  return (Math.imul(baseSeed ^ 0x51ed, 2654435761) + Math.imul(level + 1, 40503)) >>> 0;
}
