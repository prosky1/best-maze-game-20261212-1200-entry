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
    // place keeper on a shallow cell near maze center for wading
    let found = null;
    const cx = Math.floor(maze.cols / 2), cy = Math.floor(maze.rows / 2);
    for (let r = 0; r < 10 && !found; r++) {
      for (let y = cy - r; y <= cy + r && !found; y++) {
        for (let x = cx - r; x <= cx + r && !found; x++) {
          if (y<0||x<0||y>=maze.rows||x>=maze.cols) continue;
          if (maze.tiles[y][x]===1 && maze.elev[y][x]===1) found = {x,y};
        }
      }
    }
    if (!found) found = { x: maze.start.x, y: maze.start.y };
    game.keeper = { x: found.x + 0.5, y: found.y + 0.5 };
    game.explored = new Set();
    game.trail = [];
    game.pearls = 0;
    game.totalPearls = maze.pearls.length;
    game.steps = 47;
    game.score = 240;
    game.time = 14.2;
    game.levelStart = 0;
    game.levelStartSteps = 0;
    game.tideTime = maze.tideCycle * 0.5 + 2; // FLOOD
    game.state = 'play';
    // chart ~42%
    chartCell(maze, game.explored, Math.floor(game.keeper.x), Math.floor(game.keeper.y), 4);
    for (let y = 0; y < maze.rows; y++) {
      for (let x = 0; x < maze.cols; x++) {
        if (maze.tiles[y][x] === 1 && (x * 7 + y * 13) % 5 === 0) game.explored.add(x+','+y);
      }
    }
    const floorCount = countFloor(maze);
    while (game.explored.size > floorCount * 0.42) {
      const it = game.explored.values().next().value;
      game.explored.delete(it);
    }
    // chart a pearl in a dead end
    if (maze.pearls.length) {
      const p = maze.pearls[0];
      game.explored.add(p.x+','+p.y);
    }
    game.lastDry = { x: game.keeper.x, y: game.keeper.y };
    game.particles = [];
    for (let i=0;i<8;i++) game.particles.push({x:game.keeper.x,y:game.keeper.y,vx:(Math.random()-0.5)*2,vy:(Math.random()-0.5)*2,life:1.0,color:'#ffffff'});
    return;
  }
  if (name === 'gate') {
    const cfg = LEVELS[1];
    const maze = generateMaze(34, cfg);
    game.maze = maze;
    game.seed = 34;
    game.levelIndex = 1;
    game.explored = new Set();
    game.trail = [];
    game.pearls = 1;
    game.totalPearls = maze.pearls.length;
    game.steps = 88;
    game.score = 340;
    game.time = 32.5;
    game.levelStart = 0;
    game.levelStartSteps = 0;
    game.tideTime = 4;
    game.state = 'play';
    if (maze.gates.length) {
      const g = maze.gates[0];
      g.open = false;
      game.keeper = { x: g.lever.x + 0.5, y: g.lever.y + 0.5 };
    } else {
      game.keeper = { x: 1.5, y: 1.5 };
    }
    chartCell(maze, game.explored, Math.floor(game.keeper.x), Math.floor(game.keeper.y), 5);
    if (maze.gates.length) chartCell(maze, game.explored, maze.gates[0].wall.x, maze.gates[0].wall.y, 2);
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
    game.score = 1240;
    game.totalPearlsAll = 7;
    game.mapCharted = 64;
    game.levelTimes = [48.2, 52.1, 56.1];
    game.levelSteps = [168, 172, 172];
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
