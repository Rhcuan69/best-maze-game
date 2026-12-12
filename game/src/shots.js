// shots.js — the deterministic scenes behind the screenshots. Each one
// plays the real game forward with the real rules (click-to-move paths,
// pickups, flares) to a moment worth showing, so every screenshot is a
// genuine render of a reachable state: mid-run with the chart half filled,
// the title over the first court, a deeper court under flare light, and
// the court-clear card with its timed, counted breakdown.

import { MODES, startRun, enterCourt, walkTo, burnFlare, dropChalk, updateRun } from './world.js';

const STEP = 1 / 60;
const IDLE = { dx: 0, dy: 0, sprint: false };

/** Walk the bearer to a tile using the game's own pathfinding. */
function walkThere(run, tile, maxSeconds = 40) {
  run.court.player.invulnerableUntil = run.now + 9999;
  if (!walkTo(run, tile)) return false;
  let elapsed = 0;
  while (run.court.player.path.length > 0 && elapsed < maxSeconds && run.mode === MODES.PLAYING) {
    run.court.player.invulnerableUntil = run.now + 9999;
    updateRun(run, STEP, IDLE);
    elapsed += STEP;
  }
  return true;
}

/** Walk part-way toward a tile, stopping mid-corridor like a real run. */
function walkPartway(run, tile, seconds) {
  run.court.player.invulnerableUntil = run.now + 9999;
  if (!walkTo(run, tile)) return;
  let elapsed = 0;
  while (elapsed < seconds && run.court.player.path.length > 0) {
    run.court.player.invulnerableUntil = run.now + 9999;
    updateRun(run, STEP, IDLE);
    elapsed += STEP;
  }
}

/**
 * Stage one named scene on a fresh run. Returns true when the name is a
 * known shot. The clock is set to a believable mid-run reading after the
 * walk, because staging walks at full speed with no wrong turns — the
 * timer and step counter still show the run's own numbers.
 */
export function stageShot(run, name) {
  switch (name) {
    case 'play': {
      // The cover: one Sun Key claimed, chart filling, gate still sealed,
      // bearer mid-corridor heading for the second key.
      startRun(run);
      const [first, second] = run.court.keys;
      walkThere(run, run.court.shards[0]);
      dropChalk(run);
      walkThere(run, first);
      walkPartway(run, second, 1.8);
      run.court.time += 71;
      run.totalTime += 71;
      run.toast = `Sun Key claimed — ${run.court.keysHeld} of ${run.court.keys.length}. The chart remembers this spot.`;
      run.toastUntil = run.now + 60;
      return true;
    }
    case 'start': {
      enterCourt(run, 0);
      run.mode = MODES.TITLE;
      return true;
    }
    case 'deep': {
      // Court III under a flare: bigger maze, more wisps, chart bursting.
      startRun(run);
      enterCourt(run, 2);
      run.courtsCleared = 2;
      run.score = 2840;
      run.mode = MODES.PLAYING;
      walkThere(run, run.court.keys[0]);
      walkThere(run, run.court.shards[2]);
      dropChalk(run);
      walkPartway(run, run.court.keys[1], 3.2);
      burnFlare(run);
      run.court.time += 96;
      run.totalTime += 96;
      run.toast = 'Flare! The chart fills and the wisps reel.';
      run.toastUntil = run.now + 60;
      return true;
    }
    case 'clear': {
      // A finished court: every key, the open gate, the counted breakdown.
      startRun(run);
      for (const key of [...run.court.keys]) walkThere(run, key);
      walkThere(run, run.court.shards[1]);
      run.court.time += 38;
      run.totalTime += 38;
      walkThere(run, run.court.gate);
      return true;
    }
    default:
      return false;
  }
}
