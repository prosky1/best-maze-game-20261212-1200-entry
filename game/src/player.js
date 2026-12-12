import { waterDepthAt } from './tide.js';

export const KEEPER_RADIUS = 0.3;

export function wadeSpeed(depth) {
  return depth === 1 ? 2.3 : 4.4;
}

function isGateWall(maze, x, y) {
  for (const g of maze.gates) if (g.wall.x === x && g.wall.y === y) return g;
  return null;
}

function cellPassable(maze, x, y, phaseIndex) {
  if (y < 0 || x < 0 || y >= maze.rows || x >= maze.cols) return false;
  const g = isGateWall(maze, x, y);
  if (g) {
    if (!g.open) return false;
  } else if (maze.tiles[y][x] !== 1) {
    return false;
  }
  if (waterDepthAt(maze.elev[y][x], phaseIndex) >= 2) return false;
  return true;
}

function collides(maze, x, y, phaseIndex) {
  const r = KEEPER_RADIUS;
  const corners = [
    [Math.floor(x - r), Math.floor(y - r)],
    [Math.floor(x + r), Math.floor(y - r)],
    [Math.floor(x - r), Math.floor(y + r)],
    [Math.floor(x + r), Math.floor(y + r)],
  ];
  for (const [cx, cy] of corners) {
    if (!cellPassable(maze, cx, cy, phaseIndex)) return true;
  }
  return false;
}

export function moveKeeper(maze, keeper, vx, vy, dt, phaseIndex) {
  const len = Math.hypot(vx, vy);
  if (len > 0) {
    vx /= len;
    vy /= len;
  }
  const cx = Math.floor(keeper.x);
  const cy = Math.floor(keeper.y);
  const depth = waterDepthAt(maze.elev[cy]?.[cx] ?? 2, phaseIndex);
  const speed = wadeSpeed(depth);
  const nx = keeper.x + vx * speed * dt;
  if (!collides(maze, nx, keeper.y, phaseIndex)) keeper.x = nx;
  const ny = keeper.y + vy * speed * dt;
  if (!collides(maze, keeper.x, ny, phaseIndex)) keeper.y = ny;
  // clamp
  keeper.x = Math.max(0.5, Math.min(maze.cols - 0.5, keeper.x));
  keeper.y = Math.max(0.5, Math.min(maze.rows - 0.5, keeper.y));
}
