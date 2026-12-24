// Subtle synthesized Web Audio API feedback chimes (no external audio files needed)
let ctx: AudioContext | null = null;

function getCtx(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  if (!ctx) {
    const AudioCtor = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtor) return null;
    ctx = new AudioCtor();
  }
  if (ctx.state === 'suspended') {
    void ctx.resume();
  }
  return ctx;
}

function playTone(freq: number, duration: number, type: OscillatorType = 'triangle', gainPeak = 0.06, delay = 0) {
  try {
    const c = getCtx();
    if (!c) return;
    const osc = c.createOscillator();
    const gain = c.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, c.currentTime + delay);
    gain.gain.setValueAtTime(0.0001, c.currentTime + delay);
    gain.gain.exponentialRampToValueAtTime(gainPeak, c.currentTime + delay + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, c.currentTime + delay + duration);
    osc.connect(gain);
    gain.connect(c.destination);
    osc.start(c.currentTime + delay);
    osc.stop(c.currentTime + delay + duration + 0.02);
  } catch {
    // Ignore audio errors on muted devices
  }
}

export const sfx = {
  claim: () => {
    playTone(523.25, 0.14, 'triangle', 0.06, 0);
    playTone(659.25, 0.18, 'triangle', 0.06, 0.07);
    playTone(783.99, 0.25, 'sine', 0.05, 0.14);
  },
  build: () => {
    playTone(330, 0.12, 'triangle', 0.05, 0);
    playTone(440, 0.18, 'triangle', 0.06, 0.08);
    playTone(587.33, 0.22, 'sine', 0.05, 0.15);
  },
  vote: () => {
    playTone(440, 0.12, 'sine', 0.05, 0);
    playTone(554.37, 0.2, 'sine', 0.05, 0.08);
  },
  trade: () => {
    playTone(587.33, 0.1, 'triangle', 0.05, 0);
    playTone(880, 0.22, 'triangle', 0.05, 0.09);
  },
  match: () => {
    playTone(392, 0.12, 'triangle', 0.06, 0);
    playTone(523.25, 0.14, 'triangle', 0.06, 0.09);
    playTone(659.25, 0.24, 'triangle', 0.06, 0.18);
  },
  chat: () => {
    playTone(660, 0.08, 'sine', 0.03, 0);
  },
  click: () => {
    playTone(480, 0.05, 'sine', 0.02, 0);
  },
  error: () => {
    playTone(220, 0.18, 'sawtooth', 0.04, 0);
  },
};
