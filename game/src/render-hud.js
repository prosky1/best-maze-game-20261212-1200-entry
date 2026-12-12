export function drawTideGauge(ctx, tide, x, y, w, h) {
  const phases = ['EBB', 'RISING', 'FLOOD', 'FALLING'];
  const colors = ['#4a9', '#d9a', '#c33', '#69c'];
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.fillRect(x, y, w, h);
  ctx.strokeStyle = '#fff';
  ctx.lineWidth = 2;
  ctx.strokeRect(x, y, w, h);
  const phaseW = w / 4;
  for (let i = 0; i < 4; i++) {
    ctx.fillStyle = i === tide.index ? colors[i] : 'rgba(255,255,255,0.12)';
    ctx.fillRect(x + i * phaseW + 2, y + 2, phaseW - 4, h - 4);
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 12px system-ui';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(phases[i], x + i * phaseW + phaseW / 2, y + h / 2 - 6);
  }
  // countdown
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 18px system-ui';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'bottom';
  ctx.fillText(tide.phase + '  ' + Math.ceil(tide.remaining) + 's', x + w / 2, y - 4);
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
