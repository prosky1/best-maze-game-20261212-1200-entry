export const TIDE_PHASES = ['EBB', 'RISING', 'FLOOD', 'FALLING'];

export function tidePhaseAt(time, cycle) {
  const phaseLen = cycle / 4;
  const m = ((time % cycle) + cycle) % cycle;
  const index = Math.min(3, Math.floor(m / phaseLen));
  const remaining = phaseLen - (m - index * phaseLen);
  return { phase: TIDE_PHASES[index], index, remaining };
}

export function waterDepthAt(elevation, phaseIndex) {
  if (elevation >= 2) return 0;
  if (elevation === 1) return phaseIndex === 2 ? 1 : 0;
  if (phaseIndex === 0) return 0;
  if (phaseIndex === 1) return 1;
  if (phaseIndex === 2) return 2;
  return 1;
}
