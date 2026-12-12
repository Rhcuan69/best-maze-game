// main.ts — hands "Lantern of the Sunken Court" in for the make.fun
// best-maze-game bounty. The game itself is the static site under game/
// (index.html plus ES modules, no build step, no network); this program
// copies game/ and screenshots/ beside it to /output and writes
// /output/dossier.json with the vendored make.fun library, so the judge
// reads exactly the screenshots and source outline of what is in this repo.
//
// Run it locally with:  mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
// Play the game with:   node serve.ts   (then http://localhost:8080)

import { cpSync, existsSync, mkdirSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// The scorer's caps: dossier text, at most 4 screenshots of 256 KiB, and
// game/ within its file-count, size and path-length limits.
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

// Preflight with plain-language failures: a missing page or a screenshot
// set the gate would refuse should say so here, not as a dossier error.
if (!existsSync(join(here, 'game', 'index.html'))) {
  console.error('main.ts: game/index.html is missing — the game page must sit at the root of game/.');
  process.exit(1);
}
const shotNames = existsSync(join(here, 'screenshots'))
  ? readdirSync(join(here, 'screenshots')).filter((n) => !n.startsWith('.')).sort()
  : [];
if (shotNames.length < 3 || shotNames.length > 4) {
  console.error(`main.ts: screenshots/ holds ${shotNames.length} image(s); the bounty wants 3 or 4 (the first by name is the cover).`);
  process.exit(1);
}
for (const name of shotNames) {
  const bytes = statSync(join(here, 'screenshots', name)).size;
  if (bytes > caps.screenshots.max_bytes) {
    console.error(`main.ts: screenshots/${name} is ${bytes} bytes, over the 256 KiB cap — re-export it smaller.`);
    process.exit(1);
  }
}

mkdirSync(out, { recursive: true });
cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
mkdirSync(join(out, 'screenshots'), { recursive: true });
if (existsSync(join(here, 'screenshots'))) {
  cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });
}

try {
  writeFileSync(join(out, 'dossier.json'), buildDossier(out, caps));
  console.log(`dossier.json written to ${join(out, 'dossier.json')}`);
} catch (err) {
  if (err instanceof DossierError) {
    console.error(`main.ts: the dossier library refused this entry: ${err.message}`);
    console.error('Check screenshots/ (3–4 JPEG/PNG, each at most 256 KiB) and that game/index.html exists.');
    process.exitCode = 1;
  } else {
    throw err;
  }
}
