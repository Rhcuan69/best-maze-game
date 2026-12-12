// world.js — the state of a run and every rule that changes it. No DOM, no
// canvas: main.js feeds it input and time, render.js paints what it holds,
// and node can play a whole run headlessly to prove the courts are fair.
//
// The run: five courts, each a locked labyrinth. Gather every Sun Key to
// unseal the Tide Gate, then reach it. The clock and the step counter never
// stop being honest — a wisp touch costs seconds and sends you back to the
// last Sun Key you claimed, so a wrong turn is felt, not just seen.

import { COURTS, RULES, TEXT } from './config.js';
import { carveCourt, findPath, isFloor, tileKey, exploredShare, floorNeighbours } from './maze.js';
import { makeRng, courtSeed, pick } from './random.js';

export const MODES = {
  TITLE: 'title',
  PLAYING: 'playing',
  PAUSED: 'paused',
  HELP: 'help',
  CLEAR: 'court-clear',
  OVER: 'game-over',
  VICTORY: 'victory',
};

export function createRun(baseSeed) {
  const run = {
    baseSeed,
    mode: MODES.TITLE,
    level: 0,
    score: 0,
    totalTime: 0,
    totalSteps: 0,
    courtsCleared: 0,
    muted: false,
    events: [],
    toast: '',
    toastUntil: 0,
    now: 0,
    best: loadBest(),
    court: null,
  };
  enterCourt(run, 0);
  return run;
}

