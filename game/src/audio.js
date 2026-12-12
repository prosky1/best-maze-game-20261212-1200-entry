let ctx = null;
let muted = false;
let started = false;

export function initAudio() {
  if (started) return;
  try {
    ctx = new (window.AudioContext || window.webkitAudioContext)();
    started = true;
  } catch (e) {
    ctx = null;
  }
}

export function setMuted(v) { muted = v; if (ctx) ctx.resume(); }

export function isMuted() { return muted; }

function tone(freq, dur, type, gain, slide) {
  if (!ctx || muted) return;
  const o = ctx.createOscillator();
  const g = ctx.createGain();
  o.type = type || 'sine';
  o.frequency.value = freq;
  if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(1, freq * slide), ctx.currentTime + dur);
  g.gain.value = gain || 0.12;
  g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + dur);
  o.connect(g).connect(ctx.destination);
  o.start();
  o.stop(ctx.currentTime + dur);
}

export function splash() { tone(320, 0.12, 'square', 0.08, 0.6); tone(180, 0.18, 'sine', 0.06, 0.5); }
export function bell() { tone(880, 0.35, 'sine', 0.14, 1); tone(660, 0.35, 'triangle', 0.08, 1); }
export function chime() { tone(1046, 0.18, 'sine', 0.12, 1); tone(1318, 0.18, 'sine', 0.10, 1); }
export function clunk() { tone(140, 0.12, 'square', 0.12, 0.7); }
export function rumble() { tone(60, 0.4, 'sawtooth', 0.10, 0.5); }
export function fanfare() { tone(523, 0.15, 'square', 0.12, 1); setTimeout(()=>tone(659,0.15,'square',0.12,1),120); setTimeout(()=>tone(784,0.25,'square',0.14,1),240); }
export function tooDeep() { tone(110, 0.3, 'sawtooth', 0.14, 0.4); tone(80, 0.4, 'square', 0.10, 0.3); }
