// Synthesised sound only: every effect is an oscillator through WebAudio,
// no audio files, no network. Created lazily on the first gesture, so a
// headless screenshot run stays silent and error-free.

let ctx = null;
let muted = false;

function audio() {
  if (muted) return null;
  try {
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
    }
    if (ctx.state === 'suspended') void ctx.resume();
    return ctx;
  } catch {
    return null;
  }
}

export function setMuted(value) {
  muted = value;
}

export function isMuted() {
  return muted;
}

function tone(freq, seconds, type, gain, when = 0, slideTo = null) {
  const ac = audio();
  if (!ac) return;
  try {
    const t0 = ac.currentTime + when;
    const osc = ac.createOscillator();
    const g = ac.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + seconds);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(gain, t0 + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + seconds);
    osc.connect(g).connect(ac.destination);
    osc.start(t0);
    osc.stop(t0 + seconds + 0.05);
  } catch {
    // Sound is garnish: a failed note never stops the game.
  }
}

export const sfx = {
  step() { tone(220, 0.07, 'triangle', 0.05, 0, 180); },
  blocked() { tone(110, 0.09, 'square', 0.04, 0, 90); },
  crystal() { tone(880, 0.18, 'sine', 0.09); tone(1320, 0.24, 'sine', 0.07, 0.08); },
  oil() { tone(520, 0.12, 'sine', 0.07, 0, 760); },
  key() { tone(660, 0.12, 'triangle', 0.08); tone(990, 0.16, 'triangle', 0.07, 0.09); },
  bell() { tone(1244, 0.7, 'sine', 0.10); tone(1866, 0.5, 'sine', 0.05, 0.02); },
  gate() { tone(98, 0.4, 'sawtooth', 0.06, 0, 65); },
  tide() { tone(340, 0.5, 'sine', 0.07, 0, 520); tone(255, 0.5, 'sine', 0.05, 0.1, 390); },
  win() {
    [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.28, 'triangle', 0.09, i * 0.11));
  },
  click() { tone(700, 0.05, 'triangle', 0.05); },
  toll() { tone(196, 0.3, 'sine', 0.07, 0, 147); },
};
