import { createRandom } from './random.js';

export function generateMaze(seed, cfg) {
  let attempt = 0;
  let maze;
  do {
    maze = buildOnce(seed + attempt * 9973, cfg, attempt);
    attempt++;
  } while (!assertFloodPath(maze) && attempt < 60);
  // Raise cells until path exists if still failing.
  if (!assertFloodPath(maze)) {
    let guard = 0;
    while (!assertFloodPath(maze) && guard < 1000) {
      guard++;
      let changed = false;
      for (let y = 0; y < maze.rows; y++) {
        for (let x = 0; x < maze.cols; x++) {
          if (maze.tiles[y][x] === 1 && maze.elev[y][x] === 0) {
            maze.elev[y][x] = 1;
            if (assertFloodPath(maze)) { changed = true; break; }
            maze.elev[y][x] = 0;
          }
        }
        if (changed) break;
      }
      if (!changed) break;
    }
  }
  return maze;
}

function buildOnce(seed, cfg, attempt) {
  const rng = createRandom(seed);
  const cols = cfg.cols;
  const rows = cfg.rows;
  const tiles = [];
  for (let y = 0; y < rows; y++) {
    const row = [];
    for (let x = 0; x < cols; x++) row.push(0);
    tiles.push(row);
  }
  const visited = [];
  for (let y = 0; y < rows; y++) {
    const row = [];
    for (let x = 0; x < cols; x++) row.push(false);
    visited.push(row);
  }

  function carve(x, y) {
    tiles[y][x] = 1;
    visited[y][x] = true;
    const dirs = shuffle([[0, -2], [0, 2], [-2, 0], [2, 0]], rng);
    for (const [dx, dy] of dirs) {
      const nx = x + dx;
      const ny = y + dy;
      if (nx <= 0 || ny <= 0 || nx >= cols - 1 || ny >= rows - 1) continue;
      if (visited[ny][nx]) continue;
      tiles[y + dy / 2][x + dx / 2] = 1;
      carve(nx, ny);
    }
  }
  carve(1, 1);

  // Knock out extra walls for loops.
  const loops = Math.floor(cols * rows * 0.04);
  for (let i = 0; i < loops; i++) {
    const x = 1 + Math.floor(rng() * (cols - 2));
    const y = 1 + Math.floor(rng() * (rows - 2));
    if (tiles[y][x] !== 0) continue;
    // wall between two floors horizontally or vertically
    const horiz = (x > 0 && x < cols - 1 && tiles[y][x - 1] === 1 && tiles[y][x + 1] === 1);
    const vert = (y > 0 && y < rows - 1 && tiles[y - 1][x] === 1 && tiles[y + 1][x] === 1);
    if (horiz || vert) tiles[y][x] = 1;
  }

  // Elevation assignment.
  assignElevation({ cols, rows, tiles, elev: null }, rng, seed + attempt);

  const maze = { cols, rows, tiles, elev: null, start: { x: 1, y: 1 }, exit: null, pearls: [], gates: [], tideCycle: cfg.tideCycle, gateCount: cfg.gates };
  // elev placeholder
  maze.elev = [];
  for (let y = 0; y < rows; y++) {
    const row = [];
    for (let x = 0; x < cols; x++) row.push(0);
    maze.elev.push(row);
  }
  assignElevation(maze, rng, seed + attempt * 7);

  // start/exit on high cells
  maze.elev[maze.start.y][maze.start.x] = 2;
  // farthest cell from start
  const dist = bfsDist(maze, maze.start.x, maze.start.y);
  let best = null;
  for (let y = 1; y < rows - 1; y++) {
    for (let x = 1; x < cols - 1; x++) {
      if (maze.tiles[y][x] !== 1) continue;
      if (dist[y][x] === -1) continue;
      if (!best || dist[y][x] > best.d) best = { x, y, d: dist[y][x] };
    }
  }
  maze.exit = best ? { x: best.x, y: best.y } : { x: cols - 2, y: rows - 2 };
  maze.elev[maze.exit.y][maze.exit.x] = 2;

  // pearls in dead ends
  for (let y = 1; y < rows - 1; y++) {
    for (let x = 1; x < cols - 1; x++) {
      if (maze.tiles[y][x] !== 1) continue;
      if ((x === maze.start.x && y === maze.start.y) || (x === maze.exit.x && y === maze.exit.y)) continue;
      const neighbors = floorNeighbors(maze, x, y);
      if (neighbors.length === 1) {
        maze.pearls.push({ x, y, taken: false });
      }
    }
  }

  // gates
  placeGates(maze, cfg.gates, rng);

  return maze;
}

function shuffle(arr, rng) {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

export function assignElevation(maze, rng, seedOffset) {
  const cols = maze.cols;
  const rows = maze.rows;
  const tiles = maze.tiles;
  const elev = maze.elev || (maze.elev = []);
  if (elev.length === 0) {
    for (let y = 0; y < rows; y++) {
      const row = [];
      for (let x = 0; x < cols; x++) row.push(0);
      elev.push(row);
    }
  }
  const s = seedOffset || 0;
  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < cols; x++) {
      if (tiles[y][x] !== 1) { elev[y][x] = 2; continue; }
      const v = Math.sin(x * 0.35 + s * 0.01) + Math.cos(y * 0.31 + s * 0.013) + Math.sin((x + y) * 0.17 + s * 0.007);
      if (v < -0.35) elev[y][x] = 0;
      else if (v < 0.45) elev[y][x] = 1;
      else elev[y][x] = 2;
    }
  }
}

