const ELEV_COLORS = {
  0: { floor: '#3a7f7a', deep: '#2a6a66' }, // LOW sandy teal
  1: { floor: '#5a6678', deep: '#4a5568' }, // MID slate
  2: { floor: '#8a7a5a', deep: '#7a6a4a' }, // HIGH warm stone
};

export function drawFloor(ctx, maze, camX, camY, cell) {
  for (let y = 0; y < maze.rows; y++) {
    for (let x = 0; x < maze.cols; x++) {
      if (maze.tiles[y][x] !== 1 && !isGateWall(maze, x, y)) continue;
      const sx = (x - camX) * cell;
      const sy = (y - camY) * cell;
      const elev = maze.elev[y][x];
      ctx.fillStyle = ELEV_COLORS[elev].floor;
      ctx.fillRect(sx, sy, cell, cell);
      // contour ticks
      ctx.strokeStyle = 'rgba(0,0,0,0.25)';
      ctx.lineWidth = 1;
      if (elev === 0) {
        ctx.beginPath();
        ctx.moveTo(sx + 4, sy + cell - 6);
        ctx.lineTo(sx + cell - 4, sy + cell - 6);
        ctx.stroke();
      } else if (elev === 1) {
        ctx.beginPath();
        ctx.moveTo(sx + 4, sy + cell / 2);
        ctx.lineTo(sx + cell - 4, sy + cell / 2);
        ctx.stroke();
      } else {
        ctx.beginPath();
        ctx.moveTo(sx + 4, sy + 6);
        ctx.lineTo(sx + cell - 4, sy + 6);
        ctx.stroke();
      }
    }
  }
}

function isGateWall(maze, x, y) {
  for (const g of maze.gates) if (g.wall.x === x && g.wall.y === y) return true;
  return false;
}

export function drawWalls(ctx, maze, camX, camY, cell) {
  // walls: tiles 0 except gates handled
  for (let y = 0; y < maze.rows; y++) {
    for (let x = 0; x < maze.cols; x++) {
      const isWall = maze.tiles[y][x] === 0 && !isGateWall(maze, x, y);
      const g = gateAt(maze, x, y);
      if (!isWall && !g) continue;
      const sx = (x - camX) * cell;
      const sy = (y - camY) * cell;
      if (g && g.open) continue; // opened gate no wall
      // wall body
      if (g && !g.open) {
        ctx.fillStyle = '#5a2a2a';
      } else {
        ctx.fillStyle = '#1a2233';
      }
      ctx.fillRect(sx, sy, cell, cell);
      // lit top edge
      ctx.fillStyle = 'rgba(120,150,180,0.5)';
      ctx.fillRect(sx, sy, cell, 3);
      // stone texture
      ctx.fillStyle = 'rgba(255,255,255,0.04)';
      ctx.fillRect(sx + 2, sy + 6, cell - 4, 2);
      if (g && !g.open) {
        ctx.fillStyle = '#ffd24d';
        ctx.font = 'bold 18px system-ui';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(String(g.id), sx + cell/2, sy + cell/2);
      }
    }
  }
}

function gateAt(maze, x, y) {
  for (const g of maze.gates) if (g.wall.x === x && g.wall.y === y) return g;
  return null;
}

export function drawWater(ctx, maze, phaseIndex, time, camX, camY, cell) {
  const { waterDepthAt } = (window.__tide || {});
  // import dynamically not available; inline logic
  for (let y = 0; y < maze.rows; y++) {
    for (let x = 0; x < maze.cols; x++) {
      if (maze.tiles[y][x] !== 1 && !isGateWall(maze, x, y)) continue;
      const elev = maze.elev[y][x];
      const depth = waterDepth(elev, phaseIndex);
      if (depth === 0) continue;
      const sx = (x - camX) * cell;
      const sy = (y - camY) * cell;
      const alpha = depth === 1 ? 0.35 : 0.6;
      ctx.fillStyle = `rgba(40,120,200,${alpha})`;
      ctx.fillRect(sx, sy, cell, cell);
      // wave lines
      ctx.strokeStyle = `rgba(200,240,255,${0.5})`;
      ctx.lineWidth = 1;
      const off = (time * 2 + x + y) % 6;
      ctx.beginPath();
      for (let i = 0; i < 2; i++) {
        const yy = sy + 6 + i * 12 + off;
        ctx.moveTo(sx + 2, yy);
        ctx.lineTo(sx + cell - 2, yy);
      }
      ctx.stroke();
      if (depth === 1) {
        // foam edge
        ctx.fillStyle = 'rgba(255,255,255,0.25)';
        ctx.fillRect(sx, sy, cell, 2);
      }
    }
  }
}

function waterDepth(elev, phaseIndex) {
  if (elev >= 2) return 0;
  if (elev === 1) return phaseIndex === 2 ? 1 : 0;
  if (phaseIndex === 0) return 0;
  if (phaseIndex === 1) return 1;
  if (phaseIndex === 2) return 2;
  return 1;
}

export function drawExit(ctx, maze, camX, camY, cell, time) {
  const x = maze.exit.x, y = maze.exit.y;
  const sx = (x - camX) * cell;
  const sy = (y - camY) * cell;
  // door
  ctx.fillStyle = '#d4a017';
  ctx.fillRect(sx + 4, sy + 2, cell - 8, cell - 4);
  ctx.strokeStyle = '#6b4f2a';
  ctx.strokeRect(sx + 4, sy + 2, cell - 8, cell - 4);
  // rotating beam
  const cxp = sx + cell / 2, cyp = sy + cell / 2;
  ctx.save();
  ctx.translate(cxp, cyp);
  ctx.rotate(time * 2);
  const grad = ctx.createRadialGradient(0, 0, 0, 0, 0, cell * 2);
  grad.addColorStop(0, 'rgba(255,230,120,0.6)');
  grad.addColorStop(1, 'rgba(255,230,120,0)');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.arc(0, 0, cell * 2, -0.3, 0.3);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
  // glow
  ctx.fillStyle = 'rgba(255,210,80,0.25)';
  ctx.beginPath();
  ctx.arc(cxp, cyp, cell * 0.9, 0, Math.PI * 2);
  ctx.fill();
}

export function drawKeeper(ctx, game, camX, camY, cell, time) {
  const sx = (game.keeper.x - camX) * cell;
  const sy = (game.keeper.y - camY) * cell;
  // lantern glow
  const grad = ctx.createRadialGradient(sx, sy, 0, sx, sy, cell * 2.0);
  grad.addColorStop(0, 'rgba(255,220,120,0.35)');
  grad.addColorStop(1, 'rgba(255,220,120,0)');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(sx, sy, cell * 2.0, 0, Math.PI * 2);
  ctx.fill();
  // body
  ctx.fillStyle = '#4fc3f7';
  ctx.beginPath();
  ctx.arc(sx, sy, cell * 0.5, 0, Math.PI * 2);
  ctx.fill();
  // lantern
  ctx.fillStyle = '#ffd24d';
  ctx.beginPath();
  ctx.arc(sx + cell * 0.18, sy - cell * 0.12, cell * 0.16, 0, Math.PI * 2);
  ctx.fill();
}
