export function chartCell(maze, explored, cx, cy, radius) {
  for (let dy = -radius; dy <= radius; dy++) {
    for (let dx = -radius; dx <= radius; dx++) {
      const x = cx + dx, y = cy + dy;
      if (x < 0 || y < 0 || x >= maze.cols || y >= maze.rows) continue;
      if (maze.tiles[y][x] !== 1 && !isGateWall(maze, x, y)) continue;
      explored.add(x + ',' + y);
    }
  }
}

function isGateWall(maze, x, y) {
  for (const g of maze.gates) if (g.wall.x === x && g.wall.y === y) return true;
  return false;
}

export function drawMinimap(ctx, maze, game, ox, oy, size, height) {
  const h = height || size;
  const cell = Math.min(size / maze.cols, h / maze.rows);
  const mapW = maze.cols * cell;
  const mapH = maze.rows * cell;
  const offX = ox + (size - mapW) / 2;
  const offY = oy + (h - mapH) / 2;
  // dark navy background
  ctx.fillStyle = '#0d1a2e';
  ctx.fillRect(ox, oy, size, h);
  ctx.strokeStyle = '#6b4f2a';
  ctx.lineWidth = 2;
  ctx.strokeRect(ox, oy, size, h);
  // cells
  for (let y = 0; y < maze.rows; y++) {
    for (let x = 0; x < maze.cols; x++) {
      const isFloor = maze.tiles[y][x] === 1 || isGateWall(maze, x, y);
      const k = x + ',' + y;
      let explored = game.explored.has(k);
      let wallExplored = false;
      if (!isFloor) {
        const nbrs = [[1,0],[-1,0],[0,1],[0,-1]];
        for (const [dx,dy] of nbrs) {
          const nx = x+dx, ny = y+dy;
          if (nx<0||ny<0||nx>=maze.cols||ny>=maze.rows) continue;
          const nf = maze.tiles[ny][nx] === 1 || isGateWall(maze, nx, ny);
          if (nf && game.explored.has(nx+','+ny)) { wallExplored = true; break; }
        }
      }
      if (isFloor) {
        ctx.fillStyle = explored ? '#c9b890' : '#0d1a2e';
      } else {
        ctx.fillStyle = (explored || wallExplored) ? '#4a5568' : '#0d1a2e';
      }
      ctx.fillRect(offX + x * cell, offY + y * cell, cell + 0.5, cell + 0.5);
    }
  }
  // trail
  if (game.trail.length > 1) {
    ctx.strokeStyle = 'rgba(180,60,40,0.7)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    for (let i = 0; i < game.trail.length; i++) {
      const t = game.trail[i];
      if (i === 0) ctx.moveTo(offX + t.x * cell, offY + t.y * cell);
      else ctx.lineTo(offX + t.x * cell, offY + t.y * cell);
    }
    ctx.stroke();
  }
  // pearls seen
  for (const p of maze.pearls) {
    if (p.taken) continue;
    if (!game.explored.has(p.x + ',' + p.y)) continue;
    ctx.fillStyle = '#f2c94c';
    ctx.beginPath();
    ctx.arc(offX + (p.x + 0.5) * cell, offY + (p.y + 0.5) * cell, Math.max(2, cell * 0.35), 0, Math.PI * 2);
    ctx.fill();
  }
  // gates
  for (const g of maze.gates) {
    if (!game.explored.has(g.wall.x + ',' + g.wall.y) && !game.explored.has(g.lever.x + ',' + g.lever.y)) continue;
    ctx.fillStyle = g.open ? '#6fcf97' : '#e5534b';
    ctx.fillRect(offX + g.wall.x * cell, offY + g.wall.y * cell, cell, cell);
    ctx.fillStyle = '#1a1a1a';
    ctx.font = 'bold 9px system-ui';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(g.id), offX + (g.lever.x + 0.5) * cell, offY + (g.lever.y + 0.5) * cell);
  }
  // exit beacon
  const ex = maze.exit.x, ey = maze.exit.y;
  const pulse = 0.5 + 0.5 * Math.sin(game.time * 4);
  ctx.fillStyle = `rgba(255,210,80,${0.6 + 0.4 * pulse})`;
  ctx.beginPath();
  ctx.arc(offX + (ex + 0.5) * cell, offY + (ey + 0.5) * cell, cell * (0.9 + 0.5 * pulse), 0, Math.PI * 2);
  ctx.fill();
  // keeper
  ctx.fillStyle = '#4fc3f7';
  ctx.beginPath();
  ctx.arc(offX + game.keeper.x * cell, offY + game.keeper.y * cell, Math.max(2, cell * 0.45), 0, Math.PI * 2);
  ctx.fill();
}
