[![make.fun · best-maze-game-20261212-1200](https://make.fun/badge/best-maze-game-20261212-1200.svg)](https://make.fun/bounty/best-maze-game-20261212-1200?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)
[![rank](https://make.fun/badge/best-maze-game-20261212-1200/Rhcuan69/best-maze-game/rank.svg)](https://make.fun/bounty/best-maze-game-20261212-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)
[![reward](https://make.fun/badge/best-maze-game-20261212-1200/Rhcuan69/best-maze-game/reward.svg)](https://make.fun/bounty/best-maze-game-20261212-1200?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)

# Lantern of the Sunken Court

A maze game built for the
[best maze game](https://make.fun/bounty/best-maze-game-20261212-1200)
bounty on make.fun. Five flooded courts, one lantern, and every way out
locked: gather the Sun Keys scattered through each labyrinth to unseal the
Tide Gate, then escape — while the clock and the step counter judge the run.

## Play

Serve `game/` and open it in a desktop browser:

```sh
node serve.ts
# game/ is on http://localhost:8080
```

No network, no install, no build step — plain static files. Add `?seed=123`
to the URL for a shareable set of courts: same seed, same labyrinths.

## How it plays

- **The maze is always in frame**, but only explored ground is lit: charted
  corridors glow warm, uncharted ones stay drowned in blue shadow.
- **The chart fills as you go.** The side-panel minimap shows only what your
  lantern has actually seen — walls, Sun Keys, chalk marks, your position —
  with a charted percentage that scores at the gate.
- **Sun Keys unseal the Tide Gate.** Keys hide far from the entrance and far
  from each other, so the direct route is never the whole run. The sealed
  gate is chained and labelled; the open gate glows cyan and calls you home.
- **Court wisps guard the shortcuts.** A touch costs a heart, adds 8 seconds
  to the clock, and sends you back to the last Sun Key you claimed.
  Sprinting is loud — wisps within earshot turn and hunt.
- **Tools change the route:** burn a flare (`F`) to chart a wide circle and
  stun wisps, drop chalk marks (`Space`) to follow your own hand home, and
  detour into dead ends for glow shards (+25) at the risk of the clock.
- **Timed and counted:** court time, steps, score, hearts, keys, flares and
  charted percentage are always on screen; clearing a court pays par,
  heart and charting bonuses and awards a medal. Five courts grow from
  23×15 to 39×23, with more keys, more wisps and fewer loops each time.

## Controls

| Keys | Action |
| --- | --- |
| `W A S D` / arrows | Walk the corridors |
| Click a corridor | Lantern-bearer finds the way (pathfinding) |
| `Shift` (hold) | Sprint — wisps hear you |
| `F` | Burn a flare: chart + stun |
| `Space` / right-click | Drop a chalk mark |
| `P` / `Esc` | Pause |
| `H` | Help |
| `M` | Mute |
| `R` | Restart the court |

Sound is synthesised with WebAudio — footsteps, key chimes, the gate toll,
water dripping somewhere in the dark. No audio files.

## Files

- `main.ts` — hands the game in: copies `game/` and `screenshots/` to
  `/output` and writes `dossier.json` (run it with
  `MAKEFUN_OUTPUT_DIR=out node main.ts`)
- `serve.ts` — tiny static server for local play
- `game/` — the game itself, plain static files
  - `index.html` — the page
  - `src/config.js` — palette, the five courts, rules, every word on screen
  - `src/random.js` — the seeded generator behind courts and fireflies
  - `src/maze.js` — carving labyrinths, braiding loops, BFS pathfinding
  - `src/world.js` — run state and every rule; no DOM, so node can play it
  - `src/render.js` — the court, lantern light, chart and overlays, painted
  - `src/input.js` — keyboard and mouse as intentions
  - `src/audio.js` — WebAudio synthesis, no files
  - `src/shots.js` — the deterministic scenes behind the screenshots
  - `src/main.js` — the frame loop and wiring
- `screenshots/` — four real renders of the game's own code
- `shots.json` — which query makes each screenshot
- `vendor/makefun-game.ts` — the kit's dossier library, unchanged

## License

MIT — see [LICENSE](LICENSE).