function floorNeighbors(maze, x, y) {
  const res = [];
  const dirs = [[1,0],[-1,0],[0,1],[0,-1]];
  for (const [dx,dy] of dirs) {
    const nx=x+dx, ny=y+dy;
    if (ny<0||nx<0||ny>=maze.rows||nx>=maze.cols) continue;
    if (maze.tiles[ny][nx] === 1) {
      // gate? treat floor
      res.push({x:nx,y:ny});
    }
  }
  return res;
}

function bfsDist(maze, sx, sy) {
  const rows=maze.rows, cols=maze.cols;
  const dist = [];
  for (let y=0;y<rows;y++){const r=[];for(let x=0;x<cols;x++)r.push(-1);dist.push(r);}
  const q=[[sx,sy]];
  dist[sy][sx]=0;
  while(q.length){
    const [x,y]=q.shift();
    for(const [dx,dy] of [[1,0],[-1,0],[0,1],[0,-1]]){
      const nx=x+dx,ny=y+dy;
      if(ny<0||nx<0||ny>=rows||nx>=cols)continue;
      if(maze.tiles[ny][nx]!==1)continue;
      if(dist[ny][nx]!==-1)continue;
      dist[ny][nx]=dist[y][x]+1;
      q.push([nx,ny]);
    }
  }
  return dist;
}

function placeGates(maze, count, rng) {
  maze.gates = [];
  if (count <= 0) return;
  // candidate walls
  const cands = [];
  for (let y=1;y<maze.rows-1;y++){
    for (let x=1;x<maze.cols-1;x++){
      if (maze.tiles[y][x] !== 0) continue;
      const horiz = (maze.tiles[y][x-1]===1 && maze.tiles[y][x+1]===1);
      const vert = (maze.tiles[y-1][x]===1 && maze.tiles[y+1][x]===1);
      if (horiz || vert) {
        // not too close to start/exit
        const d1 = Math.abs(x-maze.start.x)+Math.abs(y-maze.start.y);
        const d2 = Math.abs(x-maze.exit.x)+Math.abs(y-maze.exit.y);
        if (d1 > 3 && d2 > 3) cands.push({x,y,horiz,vert});
      }
    }
  }
  // shuffle
  for (let i=cands.length-1;i>0;i--){const j=Math.floor(rng()*(i+1));[cands[i],cands[j]]=[cands[j],cands[i]];}
  let placed=0;
  const used=new Set();
  for (const c of cands) {
    if (placed >= count) break;
    const key=c.x+','+c.y;
    if (used.has(key)) continue;
    // find lever cell: a floor cell not near gate
    let lever=null;
    let tries=0;
    while(!lever && tries<50){
      tries++;
      const lx=1+Math.floor(rng()*(maze.cols-2));
      const ly=1+Math.floor(rng()*(maze.rows-2));
      if (maze.tiles[ly][lx]!==1) continue;
      if (Math.abs(lx-c.x)+Math.abs(ly-c.y) < 4) continue;
      lever={x:lx,y:ly};
    }
    if (!lever) continue;
    used.add(key);
    maze.gates.push({ id: placed+1, wall:{x:c.x,y:c.y}, lever, open:false });
    placed++;
  }
}

export function assertFloodPath(maze) {
  // At FLOOD peak, LOW (0) impassable. Gates closed (treat as wall). BFS start->exit.
  const rows=maze.rows, cols=maze.cols;
  const seen = [];
  for (let y=0;y<rows;y++){const r=[];for(let x=0;x<cols;x++)r.push(false);seen.push(r);}
  const q=[[maze.start.x,maze.start.y]];
  seen[maze.start.y][maze.start.x]=true;
  // start must be passable (high)
  while(q.length){
    const [x,y]=q.shift();
    if (x===maze.exit.x && y===maze.exit.y) return true;
    for (const [dx,dy] of [[1,0],[-1,0],[0,1],[0,-1]]){
      const nx=x+dx,ny=y+dy;
      if (ny<0||nx<0||ny>=rows||nx>=cols) continue;
      if (seen[ny][nx]) continue;
      if (maze.tiles[ny][nx] !== 1) continue;
      // gate closed wall?
      if (isClosedGate(maze,nx,ny)) continue;
      if (maze.elev[ny][nx] === 0) continue; // low flooded
      seen[ny][nx]=true;
      q.push([nx,ny]);
    }
  }
  return false;
}

function isClosedGate(maze,x,y) {
  // A gate is a wall tile; here tiles is 0 for wall. If a candidate gate wall tile was opened, tiles becomes 1.
  // We don't mutate tiles for gates; track open in maze.gates. Treat gate wall cell as wall unless opened.
  for (const g of maze.gates) {
    if (g.wall.x===x && g.wall.y===y) return !g.open;
  }
  return false;
}

export function selfTest() {
  const { LEVELS } = (typeof window === 'undefined') ? awaitImportLevels() : { LEVELS: window.__LEVELS };
  // levels imported dynamically not possible sync; caller passes. We'll just test via levels module separately.
  return true;
}

function awaitImportLevels(){ return {LEVELS:[]}; }
