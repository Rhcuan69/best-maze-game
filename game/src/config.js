// config.js — every constant the Sunken Court is built from: the logical
// canvas, the dusk palette, the five courts (levels) and the words on screen.
// Nothing here touches the DOM; render.js paints with these numbers and
// world.js plays by them, so tuning the game means editing this one file.

export const VIEW = { width: 1280, height: 720 };

// The play field: the maze lives left, the chart (minimap + run card) right.
export const FIELD = { x: 28, y: 92, width: 884, height: 600 };
export const PANEL = { x: 936, y: 92, width: 316, height: 600 };
export const TOPBAR = { height: 76 };

// Dusk over flooded stone: deep teal shadow, moss, lantern gold, portal cyan.
export const PALETTE = {
  ink: '#07141c',
  deep: '#0b2231',
  panel: '#0d2a3a',
  panelEdge: '#2b5a6b',
  parchment: '#f3e5c3',
  parchmentDim: '#c9b58c',
  gold: '#ffc857',
  goldSoft: '#ffe3a3',
  ember: '#ff8c42',
  portal: '#5ff2d0',
  portalDeep: '#1d9e8a',
  moss: '#3f7d5a',
  mossLight: '#6fae7e',
  stone: '#33566b',
  stoneDark: '#22404f',
  stoneLight: '#4a7189',
  floor: '#17384a',
  floorLit: '#2a5a68',
  floorSeen: '#1e4757',
  wisp: '#b388ff',
  wispCore: '#e6d7ff',
  danger: '#ff6b6b',
  chalk: '#f7f3e3',
};

export const FONTS = {
  display: 'Georgia, "Times New Roman", serif',
  body: '"Segoe UI", system-ui, -apple-system, sans-serif',
  mono: '"SF Mono", Consolas, "Liberation Mono", monospace',
};

// Five courts. Each is bigger, darker and better guarded than the last, and
// the par time is what a clean run should beat. `braid` is the share of dead
// ends knocked through into loops: early courts forgive, late ones trap.
export const COURTS = [
  { name: 'Court I — The Drowned Steps', cols: 23, rows: 15, keys: 3, shards: 14, wisps: 1, flares: 3, braid: 0.34, par: 75 },
  { name: 'Court II — The Moss Gallery', cols: 27, rows: 17, keys: 3, shards: 18, wisps: 2, flares: 3, braid: 0.26, par: 105 },
  { name: 'Court III — The Bell Cistern', cols: 31, rows: 19, keys: 4, shards: 22, wisps: 3, flares: 3, braid: 0.2, par: 140 },
  { name: 'Court IV — The Sunken Choir', cols: 35, rows: 21, keys: 4, shards: 26, wisps: 4, flares: 4, braid: 0.15, par: 180 },
  { name: 'Court V — The Lantern Throne', cols: 39, rows: 23, keys: 5, shards: 30, wisps: 5, flares: 4, braid: 0.1, par: 230 },
];

export const RULES = {
  hearts: 3,
  // Seconds a wisp touch adds to the clock: a wrong turn should cost.
  wispPenaltySeconds: 8,
  // Tiles the lantern charts on the minimap around the bearer.
  chartRadius: 3,
  // A flare charts this radius and stuns every wisp it touches.
  flareRadius: 6,
  flareStunSeconds: 4,
  // Player speed in tiles per second; sprinting is faster but noisier —
  // wisps within earshot turn toward the bearer.
  walkSpeed: 5.2,
  sprintSpeed: 7.6,
  wispSpeed: 2.1,
  wispEarshot: 6,
  shardScore: 25,
  keyScore: 150,
  heartScore: 500,
};

export const TEXT = {
  title: 'Lantern of the Sunken Court',
  subtitle: 'Five flooded courts. One lantern. Every way out is locked.',
  objective: 'Gather the Sun Keys, then reach the Tide Gate.',
  lockedGate: 'The Tide Gate is sealed — Sun Keys still missing.',
  openGate: 'The Tide Gate is open. Run for the light!',
  wispHit: 'A court wisp snuffs your lantern — back to the last Sun Key!',
  flareUsed: 'Flare! The chart fills and the wisps reel.',
  noFlares: 'No flares left in the satchel.',
  chalkDropped: 'Chalk mark left. Follow your own hand home.',
};

export const CONTROLS = [
  ['W A S D / Arrows', 'Walk the corridors'],
  ['Click a corridor', 'Lantern-bearer finds the way'],
  ['Shift (hold)', 'Sprint — wisps hear you'],
  ['F', 'Burn a flare: chart + stun'],
  ['Space', 'Drop a chalk mark'],
  ['P / Esc', 'Pause'],
  ['H', 'Help'],
  ['M', 'Mute'],
  ['R', 'Restart the court'],
];
