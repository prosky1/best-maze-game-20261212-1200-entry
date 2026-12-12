import { waterDepthAt } from './tide.js';

export function findPath(maze, sx, sy, tx, ty, phaseIndex) {
  const rows = maze.rows, cols = maze.cols;
  function isGateWall(x, y) {
    for (const g of maze.gates) if (g.wall.x === x && g.wall.y === y) return g;
    return null;
  }
  function passable(x, y) {
    if (y < 0 || x < 0 || y >= rows || x >= cols) return false;
    const g = isGateWall(x, y);
    if (g) {
      if (!g.open) return false;
    } else if (maze.tiles[y][x] !== 1) {
      return false;
    }
    if (waterDepthAt(maze.elev[y][x], phaseIndex) >= 2) return false;
    return true;
  }
  if (!passable(sx, sy) || !passable(tx, ty)) return null;
  const key = (x, y) => x + ',' + y;
  const gScore = new Map();
  const fScore = new Map();
  const came = new Map();
  const open = [{ x: sx, y: sy, f: 0 }];
  gScore.set(key(sx, sy), 0);
  fScore.set(key(sx, sy), Math.abs(sx - tx) + Math.abs(sy - ty));
  const closed = new Set();
  while (open.length) {
    open.sort((a, b) => a.f - b.f);
    const cur = open.shift();
    const ck = key(cur.x, cur.y);
    if (cur.x === tx && cur.y === ty) {
      const path = [];
      let k = key(tx, ty);
      while (k) {
        const [x, y] = k.split(',').map(Number);
        path.unshift({ x, y });
        k = came.get(k);
      }
      return path;
    }
    closed.add(ck);
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = cur.x + dx, ny = cur.y + dy;
      if (!passable(nx, ny)) continue;
      const nk = key(nx, ny);
      if (closed.has(nk)) continue;
      const tg = gScore.get(ck) + 1;
      if (!gScore.has(nk) || tg < gScore.get(nk)) {
        came.set(nk, ck);
        gScore.set(nk, tg);
        const f = tg + Math.abs(nx - tx) + Math.abs(ny - ty);
        fScore.set(nk, f);
        if (!open.some((n) => n.x === nx && n.y === ny)) open.push({ x: nx, y: ny, f });
      }
    }
  }
  return null;
}
