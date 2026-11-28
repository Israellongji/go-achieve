import confetti from 'canvas-confetti';

const TASK_QUOTES = [
  'Boom! One step closer to your best day!',
  'Look at you go! Momentum is building!',
  'Small wins stack into unstoppable progress!',
  'Checked off like a pro! Keep shining!',
  'You showed up and got it done. Proud of you!',
  'Sparkly work! Every checkmark counts!',
];

const GOAL_QUOTES = [
  'GOAL CRUSHED! You turned a plan into reality!',
  'Monumental! Take a moment to soak in this victory!',
  'Unstoppable! Your dedication just paid off big time!',
  'Champion energy! What an incredible milestone!',
];

const LEVEL_QUOTES = [
  'LEVEL UP! Your consistency is pure magic!',
  'New tier unlocked! You are growing stronger every day!',
];

export function triggerTaskConfetti() {
  confetti({
    particleCount: 55,
    spread: 68,
    origin: { y: 0.72 },
    colors: ['#6366F1', '#EC4899', '#F59E0B', '#10B981', '#38BDF8'],
  });
}

export function triggerBigConfetti() {
  const end = Date.now() + 1100;
  const colors = ['#6366F1', '#8B5CF6', '#EC4899', '#FDE047', '#10B981'];

  (function frame() {
    confetti({
      particleCount: 5,
      angle: 60,
      spread: 55,
      origin: { x: 0, y: 0.65 },
      colors,
    });
    confetti({
      particleCount: 5,
      angle: 120,
      spread: 55,
      origin: { x: 1, y: 0.65 },
      colors,
    });
    if (Date.now() < end) {
      requestAnimationFrame(frame);
    }
  })();
}

export function getEncouragementMessage(kind: 'task' | 'activity' | 'goal' | 'achievement' | 'levelup'): string {
  const pool =
    kind === 'goal' || kind === 'achievement'
      ? GOAL_QUOTES
      : kind === 'levelup'
        ? LEVEL_QUOTES
        : TASK_QUOTES;
  return pool[Math.floor(Math.random() * pool.length)];
}
