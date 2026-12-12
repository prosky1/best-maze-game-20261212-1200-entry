export function drawTideGauge(ctx, tide, x, y, w, h) {
  const phases = ['EBB', 'RISING', 'FLOOD', 'FALLING'];
  const colors = ['#4a9', '#d9a', '#c33', '#69c'];
  // panel box
  ctx.fillStyle = 'rgba(0,0,0,0.45)';
  ctx.fillRect(x, y, w, h);
  ctx.strokeStyle = '#fff';
  ctx.lineWidth = 2;
  ctx.strokeRect(x, y, w, h);
  // phase word big
  ctx.fillStyle = colors[tide.index];
  ctx.font = 'bold 40px system-ui';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillText(tide.phase, x + 16, y + 12);
  // seconds to next turn
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 20px system-ui';
  ctx.textAlign = 'right';
  ctx.fillText(Math.ceil(tide.remaining) + 's to turn', x + w - 16, y + 24);
  // water level bar fills toward FLOOD
  const levels = [0, 0.33, 1, 0.66];
  const lvl = levels[tide.index];
  const barX = x + 16;
  const barY = y + 64;
  const barW = w - 32;
  const barH = 24;
  ctx.fillStyle = 'rgba(255,255,255,0.15)';
  ctx.fillRect(barX, barY, barW, barH);
  ctx.fillStyle = colors[tide.index];
  ctx.fillRect(barX, barY, barW * lvl, barH);
  ctx.strokeStyle = '#fff';
  ctx.strokeRect(barX, barY, barW, barH);
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 12px system-ui';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText('EBB', barX + 4, barY + barH / 2);
  ctx.textAlign = 'right';
  ctx.fillText('FLOOD', barX + barW - 4, barY + barH / 2);
  // phase markers
  const pw = barW / 4;
  ctx.strokeStyle = 'rgba(255,255,255,0.4)';
  for (let i = 1; i < 4; i++) {
    ctx.beginPath();
    ctx.moveTo(barX + i * pw, barY);
    ctx.lineTo(barX + i * pw, barY + barH);
    ctx.stroke();
  }
}

export function drawHud(ctx, game, levelNum, totalLevels) {
  const x = 0, y = 0;
  ctx.fillStyle = 'rgba(0,0,0,0.45)';
  ctx.fillRect(x, y, 1280, 52);
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 20px system-ui';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(`LEVEL ${levelNum}/${totalLevels}`, 16, 26);
  ctx.font = 'bold 30px system-ui';
  ctx.textAlign = 'center';
  ctx.fillText(formatTime(game.time), 640, 26);
  ctx.font = 'bold 18px system-ui';
  ctx.textAlign = 'left';
  ctx.fillText(`STEPS ${game.steps}`, 200, 26);
  ctx.fillText(`PEARLS ${game.pearls}/${game.totalPearls}`, 360, 26);
  ctx.textAlign = 'right';
  ctx.fillText(`SCORE ${game.score}`, 1264, 26);
}

function formatTime(t) {
  const m = Math.floor(t / 60);
  const s = Math.floor(t % 60);
  return `${m}:${String(s).padStart(2, '0')}`;
}
