import { LEVELS } from './levels.js';
import { createRandom } from './random.js';
import { generateMaze, assertFloodPath } from './maze-gen.js';
import { tidePhaseAt, waterDepthAt } from './tide.js';
import { moveKeeper, wadeSpeed, KEEPER_RADIUS } from './player.js';
import { findPath } from './pathfind.js';
import { drawFloor, drawWalls, drawWater, drawExit, drawKeeper } from './render-maze.js';
import { drawTideGauge, drawHud } from './render-hud.js';
import { chartCell, drawMinimap } from './minimap.js';
import * as audio from './audio.js';
import { stageShot } from './screenshot-scenes.js';

const CELL = 48;
const PLAY_W = 800;
const PANEL_X = 800;
const VIEW_W = 17;
const VIEW_H = 15;

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
canvas.width = 1280;
canvas.height = 720;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
let baseSeed = Number.isInteger(seedParam) ? seedParam : (Math.floor(Math.random() * 1e9));

const game = {
  seed: baseSeed,
  state: 'title', // title, play, levelresult, final
  levelIndex: 0,
  maze: null,
  keeper: { x: 1.5, y: 1.5 },
  time: 0,
  levelStart: 0,
  steps: 0,
  pearls: 0,
  totalPearls: 0,
  score: 0,
  explored: new Set(),
  trail: [],
  lastDry: { x: 1.5, y: 1.5 },
  tideTime: 0,
  autoPath: null,
  autoIndex: 0,
  message: null,
  messageTimer: 0,
  deepCooldown: 0,
  particles: [],
  muted: false,
  levelTimes: [],
  levelSteps: [],
  levelPearls: [],
  levelCharted: [],
  mapCharted: 0,
  levelStartSteps: 0,
  totalSteps: 0,
  totalPearlsAll: 0,
  grade: '',
  pathTarget: null,
  keys: { up:false,down:false,left:false,right:false },
};

let inputDir = { x:0, y:0 };
let lastFrame = performance.now();
let deepTriggeredThis = false;

