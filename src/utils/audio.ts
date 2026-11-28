// Synthesized cheerful Web Audio API chimes (100% free, zero external files, offline-ready)

let audioCtx: AudioContext | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  if (!audioCtx) {
    const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (Ctx) audioCtx = new Ctx();
  }
  if (audioCtx && audioCtx.state === 'suspended') {
    audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

function playTone(freq: number, startOffset: number, duration: number, type: OscillatorType = 'sine', volume = 0.14) {
  const ctx = getAudioContext();
  if (!ctx) return;

  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  const now = ctx.currentTime + startOffset;

  osc.type = type;
  osc.frequency.setValueAtTime(freq, now);

  gain.gain.setValueAtTime(0.001, now);
  gain.gain.exponentialRampToValueAtTime(volume, now + 0.02);
  gain.gain.exponentialRampToValueAtTime(0.001, now + duration);

  osc.connect(gain);
  gain.connect(ctx.destination);

  osc.start(now);
  osc.stop(now + duration + 0.02);
}

export function playTaskCompleteSound(enabled: boolean) {
  if (!enabled) return;
  playTone(523.25, 0, 0.14, 'triangle', 0.15); // C5
  playTone(659.25, 0.07, 0.16, 'triangle', 0.15); // E5
  playTone(783.99, 0.14, 0.24, 'sine', 0.16); // G5
}

export function playGoalCompleteSound(enabled: boolean) {
  if (!enabled) return;
  const notes = [523.25, 659.25, 783.99, 1046.5];
  notes.forEach((n, idx) => {
    playTone(n, idx * 0.08, 0.28, 'triangle', 0.16);
  });
  playTone(1318.5, 0.34, 0.42, 'sine', 0.14);
}

export function playLevelUpSound(enabled: boolean) {
  if (!enabled) return;
  const notes = [440, 554.37, 659.25, 880, 1108.73];
  notes.forEach((n, idx) => {
    playTone(n, idx * 0.07, 0.32, 'sine', 0.15);
  });
}

export function playGentleNudgeSound(enabled: boolean) {
  if (!enabled) return;
  playTone(587.33, 0, 0.18, 'sine', 0.09);
  playTone(493.88, 0.14, 0.22, 'sine', 0.08);
}