function loadBest() {
  try {
    const raw = globalThis.localStorage?.getItem('sunken-court-best');
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

function saveBest(run) {
  try {
    globalThis.localStorage?.setItem('sunken-court-best', JSON.stringify(run.best));
  } catch {
    // Private mode: the run still counts, it just is not remembered.
  }
}

/** Carve court `level` fresh and put the bearer at its entrance. */
export function enterCourt(run, level) {
  const spec = COURTS[level];
  const carved = carveCourt(spec, courtSeed(run.baseSeed, level));
  const rng = makeRng(courtSeed(run.baseSeed, level) ^ 0x51ab);
  run.level = level;
  run.court = {
    spec,
    ...carved,
    rng,
    player: {
      x: carved.entrance.x, y: carved.entrance.y,
      tileX: carved.entrance.x, tileY: carved.entrance.y,
      facing: 'east', moving: false, sprinting: false,
      path: [], invulnerableUntil: 0, lanternSwing: 0,
    },
    checkpoint: { ...carved.entrance },
    keysHeld: 0,
    keysTaken: new Set(),
    shardsTaken: new Set(),
    shardsHeld: 0,
    hearts: RULES.hearts,
    flares: spec.flares,
    chalk: new Set(),
    explored: new Set(),
    time: 0,
    steps: 0,
    gateOpen: false,
    flareFlashUntil: 0,
    wisps: carved.wispAnchors.map((anchor, i) => ({
      x: anchor.x, y: anchor.y, anchor, path: [],
      repathAt: i * 0.7, stunnedUntil: 0, phase: rng() * Math.PI * 2,
      hunting: false,
    })),
    particles: [],
    clearedAt: null,
  };
  chartAround(run, RULES.chartRadius + 1);
  return run.court;
}

export function startRun(run) {
  run.score = 0;
  run.totalTime = 0;
  run.totalSteps = 0;
  run.courtsCleared = 0;
  enterCourt(run, 0);
  run.mode = MODES.PLAYING;
  say(run, TEXT.objective);
}

function say(run, text, seconds = 3.2) {
  run.toast = text;
  run.toastUntil = run.now + seconds;
}

function emit(run, event) {
  run.events.push(event);
}

/** Reveal tiles around the bearer on the chart — the map that fills. */
export function chartAround(run, radius) {
  const { court } = run;
  const px = Math.round(court.player.x);
  const py = Math.round(court.player.y);
  for (let y = py - radius; y <= py + radius; y++) {
    for (let x = px - radius; x <= px + radius; x++) {
      if (x < 0 || y < 0 || x >= court.grid.cols || y >= court.grid.rows) continue;
      if ((x - px) ** 2 + (y - py) ** 2 <= radius * radius + 0.5) {
        court.explored.add(tileKey(x, y));
      }
    }
  }
}

export function chartShare(run) {
  return exploredShare(run.court.grid, run.court.explored);
}

/** Click-to-move: chart a corridor path and walk it. */
export function walkTo(run, tile) {
  const { court } = run;
  if (run.mode !== MODES.PLAYING) return false;
  const from = { x: Math.round(court.player.x), y: Math.round(court.player.y) };
  const path = findPath(court.grid, from, tile);
  if (path.length === 0) return false;
  court.player.path = path;
  emit(run, 'path');
  return true;
}

export function dropChalk(run) {
  const { court } = run;
  const k = tileKey(Math.round(court.player.x), Math.round(court.player.y));
  if (court.chalk.has(k)) court.chalk.delete(k);
  else {
    court.chalk.add(k);
    say(run, TEXT.chalkDropped, 2);
    emit(run, 'chalk');
  }
}

/** Burn a flare: chart a wide circle and stun every wisp inside it. */
export function burnFlare(run) {
  const { court } = run;
  if (run.mode !== MODES.PLAYING) return;
  if (court.flares <= 0) {
    say(run, TEXT.noFlares, 2);
    emit(run, 'denied');
    return;
  }
  court.flares--;
  court.flareFlashUntil = run.now + 0.9;
  chartAround(run, RULES.flareRadius);
  for (const wisp of court.wisps) {
    const d = Math.hypot(wisp.x - court.player.x, wisp.y - court.player.y);
    if (d <= RULES.flareRadius) {
      wisp.stunnedUntil = run.now + RULES.flareStunSeconds;
      wisp.path = [];
      wisp.hunting = false;
    }
  }
  burst(run, court.player.x, court.player.y, '#ffc857', 42, 3.4);
  say(run, TEXT.flareUsed, 2.4);
  emit(run, 'flare');
}

export function burst(run, x, y, colour, count, speed) {
  const { court } = run;
  for (let i = 0; i < count; i++) {
    const angle = court.rng() * Math.PI * 2;
    const v = (0.3 + court.rng() * 0.7) * speed;
    court.particles.push({
      x, y, vx: Math.cos(angle) * v, vy: Math.sin(angle) * v - 0.6,
      life: 0, ttl: 0.5 + court.rng() * 0.9, colour, size: 0.03 + court.rng() * 0.05,
    });
  }
}

/**
 * Advance the run by `dt` seconds. `input` is {dx, dy, sprint} from the
 * keyboard; a click path, when set, steers instead until a key overrides it.
 */
export function updateRun(run, dt, input) {
  run.now += dt;
  const { court } = run;
  updateParticles(run, dt);
  if (run.mode !== MODES.PLAYING) return;

  court.time += dt;
  run.totalTime += dt;
  movePlayer(run, dt, input);
  moveWisps(run, dt);
  checkPickups(run);
  checkGate(run);
  checkWispTouch(run);
}

function updateParticles(run, dt) {
  const list = run.court.particles;
  for (let i = list.length - 1; i >= 0; i--) {
    const p = list[i];
    p.life += dt;
    if (p.life >= p.ttl) {
      list.splice(i, 1);
      continue;
    }
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vy += 1.6 * dt;
    p.vx *= 0.985;
  }
}

function movePlayer(run, dt, input) {
  const { court } = run;
  const player = court.player;
  let dx = input.dx;
  let dy = input.dy;
  if (dx !== 0 || dy !== 0) player.path = [];

  if (dx === 0 && dy === 0 && player.path.length > 0) {
    const next = player.path[0];
    const vx = next.x - player.x;
    const vy = next.y - player.y;
    if (Math.hypot(vx, vy) < 0.06) {
      player.x = next.x;
      player.y = next.y;
      player.path.shift();
    } else if (Math.abs(vx) > Math.abs(vy)) dx = Math.sign(vx);
    else dy = Math.sign(vy);
  }

  player.sprinting = Boolean(input.sprint) && (dx !== 0 || dy !== 0);
  player.moving = dx !== 0 || dy !== 0;
  if (!player.moving) return;
  if (dx > 0) player.facing = 'east';
  else if (dx < 0) player.facing = 'west';
  else if (dy > 0) player.facing = 'south';
  else if (dy < 0) player.facing = 'north';
  player.lanternSwing += dt * (player.sprinting ? 11 : 8);

  const speed = player.sprinting ? RULES.sprintSpeed : RULES.walkSpeed;
  // Slide along walls: try each axis alone so corners feel generous, and
  // snap toward the corridor centre on the cross axis so turns are clean.
  const radius = 0.3;
  if (dx !== 0) {
    const nx = player.x + dx * speed * dt;
    if (canStand(court, nx, player.y, radius)) player.x = nx;
    const centreY = Math.round(player.y);
    if (isFloor(court.grid, Math.round(player.x), centreY)) {
      player.y += Math.sign(centreY - player.y) * Math.min(Math.abs(centreY - player.y), speed * 0.9 * dt);
    }
  }
  if (dy !== 0) {
    const ny = player.y + dy * speed * dt;
    if (canStand(court, player.x, ny, radius)) player.y = ny;
    const centreX = Math.round(player.x);
    if (isFloor(court.grid, centreX, Math.round(player.y))) {
      player.x += Math.sign(centreX - player.x) * Math.min(Math.abs(centreX - player.x), speed * 0.9 * dt);
    }
  }

  const tileX = Math.round(player.x);
  const tileY = Math.round(player.y);
  if (tileX !== player.tileX || tileY !== player.tileY) {
    player.tileX = tileX;
    player.tileY = tileY;
    court.steps++;
    run.totalSteps++;
    chartAround(run, RULES.chartRadius);
    if (court.steps % 2 === 0) emit(run, 'step');
  }
}

function canStand(court, x, y, radius) {
  const corners = [
    [x - radius, y - radius], [x + radius, y - radius],
    [x - radius, y + radius], [x + radius, y + radius],
  ];
  return corners.every(([cx, cy]) => isFloor(court.grid, Math.round(cx), Math.round(cy)));
}

function moveWisps(run, dt) {
  const { court } = run;
  const player = court.player;
  for (const wisp of court.wisps) {
    if (run.now < wisp.stunnedUntil) continue;
    if (run.now >= wisp.repathAt) {
      wisp.repathAt = run.now + 0.8;
      const from = { x: Math.round(wisp.x), y: Math.round(wisp.y) };
      const toPlayer = findPath(court.grid, from, { x: player.tileX, y: player.tileY });
      // A wisp hunts when the bearer sprints within earshot or blunders
      // close; otherwise it drifts its patrol around its anchor.
      const hears = player.sprinting && toPlayer.length <= RULES.wispEarshot;
      const sees = toPlayer.length > 0 && toPlayer.length <= 3;
      wisp.hunting = hears || sees;
      if (wisp.hunting) {
        wisp.path = toPlayer;
      } else if (wisp.path.length === 0) {
        const near = [];
        for (let y = wisp.anchor.y - 5; y <= wisp.anchor.y + 5; y++) {
          for (let x = wisp.anchor.x - 5; x <= wisp.anchor.x + 5; x++) {
            if (isFloor(court.grid, x, y)) near.push({ x, y });
          }
        }
        wisp.path = findPath(court.grid, from, pick(court.rng, near));
      }
    }
    if (wisp.path.length === 0) continue;
    const next = wisp.path[0];
    const vx = next.x - wisp.x;
    const vy = next.y - wisp.y;
    const d = Math.hypot(vx, vy);
    const speed = RULES.wispSpeed * (wisp.hunting ? 1.35 : 0.8);
    if (d < 0.05) {
      wisp.x = next.x;
      wisp.y = next.y;
      wisp.path.shift();
    } else {
      wisp.x += (vx / d) * Math.min(d, speed * dt);
      wisp.y += (vy / d) * Math.min(d, speed * dt);
    }
  }
}

function checkPickups(run) {
  const { court } = run;
  const { player } = court;
  court.keys.forEach((key, i) => {
    if (court.keysTaken.has(i)) return;
    if (Math.hypot(key.x - player.x, key.y - player.y) < 0.55) {
      court.keysTaken.add(i);
      court.keysHeld++;
      court.checkpoint = { x: key.x, y: key.y };
      run.score += RULES.keyScore;
      burst(run, key.x, key.y, '#ffc857', 30, 2.6);
      emit(run, 'key');
      if (court.keysHeld >= court.keys.length) {
        court.gateOpen = true;
        chartAround(run, RULES.flareRadius);
        say(run, TEXT.openGate, 4);
        emit(run, 'gate-open');
      } else {
        say(run, `Sun Key claimed — ${court.keysHeld} of ${court.keys.length}. The chart remembers this spot.`, 3);
      }
    }
  });
  court.shards.forEach((shard, i) => {
    if (court.shardsTaken.has(i)) return;
    if (Math.hypot(shard.x - player.x, shard.y - player.y) < 0.5) {
      court.shardsTaken.add(i);
      court.shardsHeld++;
      run.score += RULES.shardScore;
      burst(run, shard.x, shard.y, '#5ff2d0', 12, 1.8);
      emit(run, 'shard');
    }
  });
}

function checkGate(run) {
  const { court } = run;
  const d = Math.hypot(court.gate.x - court.player.x, court.gate.y - court.player.y);
  if (d >= 0.55) return;
  if (!court.gateOpen) {
    if (run.now > (court.gateWarnedAt ?? 0) + 4) {
      court.gateWarnedAt = run.now;
      say(run, TEXT.lockedGate, 3);
      emit(run, 'denied');
    }
    return;
  }
  clearCourt(run);
}

function clearCourt(run) {
  const { court } = run;
  const parBonus = Math.max(0, Math.round((court.spec.par - court.time) * 10));
  const heartBonus = court.hearts * RULES.heartScore;
  const chartBonus = Math.round(chartShare(run) * 300);
  court.clearBreakdown = { parBonus, heartBonus, chartBonus };
  run.score += parBonus + heartBonus + chartBonus;
  run.courtsCleared++;
  burst(run, court.gate.x, court.gate.y, '#5ff2d0', 70, 4);
  burst(run, court.gate.x, court.gate.y, '#ffc857', 40, 3);
  emit(run, 'clear');
  if (run.level >= COURTS.length - 1) {
    run.mode = MODES.VICTORY;
    if (!run.best || run.totalTime < run.best.time) {
      run.best = { time: run.totalTime, steps: run.totalSteps, score: run.score };
      saveBest(run);
    }
  } else {
    run.mode = MODES.CLEAR;
  }
}

export function nextCourt(run) {
  enterCourt(run, Math.min(run.level + 1, COURTS.length - 1));
  run.mode = MODES.PLAYING;
  say(run, `${run.court.spec.name} — ${run.court.keys.length} Sun Keys seal this gate.`, 3.6);
}

function checkWispTouch(run) {
  const { court } = run;
  const { player } = court;
  if (run.now < player.invulnerableUntil) return;
  for (const wisp of court.wisps) {
    if (run.now < wisp.stunnedUntil) continue;
    if (Math.hypot(wisp.x - player.x, wisp.y - player.y) >= 0.55) continue;
    court.hearts--;
    court.time += RULES.wispPenaltySeconds;
    run.totalTime += RULES.wispPenaltySeconds;
    burst(run, player.x, player.y, '#b388ff', 36, 3);
    emit(run, 'hit');
    if (court.hearts <= 0) {
      run.mode = MODES.OVER;
      return;
    }
    player.x = court.checkpoint.x;
    player.y = court.checkpoint.y;
    player.tileX = court.checkpoint.x;
    player.tileY = court.checkpoint.y;
    player.path = [];
    player.invulnerableUntil = run.now + 2.5;
    chartAround(run, RULES.chartRadius);
    say(run, TEXT.wispHit, 3.6);
    return;
  }
}

/** Neighbour count helper for the renderer: how open a tile feels. */
export function openness(run, x, y) {
  return floorNeighbours(run.court.grid, x, y).length;
}

export function formatTime(seconds) {
  const total = Math.max(0, Math.floor(seconds));
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

/** Medal for a cleared court, judged against par and hearts kept. */
export function courtMedal(court) {
  if (court.time <= court.spec.par && court.hearts === RULES.hearts) return 'Lantern Gold';
  if (court.time <= court.spec.par * 1.5) return 'Tide Silver';
  return 'Moss Bronze';
}
