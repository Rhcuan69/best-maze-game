// render.js — everything painted on the canvas: the flooded stone court,
// the lantern light that follows the bearer, the chart that fills in the
// side panel, and every overlay from title to victory. The whole maze is
// always in frame (tiles shrink as courts grow) so the way out, the keys
// and the wisps can be read at a glance; what exploration changes is light:
// charted corridors glow warm, uncharted ones stay drowned in blue shadow,
// and the minimap shows only what your lantern has actually seen.

import { VIEW, FIELD, PANEL, PALETTE, FONTS, CONTROLS, TEXT, RULES } from './config.js';
import { WALL, tileKey } from './maze.js';
import { MODES, formatTime, chartShare, courtMedal } from './world.js';
import { tileHash } from './random.js';

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  canvas.width = VIEW.width;
  canvas.height = VIEW.height;
  let transform = { tile: 32, ox: FIELD.x, oy: FIELD.y };

  /** Geometry of the current court inside the field rectangle. */
  function layout(run) {
    const { grid } = run.court;
    const tile = Math.min(FIELD.width / grid.cols, FIELD.height / grid.rows);
    transform = {
      tile,
      ox: FIELD.x + (FIELD.width - tile * grid.cols) / 2,
      oy: FIELD.y + (FIELD.height - tile * grid.rows) / 2,
    };
    return transform;
  }

  function pixelToTile(px, py) {
    const { tile, ox, oy } = transform;
    return { x: Math.floor((px - ox) / tile), y: Math.floor((py - oy) / tile) };
  }

  function tileCentre(x, y) {
    const { tile, ox, oy } = transform;
    return { x: ox + (x + 0.5) * tile, y: oy + (y + 0.5) * tile };
  }

  function draw(run, input) {
    layout(run);
    drawBackdrop(run);
    drawTopBar(run);
    drawCourt(run, input);
    drawPanel(run);
    drawToast(run);
    if (run.mode === MODES.TITLE) drawTitle(run);
    else if (run.mode === MODES.HELP) drawHelp(run);
    else if (run.mode === MODES.PAUSED) drawPause(run);
    else if (run.mode === MODES.CLEAR) drawCourtClear(run);
    else if (run.mode === MODES.OVER) drawGameOver(run);
    else if (run.mode === MODES.VICTORY) drawVictory(run);
  }

  // ---- backdrop: dusk water, drowned arches, fireflies -------------------
  function drawBackdrop(run) {
    const grad = ctx.createLinearGradient(0, 0, 0, VIEW.height);
    grad.addColorStop(0, '#0a2e42');
    grad.addColorStop(0.55, '#0b2231');
    grad.addColorStop(1, '#06141d');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);

    // Drowned arches on the horizon, barely there.
    ctx.save();
    ctx.strokeStyle = 'rgba(95,180,190,0.10)';
    ctx.lineWidth = 10;
    for (let i = 0; i < 7; i++) {
      const x = 60 + i * 190;
      ctx.beginPath();
      ctx.arc(x, 760, 120, Math.PI, 0);
      ctx.stroke();
    }
    ctx.restore();

    // Fireflies / drifting motes, seeded per index so they never jump.
    const t = run.now;
    for (let i = 0; i < 46; i++) {
      const hx = tileHash(i, 3, 11);
      const hy = tileHash(i, 7, 13);
      const x = hx * VIEW.width + Math.sin(t * 0.4 + i * 1.7) * 14;
      const y = 40 + hy * (VIEW.height - 80) + Math.cos(t * 0.3 + i * 2.3) * 10;
      const glow = 0.25 + 0.55 * (0.5 + 0.5 * Math.sin(t * 1.6 + i * 2.1));
      ctx.fillStyle = `rgba(255,214,130,${(glow * 0.5).toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(x, y, 1.8, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // ---- top bar: the run, timed and counted, impossible to miss -----------
  function drawTopBar(run) {
    const { court } = run;
    ctx.save();
    panelRect(16, 12, VIEW.width - 32, 64, 'rgba(9,32,45,0.92)');
    ctx.textBaseline = 'middle';

    // Lantern mark + game name.
    drawLanternIcon(48, 44, 15, run.now);
    ctx.fillStyle = PALETTE.parchment;
    ctx.font = `700 21px ${FONTS.display}`;
    ctx.textAlign = 'left';
    ctx.fillText('Lantern of the Sunken Court', 74, 36);
    ctx.fillStyle = PALETTE.parchmentDim;
    ctx.font = `13px ${FONTS.body}`;
    ctx.fillText(court.spec.name, 74, 58);

    // The four numbers a run is judged by.
    const stats = [
      ['TIME', formatTime(court.time), PALETTE.goldSoft],
      ['STEPS', String(court.steps), PALETTE.parchment],
      ['SCORE', String(run.score), PALETTE.parchment],
      ['CHARTED', `${Math.round(chartShare(run) * 100)}%`, PALETTE.portal],
    ];
    let x = 520;
    for (const [label, value, colour] of stats) {
      ctx.fillStyle = 'rgba(201,181,140,0.85)';
      ctx.font = `700 11px ${FONTS.body}`;
      ctx.fillText(label, x, 30);
      ctx.fillStyle = colour;
      ctx.font = `700 27px ${FONTS.mono}`;
      ctx.fillText(value, x, 55);
      x += label === 'CHARTED' ? 128 : 118;
    }

    // Hearts, Sun Keys, flares — the satchel at a glance.
    let sx = 1010;
    for (let i = 0; i < RULES.hearts; i++) {
      drawHeart(sx + i * 26, 34, 10, i < court.hearts);
    }
    ctx.fillStyle = 'rgba(201,181,140,0.85)';
    ctx.font = `700 11px ${FONTS.body}`;
    ctx.fillText('SUN KEYS', sx, 60);
    for (let i = 0; i < court.keys.length; i++) {
      drawKeyIcon(sx + 74 + i * 24, 58, 9, i < court.keysHeld);
    }
    ctx.fillStyle = PALETTE.parchmentDim;
    ctx.font = `600 13px ${FONTS.body}`;
    ctx.textAlign = 'right';
    ctx.fillText(`Flares ${court.flares}`, VIEW.width - 36, 34);
    ctx.restore();
  }

  function drawHeart(x, y, r, full) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(r / 10, r / 10);
    ctx.beginPath();
    ctx.moveTo(0, 7);
    ctx.bezierCurveTo(-11, -2, -7, -11, 0, -5);
    ctx.bezierCurveTo(7, -11, 11, -2, 0, 7);
    ctx.fillStyle = full ? '#ff7a7a' : 'rgba(255,122,122,0.18)';
    ctx.fill();
    if (full) {
      ctx.fillStyle = 'rgba(255,255,255,0.5)';
      ctx.beginPath();
      ctx.arc(-3.5, -4, 2.2, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  function drawKeyIcon(x, y, r, held) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(-0.6);
    ctx.strokeStyle = held ? PALETTE.gold : 'rgba(255,200,87,0.28)';
    ctx.fillStyle = held ? PALETTE.gold : 'rgba(255,200,87,0.28)';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.arc(-r * 0.45, 0, r * 0.55, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(r * 1.15, 0);
    ctx.moveTo(r * 0.8, 0);
    ctx.lineTo(r * 0.8, r * 0.55);
    ctx.moveTo(r * 1.15, 0);
    ctx.lineTo(r * 1.15, r * 0.7);
    ctx.stroke();
    ctx.restore();
  }

  function drawLanternIcon(x, y, r, now) {
    const flicker = 0.85 + 0.15 * Math.sin(now * 9) * Math.sin(now * 5.3);
    const glow = ctx.createRadialGradient(x, y, 0, x, y, r * 2.6);
    glow.addColorStop(0, `rgba(255,200,87,${0.55 * flicker})`);
    glow.addColorStop(1, 'rgba(255,200,87,0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(x, y, r * 2.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = PALETTE.gold;
    ctx.lineWidth = 2;
    ctx.strokeRect(x - r * 0.45, y - r * 0.6, r * 0.9, r * 1.25);
    ctx.beginPath();
    ctx.arc(x, y - r * 0.85, r * 0.3, Math.PI, 0);
    ctx.stroke();
    ctx.fillStyle = PALETTE.goldSoft;
    ctx.beginPath();
    ctx.ellipse(x, y, r * 0.2, r * 0.34, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  function panelRect(x, y, w, h, fill) {
    ctx.save();
    roundRect(x, y, w, h, 14);
    ctx.fillStyle = fill;
    ctx.fill();
    ctx.strokeStyle = PALETTE.panelEdge;
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.restore();
  }

  function roundRect(x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  // ---- the court itself ---------------------------------------------------
  function drawCourt(run, input) {
    const { court } = run;
    const { tile, ox, oy } = transform;
    const { grid } = court;

    ctx.save();
    panelRect(FIELD.x - 10, FIELD.y - 10, FIELD.width + 20, FIELD.height + 20, 'rgba(7,24,34,0.94)');
    roundRect(ox - 4, oy - 4, tile * grid.cols + 8, tile * grid.rows + 8, 10);
    ctx.clip();

    for (let y = 0; y < grid.rows; y++) {
      for (let x = 0; x < grid.cols; x++) {
        if (grid.tiles[y][x] === WALL) drawWallTile(run, x, y);
        else drawFloorTile(run, x, y);
      }
    }

    drawChalkAndPath(run);
    drawEntrance(run);
    drawShards(run);
    drawSunKeys(run);
    drawTideGate(run);
    if (input?.hoverTile && run.mode === MODES.PLAYING) drawHover(run, input.hoverTile);
    for (const wisp of court.wisps) drawWisp(run, wisp);
    drawBearer(run);
    drawParticles(run);
    drawLanternLight(run);
    ctx.restore();

    // Court name ribbon over the field's top edge.
    ctx.save();
    ctx.font = `700 13px ${FONTS.body}`;
    const label = court.gateOpen ? 'THE TIDE GATE IS OPEN — RUN FOR THE LIGHT' : TEXT.objective.toUpperCase();
    const w = ctx.measureText(label).width + 34;
    roundRect(FIELD.x + (FIELD.width - w) / 2, FIELD.y - 22, w, 26, 13);
    ctx.fillStyle = court.gateOpen ? 'rgba(20,110,92,0.95)' : 'rgba(13,42,58,0.95)';
    ctx.fill();
    ctx.strokeStyle = court.gateOpen ? PALETTE.portal : PALETTE.panelEdge;
    ctx.stroke();
    ctx.fillStyle = court.gateOpen ? '#d9fff4' : PALETTE.parchment;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, FIELD.x + FIELD.width / 2, FIELD.y - 8);
    ctx.restore();
  }

  function isCharted(run, x, y) {
    return run.court.explored.has(tileKey(x, y));
  }

  function drawFloorTile(run, x, y) {
    const { tile, ox, oy } = transform;
    const px = ox + x * tile;
    const py = oy + y * tile;
    const charted = isCharted(run, x, y);
    const h = tileHash(x, y, 1);
    // Charted stone is warm and readable; uncharted is drowned blue shadow —
    // the maze is visible, but only explored ground feels known.
    ctx.fillStyle = charted
      ? ((x + y) % 2 === 0 ? '#37707a' : '#30646e')
      : ((x + y) % 2 === 0 ? '#102936' : '#0e2431');
    ctx.fillRect(px, py, tile + 0.5, tile + 0.5);
    // Flagstone seams.
    ctx.strokeStyle = charted ? 'rgba(10,30,40,0.35)' : 'rgba(6,18,26,0.5)';
    ctx.lineWidth = 1;
    ctx.strokeRect(px + 0.5, py + 0.5, tile - 1, tile - 1);
    if (h > 0.72) {
      // A puddle catching the dusk.
      ctx.fillStyle = charted ? 'rgba(140,220,225,0.20)' : 'rgba(110,180,200,0.10)';
      ctx.beginPath();
      ctx.ellipse(px + tile * (0.3 + h * 0.4), py + tile * 0.62, tile * 0.3, tile * 0.13, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    if (h < 0.16) {
      // Moss creeping between the stones.
      ctx.fillStyle = charted ? 'rgba(111,174,126,0.5)' : 'rgba(63,125,90,0.35)';
      ctx.beginPath();
      ctx.arc(px + tile * 0.22, py + tile * 0.8, tile * 0.13, 0, Math.PI * 2);
      ctx.arc(px + tile * 0.36, py + tile * 0.86, tile * 0.09, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function drawWallTile(run, x, y) {
    const { tile, ox, oy } = transform;
    const { grid } = run.court;
    const px = ox + x * tile;
    const py = oy + y * tile;
    const h = tileHash(x, y, 2);
    const charted = isCharted(run, x, y);
    const floorBelow = y + 1 < grid.rows && grid.tiles[y + 1][x] !== WALL;

    // Stone body with per-block variation.
    const shade = charted ? 0 : -14;
    ctx.fillStyle = `rgb(${52 + h * 22 + shade},${86 + h * 20 + shade},${107 + h * 18 + shade})`;
    ctx.fillRect(px, py, tile + 0.5, tile + 0.5);
    // Brick courses.
    ctx.strokeStyle = 'rgba(10,26,36,0.45)';
    ctx.lineWidth = 1;
    const course = tile / 3;
    for (let i = 1; i < 3; i++) {
      ctx.beginPath();
      ctx.moveTo(px, py + course * i);
      ctx.lineTo(px + tile, py + course * i);
      ctx.stroke();
    }
    const jointX = px + tile * (h > 0.5 ? 0.35 : 0.68);
    ctx.beginPath();
    ctx.moveTo(jointX, py);
    ctx.lineTo(jointX, py + course);
    ctx.moveTo(px + tile - (jointX - px), py + course);
    ctx.lineTo(px + tile - (jointX - px), py + course * 2);
    ctx.stroke();
    // Lit top edge, shadowed foot: walls read as raised stone at a glance.
    ctx.fillStyle = charted ? 'rgba(190,230,220,0.28)' : 'rgba(150,200,205,0.14)';
    ctx.fillRect(px, py, tile + 0.5, Math.max(2, tile * 0.09));
    if (floorBelow) {
      ctx.fillStyle = 'rgba(4,14,20,0.42)';
      ctx.fillRect(px, py + tile - Math.max(3, tile * 0.16), tile + 0.5, Math.max(3, tile * 0.16));
      // Hedge-moss spilling over the lip above a corridor.
      if (h > 0.35) {
        ctx.fillStyle = charted ? 'rgba(84,150,104,0.9)' : 'rgba(52,105,76,0.8)';
        for (let i = 0; i < 4; i++) {
          const mx = px + tile * (0.14 + i * 0.24 + tileHash(x, y, 20 + i) * 0.08);
          ctx.beginPath();
          ctx.arc(mx, py + tile * 0.06, tile * (0.1 + tileHash(x, y, 30 + i) * 0.07), 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }
    if (h > 0.86) {
      // A crack wandering down the block.
      ctx.strokeStyle = 'rgba(8,20,28,0.55)';
      ctx.beginPath();
      let cx = px + tile * 0.3;
      ctx.moveTo(cx, py + 2);
      for (let i = 1; i <= 3; i++) {
        cx += (tileHash(x, y, 40 + i) - 0.5) * tile * 0.3;
        ctx.lineTo(cx, py + (tile / 3) * i);
      }
      ctx.stroke();
    }
  }

  function drawChalkAndPath(run) {
    const { court } = run;
    const { tile } = transform;
    // Click-to-move route: a dotted lantern trail.
    if (court.player.path.length > 0) {
      ctx.save();
      ctx.fillStyle = 'rgba(255,227,163,0.85)';
      court.player.path.forEach((t, i) => {
        if (i % 1 !== 0) return;
        const c = tileCentre(t.x, t.y);
        ctx.beginPath();
        ctx.arc(c.x, c.y, Math.max(2, tile * 0.09), 0, Math.PI * 2);
        ctx.fill();
      });
      const last = court.player.path[court.player.path.length - 1];
      const c = tileCentre(last.x, last.y);
      ctx.strokeStyle = PALETTE.gold;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(c.x, c.y, tile * 0.34 + Math.sin(run.now * 6) * 2, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
    // Chalk marks the player left for themselves.
    ctx.save();
    ctx.strokeStyle = 'rgba(247,243,227,0.9)';
    ctx.lineWidth = Math.max(2, tile * 0.07);
    ctx.lineCap = 'round';
    for (const k of court.chalk) {
      const x = k % 4096;
      const y = Math.floor(k / 4096);
      const c = tileCentre(x, y);
      const r = tile * 0.2;
      ctx.beginPath();
      ctx.moveTo(c.x - r, c.y - r);
      ctx.lineTo(c.x + r, c.y + r);
      ctx.moveTo(c.x + r, c.y - r);
      ctx.lineTo(c.x - r, c.y + r);
      ctx.stroke();
    }
    ctx.restore();
  }

  function drawEntrance(run) {
    const { court } = run;
    const { tile } = transform;
    const c = tileCentre(court.entrance.x, court.entrance.y);
    ctx.save();
    ctx.strokeStyle = 'rgba(243,229,195,0.75)';
    ctx.lineWidth = 2;
    ctx.setLineDash([5, 4]);
    ctx.beginPath();
    ctx.arc(c.x, c.y, tile * 0.4, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = PALETTE.parchment;
    ctx.font = `700 ${Math.max(10, tile * 0.3)}px ${FONTS.body}`;
    ctx.textAlign = 'center';
    ctx.fillText('START', c.x, c.y - tile * 0.52);
    ctx.restore();
  }

  function drawShards(run) {
    const { court } = run;
    const { tile } = transform;
    court.shards.forEach((shard, i) => {
      if (court.shardsTaken.has(i)) return;
      const c = tileCentre(shard.x, shard.y);
      const bob = Math.sin(run.now * 2.6 + i * 1.3) * tile * 0.05;
      const r = tile * 0.17;
      const glow = ctx.createRadialGradient(c.x, c.y + bob, 0, c.x, c.y + bob, tile * 0.55);
      glow.addColorStop(0, 'rgba(95,242,208,0.4)');
      glow.addColorStop(1, 'rgba(95,242,208,0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(c.x, c.y + bob, tile * 0.55, 0, Math.PI * 2);
      ctx.fill();
      ctx.save();
      ctx.translate(c.x, c.y + bob);
      ctx.rotate(Math.sin(run.now * 1.8 + i) * 0.35);
      ctx.fillStyle = PALETTE.portal;
      ctx.beginPath();
      ctx.moveTo(0, -r * 1.5);
      ctx.lineTo(r, 0);
      ctx.lineTo(0, r * 1.5);
      ctx.lineTo(-r, 0);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.75)';
      ctx.beginPath();
      ctx.moveTo(0, -r * 1.5);
      ctx.lineTo(r * 0.55, 0);
      ctx.lineTo(0, 0);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    });
  }

  function drawSunKeys(run) {
    const { court } = run;
    const { tile } = transform;
    court.keys.forEach((key, i) => {
      if (court.keysTaken.has(i)) return;
      const c = tileCentre(key.x, key.y);
      const pulse = 0.5 + 0.5 * Math.sin(run.now * 3 + i * 2);
      // A shaft of light so a key is worth spotting across the court.
      const beam = ctx.createLinearGradient(c.x, c.y - tile * 1.6, c.x, c.y);
      beam.addColorStop(0, 'rgba(255,200,87,0)');
      beam.addColorStop(1, `rgba(255,200,87,${0.28 + pulse * 0.18})`);
      ctx.fillStyle = beam;
      ctx.fillRect(c.x - tile * 0.16, c.y - tile * 1.6, tile * 0.32, tile * 1.6);
      const glow = ctx.createRadialGradient(c.x, c.y, 0, c.x, c.y, tile * 0.95);
      glow.addColorStop(0, `rgba(255,200,87,${0.5 + pulse * 0.25})`);
      glow.addColorStop(1, 'rgba(255,200,87,0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(c.x, c.y, tile * 0.95, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = PALETTE.gold;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(c.x, c.y, tile * (0.42 + pulse * 0.05), 0, Math.PI * 2);
      ctx.stroke();
      drawKeyIcon(c.x, c.y, tile * 0.34, true);
      ctx.fillStyle = PALETTE.goldSoft;
      ctx.font = `700 ${Math.max(10, tile * 0.3)}px ${FONTS.body}`;
      ctx.textAlign = 'center';
      ctx.fillText('SUN KEY', c.x, c.y - tile * 0.62);
    });
  }

  function drawTideGate(run) {
    const { court } = run;
    const { tile } = transform;
    const c = tileCentre(court.gate.x, court.gate.y);
    const open = court.gateOpen;
    const pulse = 0.5 + 0.5 * Math.sin(run.now * 2.4);
    ctx.save();
    // Halo: cyan when open, sealed amber-grey when locked — always findable.
    const halo = ctx.createRadialGradient(c.x, c.y, 0, c.x, c.y, tile * 2.1);
    halo.addColorStop(0, open ? `rgba(95,242,208,${0.6 + pulse * 0.3})` : 'rgba(255,170,80,0.45)');
    halo.addColorStop(1, 'rgba(95,242,208,0)');
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(c.x, c.y, tile * 2.1, 0, Math.PI * 2);
    ctx.fill();

    // Stone arch.
    ctx.strokeStyle = open ? PALETTE.portal : '#c98a4b';
    ctx.lineWidth = Math.max(3, tile * 0.13);
    ctx.beginPath();
    ctx.arc(c.x, c.y + tile * 0.34, tile * 0.44, Math.PI, 0);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(c.x - tile * 0.44, c.y + tile * 0.34);
    ctx.lineTo(c.x - tile * 0.44, c.y + tile * 0.52);
    ctx.moveTo(c.x + tile * 0.44, c.y + tile * 0.34);
    ctx.lineTo(c.x + tile * 0.44, c.y + tile * 0.52);
    ctx.stroke();

    // Swirling tide inside the arch.
    ctx.save();
    ctx.beginPath();
    ctx.arc(c.x, c.y + tile * 0.3, tile * 0.4, Math.PI, 0);
    ctx.lineTo(c.x + tile * 0.4, c.y + tile * 0.52);
    ctx.lineTo(c.x - tile * 0.4, c.y + tile * 0.52);
    ctx.closePath();
    ctx.clip();
    const sea = ctx.createLinearGradient(c.x, c.y - tile * 0.5, c.x, c.y + tile * 0.55);
    sea.addColorStop(0, open ? '#b8fff0' : '#5a6d75');
    sea.addColorStop(0.6, open ? PALETTE.portalDeep : '#3d4c55');
    sea.addColorStop(1, open ? '#0e5f56' : '#2c383f');
    ctx.fillStyle = sea;
    ctx.fillRect(c.x - tile * 0.45, c.y - tile * 0.55, tile * 0.9, tile * 1.15);
    ctx.strokeStyle = open ? 'rgba(255,255,255,0.75)' : 'rgba(200,210,215,0.35)';
    ctx.lineWidth = 2;
    for (let i = 0; i < 3; i++) {
      const yy = c.y - tile * 0.18 + i * tile * 0.24;
      ctx.beginPath();
      for (let s = 0; s <= 12; s++) {
        const xx = c.x - tile * 0.4 + (s / 12) * tile * 0.8;
        const wave = Math.sin(run.now * 3.2 + s * 0.9 + i * 1.8) * tile * 0.045;
        if (s === 0) ctx.moveTo(xx, yy + wave);
        else ctx.lineTo(xx, yy + wave);
      }
      ctx.stroke();
    }
    ctx.restore();

    if (!open) {
      // Chains and a padlock: sealed until every Sun Key is held.
      ctx.strokeStyle = 'rgba(30,30,34,0.9)';
      ctx.lineWidth = Math.max(2.5, tile * 0.09);
      ctx.beginPath();
      ctx.moveTo(c.x - tile * 0.42, c.y - tile * 0.28);
      ctx.lineTo(c.x + tile * 0.42, c.y + tile * 0.34);
      ctx.moveTo(c.x + tile * 0.42, c.y - tile * 0.28);
      ctx.lineTo(c.x - tile * 0.42, c.y + tile * 0.34);
      ctx.stroke();
      ctx.fillStyle = '#2b2b31';
      roundRect(c.x - tile * 0.17, c.y - tile * 0.05, tile * 0.34, tile * 0.34, 4);
      ctx.fill();
      ctx.strokeStyle = PALETTE.gold;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(c.x, c.y - tile * 0.05, tile * 0.13, Math.PI, 0);
      ctx.stroke();
      ctx.fillStyle = PALETTE.gold;
      ctx.beginPath();
      ctx.arc(c.x, c.y + tile * 0.12, tile * 0.055, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.fillStyle = open ? '#d9fff4' : PALETTE.goldSoft;
    ctx.font = `800 ${Math.max(11, tile * 0.34)}px ${FONTS.body}`;
    ctx.textAlign = 'center';
    ctx.fillText(open ? 'EXIT →' : 'TIDE GATE', c.x, c.y - tile * 0.68);
    ctx.restore();
  }

  function drawHover(run, tilePos) {
    const { tile } = transform;
    const { grid } = run.court;
    if (tilePos.x < 0 || tilePos.y < 0 || tilePos.x >= grid.cols || tilePos.y >= grid.rows) return;
    const c = tileCentre(tilePos.x, tilePos.y);
    ctx.save();
    ctx.strokeStyle = grid.tiles[tilePos.y][tilePos.x] === WALL ? 'rgba(255,107,107,0.8)' : 'rgba(255,227,163,0.9)';
    ctx.lineWidth = 2;
    roundRect(c.x - tile / 2 + 2, c.y - tile / 2 + 2, tile - 4, tile - 4, 6);
    ctx.stroke();
    ctx.restore();
  }

  function drawWisp(run, wisp) {
    const { tile } = transform;
    const c = tileCentre(wisp.x, wisp.y);
    const bob = Math.sin(run.now * 3.4 + wisp.phase) * tile * 0.07;
    const stunned = run.now < wisp.stunnedUntil;
    const r = tile * 0.34;
    ctx.save();
    ctx.translate(c.x, c.y + bob);
    const glow = ctx.createRadialGradient(0, 0, 0, 0, 0, tile * 0.95);
    glow.addColorStop(0, wisp.hunting ? 'rgba(255,107,107,0.5)' : 'rgba(179,136,255,0.45)');
    glow.addColorStop(1, 'rgba(179,136,255,0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(0, 0, tile * 0.95, 0, Math.PI * 2);
    ctx.fill();
    // Flame body with a ragged tail.
    const body = ctx.createLinearGradient(0, -r * 1.5, 0, r * 1.4);
    body.addColorStop(0, stunned ? '#8d84a8' : PALETTE.wispCore);
    body.addColorStop(0.55, stunned ? '#6a6284' : PALETTE.wisp);
    body.addColorStop(1, 'rgba(90,60,180,0.15)');
    ctx.fillStyle = body;
    ctx.beginPath();
    ctx.moveTo(0, -r * 1.55);
    ctx.bezierCurveTo(r * 1.05, -r * 0.7, r * 0.95, r * 0.5, r * 0.55, r * 1.15);
    ctx.lineTo(r * 0.2, r * 0.75);
    ctx.lineTo(0, r * 1.3);
    ctx.lineTo(-r * 0.2, r * 0.75);
    ctx.lineTo(-r * 0.55, r * 1.15);
    ctx.bezierCurveTo(-r * 0.95, r * 0.5, -r * 1.05, -r * 0.7, 0, -r * 1.55);
    ctx.fill();
    // Eyes: hunting wisps glare, stunned ones spiral.
    ctx.fillStyle = wisp.hunting ? '#ffdf6b' : '#241243';
    if (stunned) {
      ctx.strokeStyle = '#241243';
      ctx.lineWidth = 2;
      for (const ex of [-r * 0.34, r * 0.34]) {
        ctx.beginPath();
        ctx.arc(ex, -r * 0.25, r * 0.16, 0, Math.PI * 1.6);
        ctx.stroke();
      }
    } else {
      for (const ex of [-r * 0.34, r * 0.34]) {
        ctx.beginPath();
        ctx.ellipse(ex, -r * 0.25, r * 0.13, r * (wisp.hunting ? 0.2 : 0.16), 0, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.beginPath();
      ctx.ellipse(0, r * 0.22, r * 0.14, r * (wisp.hunting ? 0.2 : 0.1), 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  function drawBearer(run) {
    const { court } = run;
    const { tile } = transform;
    const p = court.player;
    const c = tileCentre(p.x, p.y);
    const invulnerable = run.now < p.invulnerableUntil;
    if (invulnerable && Math.floor(run.now * 10) % 2 === 0) ctx.globalAlpha = 0.45;
    const bob = p.moving ? Math.abs(Math.sin(p.lanternSwing)) * tile * 0.05 : Math.sin(run.now * 2) * tile * 0.02;
    const flip = p.facing === 'west' ? -1 : 1;
    const r = tile * 0.46;
    // A warm ring under the bearer so she is findable in any corridor.
    ctx.save();
    ctx.strokeStyle = 'rgba(255,200,87,0.55)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(c.x, c.y + tile * 0.42, tile * 0.42, tile * 0.16, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
    ctx.save();
    ctx.translate(c.x, c.y - bob);
    ctx.scale(flip, 1);
    // Shadow.
    ctx.fillStyle = 'rgba(3,12,18,0.45)';
    ctx.beginPath();
    ctx.ellipse(0, r * 1.28 + bob, r * 0.95, r * 0.3, 0, 0, Math.PI * 2);
    ctx.fill();
    // Cloak: deep teal with a gold hem, flaring as she walks.
    const flare = p.moving ? Math.sin(p.lanternSwing * 0.5) * r * 0.12 : 0;
    const cloak = ctx.createLinearGradient(0, -r, 0, r * 1.35);
    cloak.addColorStop(0, '#2a8a94');
    cloak.addColorStop(1, '#124e5e');
    ctx.fillStyle = cloak;
    ctx.beginPath();
    ctx.moveTo(0, -r * 1.05);
    ctx.bezierCurveTo(r * 0.95, -r * 0.55, r * (0.85 + flare / r), r * 0.7, r * 1.02, r * 1.32);
    ctx.quadraticCurveTo(0, r * 1.05, -r * 1.02, r * 1.32);
    ctx.bezierCurveTo(-r * 0.85, r * 0.7, -r * 0.95, -r * 0.55, 0, -r * 1.05);
    ctx.fill();
    ctx.strokeStyle = PALETTE.gold;
    ctx.lineWidth = Math.max(1.6, tile * 0.045);
    ctx.beginPath();
    ctx.moveTo(-r * 0.98, r * 1.28);
    ctx.quadraticCurveTo(0, r * 1.0, r * 0.98, r * 1.28);
    ctx.stroke();
    // Sash and satchel.
    ctx.strokeStyle = '#c95f3d';
    ctx.lineWidth = r * 0.34;
    ctx.beginPath();
    ctx.moveTo(-r * 0.55, -r * 0.15);
    ctx.lineTo(r * 0.6, r * 0.55);
    ctx.stroke();
    ctx.fillStyle = '#8a5a33';
    roundRect(r * 0.42, r * 0.42, r * 0.52, r * 0.46, 3);
    ctx.fill();
    // Hood and face in lantern light.
    ctx.fillStyle = '#15525e';
    ctx.beginPath();
    ctx.arc(0, -r * 0.92, r * 0.62, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#f2c79b';
    ctx.beginPath();
    ctx.arc(r * 0.1, -r * 0.88, r * 0.42, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#3a2418';
    ctx.beginPath();
    ctx.arc(r * 0.02, -r * 1.06, r * 0.44, Math.PI * 0.95, Math.PI * 1.95);
    ctx.fill();
    ctx.fillStyle = '#241a12';
    ctx.beginPath();
    ctx.arc(r * 0.26, -r * 0.88, r * 0.07, 0, Math.PI * 2);
    ctx.fill();
    // Arm out to the lantern, swinging with her stride.
    const swing = p.moving ? Math.sin(p.lanternSwing) * 0.35 : Math.sin(run.now * 1.7) * 0.08;
    const handX = r * 0.95;
    const handY = -r * 0.05 + Math.sin(swing) * r * 0.3;
    ctx.strokeStyle = '#15525e';
    ctx.lineWidth = r * 0.34;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(r * 0.45, -r * 0.35);
    ctx.lineTo(handX, handY);
    ctx.stroke();
    ctx.restore();
    // The lantern itself, unflipped so its glow stays round.
    drawLanternIcon(c.x + flip * r * 1.25, c.y - bob + r * 0.35 + Math.sin(swing) * r * 0.3, Math.max(9, tile * 0.34), run.now);
    ctx.globalAlpha = 1;
  }

  function drawParticles(run) {
    const { tile } = transform;
    for (const p of run.court.particles) {
      const c = tileCentre(p.x, p.y);
      const fade = 1 - p.life / p.ttl;
      ctx.globalAlpha = Math.max(0, fade);
      ctx.fillStyle = p.colour;
      ctx.beginPath();
      ctx.arc(c.x, c.y, Math.max(1.5, p.size * tile), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  function drawLanternLight(run) {
    const { court } = run;
    const { tile } = transform;
    const c = tileCentre(court.player.x, court.player.y);
    const flicker = 0.92 + 0.08 * Math.sin(run.now * 11) * Math.sin(run.now * 4.7);
    const flareBoost = run.now < court.flareFlashUntil ? 2.1 : 1;
    const radius = tile * 4.6 * flicker * flareBoost;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const light = ctx.createRadialGradient(c.x, c.y, 0, c.x, c.y, radius);
    light.addColorStop(0, 'rgba(255,196,96,0.34)');
    light.addColorStop(0.55, 'rgba(255,170,80,0.13)');
    light.addColorStop(1, 'rgba(255,170,80,0)');
    ctx.fillStyle = light;
    ctx.fillRect(c.x - radius, c.y - radius, radius * 2, radius * 2);
    ctx.restore();
    // Gentle vignette so the court edges drown a little.
    const vig = ctx.createRadialGradient(VIEW.width / 2, VIEW.height / 2, VIEW.height * 0.42, VIEW.width / 2, VIEW.height / 2, VIEW.width * 0.72);
    vig.addColorStop(0, 'rgba(3,10,16,0)');
    vig.addColorStop(1, 'rgba(3,10,16,0.38)');
    ctx.fillStyle = vig;
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  }

  // ---- side panel: the chart that fills as you go -------------------------
  function drawPanel(run) {
    const { court } = run;
    ctx.save();
    panelRect(PANEL.x - 6, PANEL.y - 10, PANEL.width + 12, PANEL.height + 20, 'rgba(9,32,45,0.94)');
    const x = PANEL.x + 12;
    const w = PANEL.width - 24;
    ctx.textBaseline = 'middle';

    ctx.fillStyle = PALETTE.parchment;
    ctx.font = `700 19px ${FONTS.display}`;
    ctx.textAlign = 'left';
    ctx.fillText('The Chart', x, PANEL.y + 16);
    ctx.fillStyle = PALETTE.parchmentDim;
    ctx.font = `12.5px ${FONTS.body}`;
    ctx.fillText('Fills in as your lantern explores', x, PANEL.y + 38);

    drawMinimap(run, x, PANEL.y + 54, w, 196);

    const share = chartShare(run);
    ctx.fillStyle = PALETTE.portal;
    ctx.font = `700 15px ${FONTS.body}`;
    ctx.fillText(`Charted ${Math.round(share * 100)}% of this court`, x, PANEL.y + 272);
    // Chart progress bar.
    roundRect(x, PANEL.y + 286, w, 10, 5);
    ctx.fillStyle = 'rgba(95,242,208,0.16)';
    ctx.fill();
    if (share > 0) {
      roundRect(x, PANEL.y + 286, Math.max(10, w * share), 10, 5);
      ctx.fillStyle = PALETTE.portalDeep;
      ctx.fill();
    }

    // Objective card.
    let y = PANEL.y + 322;
    ctx.fillStyle = PALETTE.goldSoft;
    ctx.font = `700 13px ${FONTS.body}`;
    ctx.fillText('OBJECTIVE', x, y);
    ctx.fillStyle = PALETTE.parchment;
    ctx.font = `15px ${FONTS.body}`;
    const objective = court.gateOpen
      ? 'Gate open — reach the EXIT!'
      : `Find ${court.keys.length - court.keysHeld} more Sun Key${court.keys.length - court.keysHeld === 1 ? '' : 's'}, then the Tide Gate.`;
    wrapText(objective, x, y + 22, w, 20);

    // Run card: par, shards, best.
    y += 74;
    ctx.fillStyle = PALETTE.goldSoft;
    ctx.font = `700 13px ${FONTS.body}`;
    ctx.fillText('THIS RUN', x, y);
    const rows = [
      ['Par time', formatTime(court.spec.par)],
      ['Glow shards', `${court.shardsHeld} / ${court.shards.length}`],
      ['Chalk marks', String(court.chalk.size)],
      ['Courts cleared', `${run.courtsCleared} / 5`],
    ];
    if (run.best) rows.push(['Best full run', formatTime(run.best.time)]);
    ctx.font = `14.5px ${FONTS.body}`;
    rows.forEach(([label, value], i) => {
      const ry = y + 22 + i * 21;
      ctx.fillStyle = PALETTE.parchmentDim;
      ctx.textAlign = 'left';
      ctx.fillText(label, x, ry);
      ctx.fillStyle = PALETTE.parchment;
      ctx.font = `700 14.5px ${FONTS.mono}`;
      ctx.textAlign = 'right';
      ctx.fillText(value, x + w, ry);
      ctx.font = `14.5px ${FONTS.body}`;
    });

    // Legend, so every mark on the court explains itself.
    y = PANEL.y + PANEL.height - 86;
    ctx.textAlign = 'left';
    ctx.fillStyle = PALETTE.goldSoft;
    ctx.font = `700 13px ${FONTS.body}`;
    ctx.fillText('LEGEND', x, y);
    const legend = [
      [PALETTE.gold, 'Sun Key — unseals the gate'],
      [PALETTE.portal, 'Tide Gate — the way out'],
      [PALETTE.wisp, 'Court wisp — costs 8s + a heart'],
      ['#5ff2d0', 'Glow shard — +25, hides in dead ends'],
    ];
    ctx.font = `13.5px ${FONTS.body}`;
    legend.forEach(([colour, label], i) => {
      const ly = y + 22 + i * 20;
      ctx.fillStyle = colour;
      ctx.beginPath();
      ctx.arc(x + 6, ly, 5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = PALETTE.parchment;
      ctx.fillText(label, x + 20, ly);
    });
    ctx.restore();
  }

  function drawMinimap(run, x, y, w, h) {
    const { court } = run;
    const { grid } = court;
    ctx.save();
    roundRect(x, y, w, h, 10);
    ctx.fillStyle = '#071a26';
    ctx.fill();
    ctx.strokeStyle = PALETTE.panelEdge;
    ctx.stroke();
    ctx.clip();
    const cell = Math.min(w / grid.cols, h / grid.rows);
    const ox = x + (w - cell * grid.cols) / 2;
    const oy = y + (h - cell * grid.rows) / 2;
    // Only charted ground exists on the chart. Unexplored court is blank
    // parchment-dark — the map literally fills as you go.
    for (let ty = 0; ty < grid.rows; ty++) {
      for (let tx = 0; tx < grid.cols; tx++) {
        if (!court.explored.has(tileKey(tx, ty))) continue;
        ctx.fillStyle = grid.tiles[ty][tx] === WALL ? '#3d6a7d' : '#c9a86a';
        ctx.fillRect(ox + tx * cell, oy + ty * cell, cell + 0.5, cell + 0.5);
      }
    }
    const dot = (tx, ty, colour, r) => {
      ctx.fillStyle = colour;
      ctx.beginPath();
      ctx.arc(ox + (tx + 0.5) * cell, oy + (ty + 0.5) * cell, r, 0, Math.PI * 2);
      ctx.fill();
    };
    court.keys.forEach((key, i) => {
      if (!court.keysTaken.has(i) && court.explored.has(tileKey(key.x, key.y))) {
        dot(key.x, key.y, PALETTE.gold, Math.max(3, cell * 0.42));
      }
    });
    // The gate is charted the moment its keys are all held — a promise.
    if (court.gateOpen || court.explored.has(tileKey(court.gate.x, court.gate.y))) {
      const pulse = 0.5 + 0.5 * Math.sin(run.now * 4);
      dot(court.gate.x, court.gate.y, PALETTE.portal, Math.max(3.5, cell * (0.45 + pulse * 0.2)));
    }
    for (const k of court.chalk) dot(k % 4096, Math.floor(k / 4096), PALETTE.chalk, 2);
    // Bearer: a bright lantern dot with a halo.
    const px = ox + (court.player.x + 0.5) * cell;
    const py = oy + (court.player.y + 0.5) * cell;
    const halo = ctx.createRadialGradient(px, py, 0, px, py, 16);
    halo.addColorStop(0, 'rgba(255,200,87,0.65)');
    halo.addColorStop(1, 'rgba(255,200,87,0)');
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(px, py, 16, 0, Math.PI * 2);
    ctx.fill();
    dot(court.player.x, court.player.y, '#fff3d6', Math.max(3, cell * 0.4));
    ctx.restore();
  }

  function wrapText(text, x, y, maxWidth, lineHeight) {
    const words = text.split(' ');
    let line = '';
    let cy = y;
    for (const word of words) {
      const trial = line ? `${line} ${word}` : word;
      if (ctx.measureText(trial).width > maxWidth && line) {
        ctx.fillText(line, x, cy);
        line = word;
        cy += lineHeight;
      } else line = trial;
    }
    if (line) ctx.fillText(line, x, cy);
    return cy;
  }

  function drawToast(run) {
    if (!run.toast || run.now > run.toastUntil || run.mode !== MODES.PLAYING) return;
    ctx.save();
    ctx.font = `600 16px ${FONTS.body}`;
    const w = ctx.measureText(run.toast).width + 40;
    const x = FIELD.x + (FIELD.width - w) / 2;
    const y = FIELD.y + FIELD.height - 34;
    roundRect(x, y, w, 34, 17);
    ctx.fillStyle = 'rgba(7,24,34,0.92)';
    ctx.fill();
    ctx.strokeStyle = PALETTE.gold;
    ctx.lineWidth = 1.2;
    ctx.stroke();
    ctx.fillStyle = PALETTE.parchment;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(run.toast, FIELD.x + FIELD.width / 2, y + 18);
    ctx.restore();
  }

  // ---- overlays -----------------------------------------------------------
  function overlayCard(width, height) {
    ctx.save();
    ctx.fillStyle = 'rgba(4,14,21,0.62)';
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    const x = (VIEW.width - width) / 2;
    const y = (VIEW.height - height) / 2;
    roundRect(x, y, width, height, 20);
    const grad = ctx.createLinearGradient(x, y, x, y + height);
    grad.addColorStop(0, 'rgba(16,52,70,0.97)');
    grad.addColorStop(1, 'rgba(9,32,45,0.97)');
    ctx.fillStyle = grad;
    ctx.fill();
    ctx.strokeStyle = PALETTE.gold;
    ctx.lineWidth = 1.6;
    ctx.stroke();
    ctx.restore();
    return { x, y, width, height };
  }

  function drawTitle(run) {
    const card = overlayCard(760, 520);
    const cx = VIEW.width / 2;
    ctx.save();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    drawLanternIcon(cx, card.y + 78, 30, run.now);
    ctx.fillStyle = PALETTE.parchment;
    ctx.font = `700 47px ${FONTS.display}`;
    ctx.fillText('Lantern of the', cx, card.y + 148);
    ctx.fillStyle = PALETTE.goldSoft;
    ctx.fillText('Sunken Court', cx, card.y + 202);
    ctx.fillStyle = PALETTE.parchmentDim;
    ctx.font = `italic 17px ${FONTS.display}`;
    ctx.fillText(TEXT.subtitle, cx, card.y + 244);
    ctx.fillStyle = PALETTE.parchment;
    ctx.font = `16.5px ${FONTS.body}`;
    const lines = [
      'Gather every Sun Key to unseal the Tide Gate, then escape.',
      'Your lantern charts the map as you explore — dead ends hide',
      'glow shards, court wisps guard the shortcuts, and the clock',
      'and step counter judge every run. Five courts, each deeper.',
    ];
    lines.forEach((line, i) => ctx.fillText(line, cx, card.y + 286 + i * 25));
    // The invitation, pulsing gently.
    const pulse = 0.72 + 0.28 * Math.sin(run.now * 3);
    roundRect(cx - 190, card.y + 402, 380, 52, 26);
    ctx.fillStyle = `rgba(255,200,87,${pulse})`;
    ctx.fill();
    ctx.fillStyle = '#3a2703';
    ctx.font = `800 19px ${FONTS.body}`;
    ctx.fillText('Press ENTER or click to begin', cx, card.y + 429);
    ctx.fillStyle = PALETTE.parchmentDim;
    ctx.font = `13.5px ${FONTS.body}`;
    ctx.fillText('WASD / arrows or click to walk · Shift sprint · F flare · Space chalk · H help', cx, card.y + 484);
    if (run.best) {
      ctx.fillStyle = PALETTE.portal;
      ctx.fillText(`Best full run: ${formatTime(run.best.time)} · ${run.best.steps} steps · ${run.best.score} pts`, cx, card.y + 508 - 14);
    }
    ctx.restore();
  }

  function drawHelp(run) {
    const card = overlayCard(620, 520);
    const cx = VIEW.width / 2;
    ctx.save();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = PALETTE.goldSoft;
    ctx.font = `700 34px ${FONTS.display}`;
    ctx.fillText('How to escape the court', cx, card.y + 52);
    ctx.font = `15.5px ${FONTS.body}`;
    ctx.fillStyle = PALETTE.parchment;
    const intro = [
      'Every court is a locked labyrinth. Sun Keys unseal the',
      'Tide Gate; wisps cost you a heart, 8 seconds, and send',
      'you back to the last key. Sprinting is loud — wisps hear it.',
      'Flares chart a wide circle and stun wisps. Chalk marks',
      'your own route. Charting more of the court scores more.',
    ];
    intro.forEach((line, i) => ctx.fillText(line, cx, card.y + 96 + i * 23));
    let y = card.y + 232;
    for (const [keys, what] of CONTROLS) {
      ctx.textAlign = 'right';
      ctx.fillStyle = PALETTE.gold;
      ctx.font = `700 14.5px ${FONTS.mono}`;
      ctx.fillText(keys, cx - 16, y);
      ctx.textAlign = 'left';
      ctx.fillStyle = PALETTE.parchment;
      ctx.font = `14.5px ${FONTS.body}`;
      ctx.fillText(what, cx + 16, y);
      y += 26;
    }
    ctx.textAlign = 'center';
    ctx.fillStyle = PALETTE.parchmentDim;
    ctx.font = `13.5px ${FONTS.body}`;
    ctx.fillText('Press H or Esc to return to the court', cx, card.y + card.height - 30);
    ctx.restore();
  }

  function drawPause(run) {
    const card = overlayCard(460, 260);
    const cx = VIEW.width / 2;
    ctx.save();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    drawLanternIcon(cx, card.y + 62, 22, run.now);
    ctx.fillStyle = PALETTE.parchment;
    ctx.font = `700 36px ${FONTS.display}`;
    ctx.fillText('The lantern rests', cx, card.y + 122);
    ctx.fillStyle = PALETTE.parchmentDim;
    ctx.font = `15.5px ${FONTS.body}`;
    ctx.fillText(`Court time ${formatTime(run.court.time)} · ${run.court.steps} steps · charted ${Math.round(chartShare(run) * 100)}%`, cx, card.y + 160);
    ctx.fillText('Press P or Esc to walk on · R restarts the court', cx, card.y + 204);
    ctx.restore();
  }

  function statRows(run, rows, cx, y) {
    ctx.save();
    ctx.textBaseline = 'middle';
    rows.forEach(([label, value], i) => {
      const ry = y + i * 30;
      ctx.textAlign = 'right';
      ctx.fillStyle = PALETTE.parchmentDim;
      ctx.font = `15.5px ${FONTS.body}`;
      ctx.fillText(label, cx - 14, ry);
      ctx.textAlign = 'left';
      ctx.fillStyle = PALETTE.parchment;
      ctx.font = `700 16.5px ${FONTS.mono}`;
      ctx.fillText(value, cx + 14, ry);
    });
    ctx.restore();
  }

  function drawCourtClear(run) {
    const { court } = run;
    const card = overlayCard(640, 500);
    const cx = VIEW.width / 2;
    ctx.save();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = PALETTE.portal;
    ctx.font = `700 40px ${FONTS.display}`;
    ctx.fillText('Through the Tide Gate!', cx, card.y + 58);
    ctx.fillStyle = PALETTE.goldSoft;
    ctx.font = `italic 18px ${FONTS.display}`;
    ctx.fillText(`${court.spec.name} — ${courtMedal(court)}`, cx, card.y + 98);
    ctx.restore();
    const b = court.clearBreakdown ?? { parBonus: 0, heartBonus: 0, chartBonus: 0 };
    statRows(run, [
      ['Court time', `${formatTime(court.time)}  (par ${formatTime(court.spec.par)})`],
      ['Steps taken', String(court.steps)],
      ['Charted', `${Math.round(chartShare(run) * 100)}%  (+${b.chartBonus})`],
      ['Glow shards', `${court.shardsHeld} / ${court.shards.length}`],
      ['Hearts kept', `${court.hearts}  (+${b.heartBonus})`],
      ['Par bonus', `+${b.parBonus}`],
      ['Score so far', String(run.score)],
    ], cx, card.y + 150);
    ctx.save();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const pulse = 0.72 + 0.28 * Math.sin(run.now * 3);
    roundRect(cx - 210, card.y + card.height - 78, 420, 50, 25);
    ctx.fillStyle = `rgba(95,242,208,${pulse})`;
    ctx.fill();
    ctx.fillStyle = '#06332b';
    ctx.font = `800 18px ${FONTS.body}`;
    ctx.fillText('Press ENTER for the next court', cx, card.y + card.height - 52);
    ctx.restore();
  }

  function drawGameOver(run) {
    const card = overlayCard(620, 440);
    const cx = VIEW.width / 2;
    ctx.save();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#ff9a9a';
    ctx.font = `700 42px ${FONTS.display}`;
    ctx.fillText('The lantern goes out', cx, card.y + 66);
    ctx.fillStyle = PALETTE.parchmentDim;
    ctx.font = `italic 16.5px ${FONTS.display}`;
    ctx.fillText('The wisps keep this court — this time.', cx, card.y + 108);
    ctx.restore();
    statRows(run, [
      ['Reached', run.court.spec.name],
      ['Run time', formatTime(run.totalTime)],
      ['Steps taken', String(run.totalSteps)],
      ['Courts cleared', `${run.courtsCleared} / 5`],
      ['Final score', String(run.score)],
    ], cx, card.y + 160);
    ctx.save();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    roundRect(cx - 200, card.y + card.height - 78, 400, 50, 25);
    ctx.fillStyle = PALETTE.gold;
    ctx.fill();
    ctx.fillStyle = '#3a2703';
    ctx.font = `800 18px ${FONTS.body}`;
    ctx.fillText('Press ENTER to try again', cx, card.y + card.height - 52);
    ctx.restore();
  }

  function drawVictory(run) {
    const card = overlayCard(680, 520);
    const cx = VIEW.width / 2;
    ctx.save();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    drawLanternIcon(cx, card.y + 66, 26, run.now);
    ctx.fillStyle = PALETTE.goldSoft;
    ctx.font = `700 44px ${FONTS.display}`;
    ctx.fillText('Dawn over the Sunken Court', cx, card.y + 128);
    ctx.fillStyle = PALETTE.parchmentDim;
    ctx.font = `italic 17px ${FONTS.display}`;
    ctx.fillText('Five gates, one lantern, and the tide let you go.', cx, card.y + 168);
    ctx.restore();
    statRows(run, [
      ['Full run time', formatTime(run.totalTime)],
      ['Total steps', String(run.totalSteps)],
      ['Courts cleared', '5 / 5'],
      ['Final score', String(run.score)],
      ['Best run', run.best ? formatTime(run.best.time) : formatTime(run.totalTime)],
    ], cx, card.y + 216);
    ctx.save();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const pulse = 0.72 + 0.28 * Math.sin(run.now * 3);
    roundRect(cx - 220, card.y + card.height - 80, 440, 52, 26);
    ctx.fillStyle = `rgba(255,200,87,${pulse})`;
    ctx.fill();
    ctx.fillStyle = '#3a2703';
    ctx.font = `800 18px ${FONTS.body}`;
    ctx.fillText('Press ENTER to run it faster', cx, card.y + card.height - 53);
    ctx.restore();
  }

  return { draw, pixelToTile, layout };
}