// --- input ---
window.addEventListener('keydown', (e) => {
  audio.initAudio();
  if (e.code === 'KeyW' || e.code === 'ArrowUp') { game.keys.up = true; cancelAuto(); }
  else if (e.code === 'KeyS' || e.code === 'ArrowDown') { game.keys.down = true; cancelAuto(); }
  else if (e.code === 'KeyA' || e.code === 'ArrowLeft') { game.keys.left = true; cancelAuto(); }
  else if (e.code === 'KeyD' || e.code === 'ArrowRight') { game.keys.right = true; cancelAuto(); }
  else if (e.code === 'KeyE' || e.code === 'Space') { tryLever(); }
  else if (e.code === 'KeyR') { restartLevel(); }
  else if (e.code === 'KeyM') { toggleMute(); }
  else if (e.code === 'Enter') { advance(); }
  if (['Space','ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(e.code)) e.preventDefault();
});

window.addEventListener('keyup', (e) => {
  if (e.code === 'KeyW' || e.code === 'ArrowUp') game.keys.up = false;
  else if (e.code === 'KeyS' || e.code === 'ArrowDown') game.keys.down = false;
  else if (e.code === 'KeyA' || e.code === 'ArrowLeft') game.keys.left = false;
  else if (e.code === 'KeyD' || e.code === 'ArrowRight') game.keys.right = false;
});

canvas.addEventListener('pointerdown', (e) => {
  audio.initAudio();
  const rect = canvas.getBoundingClientRect();
  const sx = (e.clientX - rect.left) * (canvas.width / rect.width);
  const sy = (e.clientY - rect.top) * (canvas.height / rect.height);
  handleClick(sx, sy);
});

function cancelAuto() { game.autoPath = null; game.pathTarget = null; }

function toggleMute() {
  game.muted = !game.muted;
  audio.setMuted(game.muted);
}

function restartLevel() {
  if (game.state === 'play') loadLevel(game.levelIndex, game.seed);
  else if (game.state === 'final') { game.seed = Math.floor(Math.random()*1e9); game.levelIndex=0; game.score=0; game.steps=0; game.time=0; game.totalPearlsAll=0; game.levelTimes=[]; game.levelSteps=[]; game.levelPearls=[]; game.levelCharted=[]; game.mapCharted=0; game.state='title'; }
}

function advance() {
  if (game.state === 'title') startGame();
  else if (game.state === 'levelresult') {
    if (game.levelIndex >= LEVELS.length - 1) finishGame();
    else { game.levelIndex++; loadLevel(game.levelIndex, game.seed); game.state = 'play'; }
  }
}

function startGame() {
  game.levelIndex = 0;
  game.score = 0;
  game.steps = 0;
  game.time = 0;
  game.totalPearlsAll = 0;
  game.levelTimes = [];
  game.levelSteps = [];
  game.levelPearls = [];
  game.levelCharted = [];
  game.mapCharted = 0;
  loadLevel(0, game.seed);
  game.state = 'play';
}

function loadLevel(index, seed) {
  const cfg = LEVELS[index];
  const maze = generateMaze(seed + index * 7919, cfg);
  game.maze = maze;
  game.keeper.x = maze.start.x + 0.5;
  game.keeper.y = maze.start.y + 0.5;
  game.explored = new Set();
  game.trail = [];
  game.lastDry = { x: game.keeper.x, y: game.keeper.y };
  game.pearls = 0;
  game.totalPearls = maze.pearls.length;
  game.tideTime = 0;
  game.autoPath = null;
  game.pathTarget = null;
  game.message = null;
  game.messageTimer = 0;
  game.deepCooldown = 0;
  game.particles = [];
  game.levelStart = game.time;
  game.levelStartSteps = game.steps;
  chartCell(game.maze, game.explored, Math.floor(game.keeper.x), Math.floor(game.keeper.y), 2);
  // self-test log (once)
  if (index === 0 && !window.__tested) {
    window.__tested = true;
    runSelfTest();
  }
}

function runSelfTest() {
  // assert flood path for several seeds per level
  for (const cfg of LEVELS) {
    for (let s = 1; s <= 5; s++) {
      const m = generateMaze(s * 100 + cfg.level, cfg);
      const ok = assertFloodPath(m);
      console.log(`self-test L${cfg.level} seed ${s}: ${ok ? 'PASS' : 'FAIL'}`);
    }
  }
}

function finishGame() {
  // grade
  const totalTime = game.time;
  const totalSteps = game.steps;
  const totalPearls = game.totalPearlsAll;
  let grade = 'C';
  if (totalTime < 120 && totalSteps < 400 && totalPearls >= game.totalPearlsAll * 0.5) grade = 'S';
  else if (totalTime < 180 && totalSteps < 600) grade = 'A';
  else if (totalTime < 260) grade = 'B';
  else grade = 'C';
  game.grade = grade;
  if (game.levelCharted.length) game.mapCharted = Math.round(game.levelCharted.reduce((a,b)=>a+b,0)/game.levelCharted.length);
  game.state = 'final';
}

function handleClick(sx, sy) {
  // title start button area
  if (game.state === 'title') {
    if (sx > 500 && sx < 780 && sy > 560 && sy < 620) { startGame(); return; }
    return;
  }
  if (game.state === 'levelresult') { advance(); return; }
  if (game.state === 'final') { restartLevel(); return; }
  // play: check lever click
  const wx = sx / CELL + getCamX();
  const wy = sy / CELL + getCamY();
  const cx = Math.floor(wx);
  const cy = Math.floor(wy);
  // lever beside?
  for (const g of game.maze.gates) {
    if (g.lever.x === cx && g.lever.y === cy) {
      const d = Math.abs(cx - Math.floor(game.keeper.x)) + Math.abs(cy - Math.floor(game.keeper.y));
      if (d <= 1.5) { pullLever(g); return; }
    }
  }
  // pathfind to clicked corridor
  if (cx >= 0 && cy >= 0 && cx < game.maze.cols && cy < game.maze.rows) {
    const g = gateAt(game.maze, cx, cy);
    const isFloor = game.maze.tiles[cy][cx] === 1 || (g && g.open);
    if (isFloor) {
      const tide = tidePhaseAt(game.tideTime, game.maze.tideCycle);
      const path = findPath(game.maze, Math.floor(game.keeper.x), Math.floor(game.keeper.y), cx, cy, tide.index);
      if (path) {
        game.autoPath = path;
        game.autoIndex = 0;
        game.pathTarget = { x: cx, y: cy };
      }
    }
  }
}

function gateAt(maze, x, y) {
  for (const g of maze.gates) if (g.wall.x === x && g.wall.y === y) return g;
  return null;
}

function tryLever() {
  if (game.state !== 'play') return;
  const kx = Math.floor(game.keeper.x);
  const ky = Math.floor(game.keeper.y);
  for (const g of game.maze.gates) {
    const d = Math.abs(g.lever.x - kx) + Math.abs(g.lever.y - ky);
    if (d <= 1.5) { pullLever(g); return; }
  }
}

function pullLever(g) {
  g.open = !g.open;
  audio.clunk();
  audio.rumble();
  game.message = `LEVER ${g.id} ${g.open ? 'OPENS' : 'CLOSES'} GATE ${g.id}`;
  game.messageTimer = 2;
  spawnParticles(game.keeper.x, game.keeper.y, 8, '#f2c94c');
}

function getCamX() {
  return Math.max(0, Math.min(game.maze.cols - VIEW_W, game.keeper.x - VIEW_W / 2));
}
function getCamY() {
  return Math.max(0, Math.min(game.maze.rows - VIEW_H, game.keeper.y - VIEW_H / 2));
}

function spawnParticles(x, y, n, color) {
  for (let i = 0; i < n; i++) {
    game.particles.push({ x, y, vx: (Math.random()-0.5)*2, vy: (Math.random()-0.5)*2, life: 0.6, color });
  }
}

function update(dt) {
  if (game.state !== 'play') return;
  game.time += dt;
  game.tideTime += dt;
  const maze = game.maze;
  const tide = tidePhaseAt(game.tideTime, maze.tideCycle);

  // deep check current cell
  const kx = Math.floor(game.keeper.x);
  const ky = Math.floor(game.keeper.y);
  const elev = maze.elev[ky]?.[kx] ?? 2;
  const depth = waterDepthAt(elev, tide.index);
  if (depth >= 2 && game.deepCooldown <= 0) {
    // shove
    game.keeper.x = game.lastDry.x;
    game.keeper.y = game.lastDry.y;
    game.time += 5;
    game.message = 'TOO DEEP';
    game.messageTimer = 2;
    audio.tooDeep();
    spawnParticles(game.lastDry.x, game.lastDry.y, 16, '#4aa3ff');
    game.deepCooldown = 1.5;
    game.autoPath = null;
    game.pathTarget = null;
  }
  if (game.deepCooldown > 0) game.deepCooldown -= dt;

  // update lastDry
  if (depth <= 0) {
    game.lastDry.x = game.keeper.x;
    game.lastDry.y = game.keeper.y;
  }

  // input vector
  let vx = 0, vy = 0;
  if (game.keys.left) vx -= 1;
  if (game.keys.right) vx += 1;
  if (game.keys.up) vy -= 1;
  if (game.keys.down) vy += 1;
  if (vx !== 0 || vy !== 0) cancelAuto();

  // auto path
  if (game.autoPath && game.autoPath.length > 0) {
    const target = game.autoPath[game.autoIndex + 1] || game.autoPath[game.autoPath.length-1];
    if (target) {
      const dx = target.x + 0.5 - game.keeper.x;
      const dy = target.y + 0.5 - game.keeper.y;
      if (Math.abs(dx) < 0.15 && Math.abs(dy) < 0.15) {
        game.autoIndex++;
        if (game.autoIndex >= game.autoPath.length - 1) { game.autoPath = null; }
      } else {
        vx = dx; vy = dy;
      }
    }
    // repath if current cell too deep
    if (depth >= 2) { /* handled shove */ }
    // check if next path cell too deep
    if (game.autoPath && game.autoIndex + 1 < game.autoPath.length) {
      const nc = game.autoPath[game.autoIndex+1];
      const nd = waterDepthAt(maze.elev[nc.y][nc.x], tide.index);
      if (nd >= 2) {
        // repath
        const p = findPath(maze, Math.floor(game.keeper.x), Math.floor(game.keeper.y), game.pathTarget.x, game.pathTarget.y, tide.index);
        if (p) game.autoPath = p; else game.autoPath = null;
        game.autoIndex = 0;
      }
    }
  }

  // if wading, splash particles
  const wasWading = depth === 1;
  moveKeeper(maze, game.keeper, vx, vy, dt, tide.index);
  const newKx = Math.floor(game.keeper.x);
  const newKy = Math.floor(game.keeper.y);
  const newDepth = waterDepthAt(maze.elev[newKy]?.[newKx] ?? 2, tide.index);
  if (newDepth === 1 && (vx!==0||vy!==0)) {
    if (Math.random() < dt * 8) {
      spawnParticles(game.keeper.x, game.keeper.y, 1, '#ffffff');
      audio.splash();
    }
  }
  // bump feedback: if movement blocked, small particle
  // (optional)

  // chart cells
  chartCell(maze, game.explored, newKx, newKy, 2);

  // trail
  if (game.trail.length === 0 || Math.hypot(game.trail[game.trail.length-1].x - game.keeper.x, game.trail[game.trail.length-1].y - game.keeper.y) > 0.5) {
    game.trail.push({ x: game.keeper.x, y: game.keeper.y });
    if (game.trail.length > 200) game.trail.shift();
  }

  // pearls
  for (const p of maze.pearls) {
    if (p.taken) continue;
    if (Math.abs(p.x + 0.5 - game.keeper.x) < 0.6 && Math.abs(p.y + 0.5 - game.keeper.y) < 0.6) {
      p.taken = true;
      game.pearls++;
      game.totalPearlsAll++;
      game.score += 100;
      audio.chime();
      spawnParticles(p.x + 0.5, p.y + 0.5, 12, '#f2c94c');
    }
  }

  // steps: count cell moves
  // increment steps when moving
  if (vx !== 0 || vy !== 0 || (game.autoPath && (game.autoPath.length>1))) {
    game.steps += dt * 2; // approximate; better count discrete
  }
  // We'll instead increment steps on cell transition tracked separately (simplify)
  // Actually count integer steps: track last cell
  if (!game._lastCell) game._lastCell = { x: newKx, y: newKy };
  if (newKx !== game._lastCell.x || newKy !== game._lastCell.y) {
    game.steps = Math.floor(game.steps) + 1;
    game._lastCell = { x: newKx, y: newKy };
  }

  // exit check
  if (newKx === maze.exit.x && newKy === maze.exit.y) {
    // level complete
    const levelTime = game.time - game.levelStart;
    game.levelTimes.push(levelTime);
    game.levelSteps.push(Math.floor(game.steps) - Math.floor(game.levelStartSteps));
    game.levelPearls.push(game.pearls);
    const pct = Math.floor(game.explored.size / countFloor(maze) * 100);
    game.levelCharted.push(pct);
    game.state = 'levelresult';
    audio.fanfare();
    spawnParticles(maze.exit.x + 0.5, maze.exit.y + 0.5, 30, '#ffd24d');
  }

  // bell at tide turn: detect phase change
  if (!game._lastPhase) game._lastPhase = tide.index;
  if (tide.index !== game._lastPhase) {
    game._lastPhase = tide.index;
    audio.bell();
    // screen-edge pulse handled by message? 
    game.message = tide.phase;
    game.messageTimer = 1.5;
  }

  if (game.messageTimer > 0) game.messageTimer -= dt;
  else game.message = null;

  // particles update
  for (const p of game.particles) {
    p.x += p.vx * dt; p.y += p.vy * dt; p.life -= dt;
  }
  game.particles = game.particles.filter((p) => p.life > 0);
}

function render() {
  ctx.fillStyle = '#0a1628';
  ctx.fillRect(0, 0, 1280, 720);

  if (game.state === 'title') {
    drawTitle();
    return;
  }
  if (game.state === 'final') {
    drawFinal();
    return;
  }
  if (game.state === 'levelresult') {
    // draw game behind
    drawPlay();
    drawLevelResult();
    return;
  }
  drawPlay();
}

function drawExitIndicator(ctx, game, maze, camX, camY) {
  const ex = maze.exit.x + 0.5;
  const ey = maze.exit.y + 0.5;
  const sx = (ex - camX) * CELL;
  const sy = (ey - camY) * CELL;
  if (sx >= 20 && sx <= PLAY_W - 20 && sy >= 20 && sy <= 720 - 20) return;
  const cx = PLAY_W / 2, cy = 360;
  const ang = Math.atan2(sy - cy, sx - cx);
  const rx = (PLAY_W / 2 - 50) / Math.max(0.001, Math.abs(Math.cos(ang)));
  const ry = (360 - 50) / Math.max(0.001, Math.abs(Math.sin(ang)));
  const r = Math.min(rx, ry);
  const ax = cx + Math.cos(ang) * r;
  const ay = cy + Math.sin(ang) * r;
  ctx.save();
  ctx.translate(ax, ay);
  ctx.rotate(ang);
  ctx.fillStyle = '#ffd24d';
  ctx.beginPath();
  ctx.moveTo(18, 0);
  ctx.lineTo(-10, 10);
  ctx.lineTo(-10, -10);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function drawPlay() {
  const maze = game.maze;
  if (!maze) return;
  const camX = getCamX();
  const camY = getCamY();
  const tide = tidePhaseAt(game.tideTime, maze.tideCycle);

  // play area clip
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, 0, PLAY_W, 720);
  ctx.clip();
  drawFloor(ctx, maze, camX, camY, CELL);
  drawWalls(ctx, maze, camX, camY, CELL);
  drawWater(ctx, maze, tide.index, game.time, camX, camY, CELL);
  // numbered levers
  for (const g of maze.gates) {
    const sx = (g.lever.x - camX) * CELL;
    const sy = (g.lever.y - camY) * CELL;
    if (sx < 0 || sy < 0 || sx > PLAY_W - CELL || sy > 720 - CELL) continue;
    ctx.fillStyle = '#ffd24d';
    ctx.font = 'bold 16px system-ui';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(g.id), sx + CELL/2, sy + CELL/2);
  }
  drawExit(ctx, maze, camX, camY, CELL, game.time);
  drawKeeper(ctx, game, camX, camY, CELL, game.time);
  // particles
  for (const p of game.particles) {
    ctx.fillStyle = p.color;
    ctx.globalAlpha = Math.max(0, p.life);
    ctx.beginPath();
    ctx.arc((p.x - camX) * CELL, (p.y - camY) * CELL, 3, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  ctx.restore();

  // HUD top
  drawHud(ctx, game, game.levelIndex + 1, LEVELS.length);

  // right panel background
  ctx.fillStyle = '#0d1a2e';
  ctx.fillRect(PANEL_X, 0, 480, 720);

  // tide gauge big on top
  drawTideGauge(ctx, tide, PANEL_X + 20, 20, 440, 120);
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';

  // minimap fills panel width, sized to maze aspect
  const mmSize = 440;
  const mmH = Math.round(mmSize * maze.rows / maze.cols);
  const mmX = PANEL_X + 20;
  const mmY = 160;
  ctx.fillStyle = '#e8d9b0';
  ctx.font = 'bold 16px system-ui';
  ctx.textAlign = 'left';
  ctx.fillText('MAP', mmX, mmY - 12);
  drawMinimap(ctx, maze, game, mmX, mmY, mmSize, mmH);
  ctx.textAlign = 'left';
  const pct = game.explored.size / countFloor(maze) * 100;
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 16px system-ui';
  ctx.fillText(`MAP ${Math.floor(pct)}% CHARTED`, mmX, mmY + mmH + 24);
  // score
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 18px system-ui';
  ctx.fillText(`SCORE ${game.score}`, mmX, mmY + mmH + 52);
  // legend
  const ly = mmY + mmH + 80;
  ctx.font = '14px system-ui';
  const legend = [
    { color: '#4fc3f7', label: 'keeper' },
    { color: '#ffd24d', label: 'exit' },
    { color: '#f2c94c', label: 'pearl' },
    { color: '#e5534b', label: 'lever + gate' },
  ];
  let yy = ly;
  for (const l of legend) {
    ctx.fillStyle = l.color;
    ctx.fillRect(mmX, yy, 14, 14);
    ctx.fillStyle = '#fff';
    ctx.textAlign = 'left';
    ctx.fillText(l.label, mmX + 22, yy + 12);
    yy += 20;
  }
  ctx.textAlign = 'left';

  // exit direction indicator
  drawExitIndicator(ctx, game, maze, camX, camY);

  // message
  if (game.message) {
    ctx.fillStyle = 'rgba(0,0,0,0.6)';
    ctx.fillRect(PLAY_W/2 - 120, 720/2 - 30, 240, 60);
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 24px system-ui';
    ctx.textAlign = 'center';
    ctx.fillText(game.message, PLAY_W/2, 720/2 + 8);
  }

  // tide turn screen-edge pulse: if message phase
}

function countFloor(maze) {
  let n = 0;
  for (let y=0;y<maze.rows;y++) for (let x=0;x<maze.cols;x++) if (maze.tiles[y][x]===1 || gateAt(maze,x,y)) n++;
  return Math.max(1,n);
}

function drawTitle() {
  ctx.fillStyle = '#0a1628';
  ctx.fillRect(0,0,1280,720);
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 56px system-ui';
  ctx.textAlign = 'center';
  ctx.fillText('TIDELOCK', 640, 120);
  ctx.font = 'bold 24px system-ui';
  ctx.fillStyle = '#9cc';
  ctx.fillText('Outrun the Flood', 640, 160);

  // rule swatches
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 20px system-ui';
  ctx.fillText('THE ONE RULE', 640, 230);
  const swatches = [
    { color: '#8a7a5a', label: 'DRY — fast' },
    { color: 'rgba(40,120,200,0.35)', label: 'SHALLOW — wade, slow' },
    { color: 'rgba(40,120,200,0.6)', label: 'TOO DEEP — swept back' },
  ];
  let sx = 360;
  for (const s of swatches) {
    ctx.fillStyle = s.color;
    ctx.fillRect(sx, 260, 60, 60);
    ctx.strokeStyle = '#fff';
    ctx.strokeRect(sx, 260, 60, 60);
    ctx.fillStyle = '#fff';
    ctx.font = '14px system-ui';
    ctx.textAlign = 'left';
    ctx.fillText(s.label, sx + 70, 295);
    sx += 0; // keep
  }
  // arrange vertically instead
  // redo cleaner
  ctx.fillStyle = '#0a1628';
  ctx.fillRect(300, 250, 680, 200);
  let yy = 260;
  for (const s of swatches) {
    ctx.fillStyle = s.color;
    ctx.fillRect(320, yy, 50, 50);
    ctx.strokeStyle = '#fff';
    ctx.strokeRect(320, yy, 50, 50);
    ctx.fillStyle = '#fff';
    ctx.font = '16px system-ui';
    ctx.textAlign = 'left';
    ctx.fillText(s.label, 380, yy + 30);
    yy += 60;
  }

  // controls
  ctx.fillStyle = '#fff';
  ctx.font = '16px system-ui';
  ctx.textAlign = 'center';
  const lines = [
    'WASD / arrows move. E or Space pulls a lever.',
    'Mouse click a corridor to walk there. Click a lever beside you to pull it.',
    'R restarts the level. M mutes. Enter / Space starts.',
    'Reach the golden lighthouse door. Pearls in dead ends +100.',
  ];
  yy = 470;
  for (const l of lines) { ctx.fillText(l, 640, yy); yy += 24; }

  // START button
  ctx.fillStyle = '#d4a017';
  ctx.fillRect(500, 560, 280, 60);
  ctx.strokeStyle = '#fff';
  ctx.strokeRect(500, 560, 280, 60);
  ctx.fillStyle = '#000';
  ctx.font = 'bold 28px system-ui';
  ctx.textAlign = 'center';
  ctx.fillText('START', 640, 598);
}

function drawLevelResult() {
  const maze = game.maze;
  const levelTime = game.time - game.levelStart + (game.levelTimes.length?0:0);
  // use stored
  const lt = game.levelTimes[game.levelTimes.length-1] || (game.time - game.levelStart);
  const pct = Math.floor(game.explored.size / countFloor(maze) * 100);
  ctx.fillStyle = 'rgba(0,0,0,0.7)';
  ctx.fillRect(0,0,1280,720);
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 40px system-ui';
  ctx.textAlign = 'center';
  ctx.fillText(`LEVEL ${game.levelIndex+1} COMPLETE`, 640, 200);
  ctx.font = '22px system-ui';
  ctx.fillText(`Time: ${lt.toFixed(1)}s`, 640, 280);
  ctx.fillText(`Steps: ${Math.floor(game.steps)}`, 640, 310);
  ctx.fillText(`Pearls: ${game.pearls}/${game.totalPearls}`, 640, 340);
  ctx.fillText(`Map charted: ${pct}%`, 640, 370);
  ctx.fillStyle = '#d4a017';
  ctx.font = 'bold 24px system-ui';
  ctx.fillText('Enter / click to continue', 640, 460);
}

function drawFinal() {
  // card
  ctx.fillStyle = '#0a1628';
  ctx.fillRect(0,0,1280,720);
  ctx.fillStyle = 'rgba(20,30,50,0.9)';
  ctx.fillRect(340, 80, 600, 560);
  ctx.strokeStyle = '#d4a017';
  ctx.lineWidth = 3;
  ctx.strokeRect(340, 80, 600, 560);
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 40px system-ui';
  ctx.textAlign = 'center';
  ctx.fillText('RESULTS', 640, 130);
  ctx.font = 'bold 72px system-ui';
  ctx.fillStyle = '#d4a017';
  ctx.fillText(game.grade, 640, 220);
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 22px system-ui';
  ctx.fillText(`Score: ${game.score}`, 640, 270);
  ctx.font = '20px system-ui';
  ctx.fillText(`Total time: ${game.time.toFixed(1)}s`, 640, 310);
  ctx.fillText(`Total steps: ${Math.floor(game.steps)}`, 640, 340);
  ctx.fillText(`Pearls: ${game.totalPearlsAll}`, 640, 370);
  ctx.fillText(`Map charted: ${game.mapCharted}%`, 640, 400);
  // per-level lines
  ctx.font = '16px system-ui';
  ctx.fillStyle = '#9cc';
  let yy = 450;
  for (let i = 0; i < game.levelTimes.length; i++) {
    const t = game.levelTimes[i] ?? 0;
    const st = game.levelSteps[i] ?? 0;
    ctx.fillText(`Level ${i + 1}: ${t.toFixed(1)}s  ${st} steps`, 640, yy);
    yy += 22;
  }
  ctx.fillStyle = '#9cc';
  ctx.font = '18px system-ui';
  ctx.fillText('R to play again (new seed)', 640, 600);
}

// --- loop ---
function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.05, (now - lastFrame) / 1000);
  lastFrame = now;
  if (game.state === 'play') update(dt);
  render();
}
// --- shot mode / normal loop ---
if (shot) {
  stageShot(shot, game);
  let painted = 0;
  function paint() {
    render();
    painted++;
    if (painted < 3) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
} else {
  requestAnimationFrame(frame);
}
