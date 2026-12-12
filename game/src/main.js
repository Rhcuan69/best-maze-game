// main.js — the frame loop and the wiring: input intentions into the world,
// world events into sound, world state onto the canvas. Also reads the
// ?seed= and ?shot= query parameters: a seed makes a shareable, raceable
// set of courts, and a shot stages one deterministic screenshot scene.

import { createRun, updateRun, startRun, nextCourt, enterCourt, walkTo, burnFlare, dropChalk, MODES, formatTime } from './world.js';
import { createRenderer } from './render.js';
import { attachInput } from './input.js';
import { createAudio } from './audio.js';
import { stageShot } from './shots.js';

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const params = new URLSearchParams(location.search);
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const baseSeed = Number.isFinite(seedParam) ? seedParam >>> 0 : (Math.random() * 0xffffffff) >>> 0;
const shotName = params.get('shot');

const run = createRun(baseSeed);
const renderer = createRenderer(canvas);
const audio = createAudio();
let announcedMode = run.mode;

function announce() {
  if (run.mode === announcedMode) return;
  announcedMode = run.mode;
  const { court } = run;
  const lines = {
    [MODES.TITLE]: 'Lantern of the Sunken Court. Press Enter to begin.',
    [MODES.PLAYING]: `${court.spec.name}. Find ${court.keys.length} Sun Keys, then the Tide Gate.`,
    [MODES.CLEAR]: `Court cleared in ${formatTime(court.time)} with ${court.steps} steps. Press Enter for the next court.`,
    [MODES.OVER]: `The lantern goes out. Score ${run.score}. Press Enter to try again.`,
    [MODES.VICTORY]: `Dawn over the Sunken Court. Full run ${formatTime(run.totalTime)}, ${run.totalSteps} steps, score ${run.score}.`,
    [MODES.PAUSED]: 'Paused.',
    [MODES.HELP]: 'Help. Press H to return.',
  };
  if (lines[run.mode]) status.textContent = lines[run.mode];
}

function confirm() {
  if (run.mode === MODES.TITLE || run.mode === MODES.OVER || run.mode === MODES.VICTORY) {
    startRun(run);
  } else if (run.mode === MODES.CLEAR) {
    nextCourt(run);
  }
}

function onAction(action) {
  switch (action) {
    case 'confirm':
      confirm();
      break;
    case 'flare':
      burnFlare(run);
      break;
    case 'chalk':
      if (run.mode === MODES.PLAYING) dropChalk(run);
      break;
    case 'pause':
      if (run.mode === MODES.PLAYING) run.mode = MODES.PAUSED;
      else if (run.mode === MODES.PAUSED || run.mode === MODES.HELP) run.mode = MODES.PLAYING;
      break;
    case 'help':
      if (run.mode === MODES.PLAYING || run.mode === MODES.TITLE) {
        run.modeBeforeHelp = run.mode;
        run.mode = MODES.HELP;
      } else if (run.mode === MODES.HELP) {
        run.mode = run.modeBeforeHelp ?? MODES.PLAYING;
      }
      break;
    case 'mute':
      run.muted = !run.muted;
      run.toast = run.muted ? 'Sound off.' : 'Sound on.';
      run.toastUntil = run.now + 1.6;
      break;
    case 'restart':
      if (run.mode === MODES.PLAYING || run.mode === MODES.PAUSED) {
        const { level, score } = run;
        enterCourt(run, level);
        run.score = score;
        run.mode = MODES.PLAYING;
        run.toast = 'The court resets. The lantern remembers nothing.';
        run.toastUntil = run.now + 2.4;
      }
      break;
    default:
      break;
  }
}

const input = attachInput(canvas, (x, y) => renderer.pixelToTile(x, y), {
  onAnyGesture: () => audio.wake(),
  onAction,
  onTile(tile) {
    if (run.mode !== MODES.PLAYING) {
      confirm();
      return;
    }
    if (tile) walkTo(run, tile);
  },
});

// Screenshot staging: play the real game to the named moment, hold it
// still (a frozen clock keeps the render deterministic), and flag ready.
const staged = shotName ? stageShot(run, shotName) : false;
if (staged) {
  renderer.draw(run, input.state);
  // A few warm frames so gradients, glows and pulses settle identically.
  let frames = 0;
  const settle = () => {
    run.now += 1 / 60;
    renderer.draw(run, input.state);
    frames++;
    if (frames < 6) requestAnimationFrame(settle);
    else window.__shotReady = true;
  };
  requestAnimationFrame(settle);
} else {
  let last = performance.now();
  const frame = (nowMs) => {
    // Clamp long frames (tab switch) so wisps never teleport.
    const dt = Math.min(0.05, (nowMs - last) / 1000);
    last = nowMs;
    updateRun(run, dt, input.state);
    for (const event of run.events.splice(0)) audio.play(event, run.muted);
    announce();
    renderer.draw(run, input.state);
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
}
