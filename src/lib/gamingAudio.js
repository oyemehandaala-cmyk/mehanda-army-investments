let sharedCtx = null;

function getAudioContext() {
  if (typeof window === 'undefined') return null;
  const Ctx = window.AudioContext || window.webkitAudioContext;
  if (!Ctx) return null;
  if (!sharedCtx) {
    try {
      sharedCtx = new Ctx();
    } catch {
      return null;
    }
  }
  if (sharedCtx.state === 'suspended') {
    sharedCtx.resume().catch(() => {});
  }
  return sharedCtx;
}

function playTone(freq, duration = 0.08, type = 'sine', volume = 0.07, delay = 0) {
  const ctx = getAudioContext();
  if (!ctx) return;
  try {
    const start = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, start);
    gain.gain.setValueAtTime(volume, start);
    gain.gain.exponentialRampToValueAtTime(0.001, start + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(start);
    osc.stop(start + duration);
  } catch {}
}

export function playGamingSound(effect, muted = false) {
  if (muted) return;
  switch (effect) {
    case 'eat':
      playTone(540, 0.06, 'triangle', 0.07);
      playTone(760, 0.08, 'triangle', 0.07, 0.05);
      break;
    case 'bonus':
      playTone(660, 0.07, 'sine', 0.08);
      playTone(880, 0.07, 'sine', 0.08, 0.06);
      playTone(1120, 0.12, 'sine', 0.08, 0.12);
      break;
    case 'merge':
    case 'hit':
      playTone(420, 0.06, 'square', 0.045);
      break;
    case 'match':
      playTone(587, 0.08, 'sine', 0.07);
      playTone(880, 0.1, 'sine', 0.07, 0.07);
      break;
    case 'win':
      playTone(523, 0.09, 'triangle', 0.08);
      playTone(659, 0.09, 'triangle', 0.08, 0.09);
      playTone(784, 0.11, 'triangle', 0.08, 0.18);
      playTone(1046, 0.18, 'triangle', 0.09, 0.28);
      break;
    case 'gameover':
      playTone(300, 0.12, 'sawtooth', 0.05);
      playTone(210, 0.18, 'sawtooth', 0.05, 0.11);
      break;
    default:
      playTone(480, 0.05, 'sine', 0.05);
  }
}
