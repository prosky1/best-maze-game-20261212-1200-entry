import { LEVELS } from './levels.js';
import { generateMaze } from './maze-gen.js';
import { chartCell } from './minimap.js';

export function stageShot(name, game) {
  if (name === 'howto') {
    game.state = 'title';
    return;
  }
  if (name === 'cover') {
    const cfg = LEVELS[0];
    const maze = generateMaze(7, cfg);
    game.maze = maze;
    game.seed = 7;
    game.levelIndex = 0;
    game.keeper = { x: maze.start.x + 0.5, y: maze.start.y + 0.5 };
    // move keeper to a shallow (MID) cell for wading
    // find a mid cell near start
    let found = null;
    for (let r = 1; r < 6 && !found; r++) {
      for (let y = maze.start.y - r; y <= maze.start.y + r && !found; y++) {
        for (let x = maze.start.x - r; x <= maze.start.x + r && !found; x++) {
          if (y<0||x<0||y>=maze.rows||x>=maze.cols) continue;
          if (maze.tiles[y][x]===1 && maze.elev[y][x]===1) found = {x,y};
        }
      }
    }
    if (found) { game.keeper.x = found.x + 0.5; game.keeper.y = found.y + 0.5; }
    game.explored = new Set();
    game.trail = [];
    game.pearls = 0;
    game.totalPearls = maze.pearls.length;
    game.steps = 47;
    game.score = 240;
    game.time = 14.2;
    game.levelStart = 0;
    game.tideTime = maze.tideCycle * 0.5 + 2; // FLOOD
    game.state = 'play';
    // chart about half
    chartCell(maze, game.explored, Math.floor(game.keeper.x), Math.floor(game.keeper.y), 4);
    // expand explored to ~half by charting from start region
    for (let y = 0; y < maze.rows; y++) {
      for (let x = 0; x < maze.cols; x++) {
        if (maze.tiles[y][x] === 1 && (x + y) % 3 === 0) game.explored.add(x+','+y);
      }
    }
    // trim to about half
    const floorCount = countFloor(maze);
    while (game.explored.size > floorCount * 0.55) {
      const it = game.explored.values().next().value;
      game.explored.delete(it);
    }
    game.lastDry = { x: game.keeper.x, y: game.keeper.y };
    game.particles = [];
    for (let i=0;i<6;i++) game.particles.push({x:game.keeper.x,y:game.keeper.y,vx:(Math.random()-0.5)*1.5,vy:(Math.random()-0.5)*1.5,life:0.8,color:'#ffffff'});
    return;
  }
  if (name === 'gate') {
    const cfg = LEVELS[1];
    const maze = generateMaze(7, cfg);
    game.maze = maze;
    game.seed = 7;
    game.levelIndex = 1;
    game.keeper = { x: 1.5, y: 1.5 };
    // place keeper beside first lever
    if (maze.gates.length) {
      const g = maze.gates[0];
      game.keeper.x = g.lever.x + 0.5;
      game.keeper.y = g.lever.y + 0.5;
      g.open = true;
    }
    game.explored = new Set();
    game.trail = [];
    game.pearls = 1;
    game.totalPearls = maze.pearls.length;
    game.steps = 88;
    game.score = 340;
    game.time = 32.5;
    game.levelStart = 0;
    game.tideTime = 4;
    game.state = 'play';
    chartCell(maze, game.explored, Math.floor(game.keeper.x), Math.floor(game.keeper.y), 3);
    for (let y = 0; y < maze.rows; y++) for (let x = 0; x < maze.cols; x++) if (maze.tiles[y][x]===1 && (x+y)%2===0) game.explored.add(x+','+y);
    game.lastDry = { x: game.keeper.x, y: game.keeper.y };
    game.message = 'LEVER 1 OPENS GATE 1';
    game.messageTimer = 5;
    return;
  }
  if (name === 'end') {
    game.state = 'final';
    game.grade = 'A';
    game.time = 156.4;
    game.steps = 512;
    game.totalPearlsAll = 7;
    game.seed = 7;
    return;
  }
  // default howto
  game.state = 'title';
}

function countFloor(maze) {
  let n = 0;
  for (let y=0;y<maze.rows;y++) for (let x=0;x<maze.cols;x++) if (maze.tiles[y][x]===1) n++;
  for (const g of maze.gates) n++; // gate walls counted as floor-ish
  return Math.max(1,n);
}
