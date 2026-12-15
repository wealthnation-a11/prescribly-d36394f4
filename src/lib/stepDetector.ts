/**
 * Step counting rule: a step is a rhythmic bounce of the phone, whether it is
 * held in the hand, swinging at the side or sitting in a pocket.
 *
 * The detector works on the size of the acceleration (gravity included), so
 * it does not matter how the phone is turned. Gravity is removed with a slow
 * average, the rest is lightly smoothed, and each upward push past a small
 * threshold is a candidate step. Candidates only count once a few of them
 * arrive in a walking rhythm, so picking the phone up or tapping the screen
 * is not counted.
 */
export interface StepDetectorOptions {
  /** Bounce, in m/s², a step must exceed. In-hand walking gives about 1 to 3. */
  threshold?: number;
  /** Fastest believable gap between two steps. */
  minIntervalMs?: number;
  /** Slowest gap that still belongs to the same walk. */
  maxIntervalMs?: number;
  /** Steps in rhythm needed before counting starts (they are then credited). */
  warmupSteps?: number;
}

export interface StepDetector {
  /** Feed one sensor reading; returns how many steps to add (0, 1 or the warm-up). */
  push(magnitude: number, timeMs: number): number;
  reset(): void;
}

const GRAVITY_TAU_MS = 1000;
const SMOOTH_TAU_MS = 60;

export function createStepDetector(options: StepDetectorOptions = {}): StepDetector {
  const threshold = options.threshold ?? 0.8;
  const minInterval = options.minIntervalMs ?? 280;
  const maxInterval = options.maxIntervalMs ?? 2000;
  const warmup = Math.max(1, options.warmupSteps ?? 4);

  let gravity: number | null = null;
  let smooth = 0;
  let lastTime: number | null = null;
  let armed = true;
  let lastCandidate = -Infinity;
  let streak = 0;

  const reset = () => {
    gravity = null; smooth = 0; lastTime = null; armed = true; lastCandidate = -Infinity; streak = 0;
  };

  const push = (magnitude: number, timeMs: number) => {
    if (!Number.isFinite(magnitude) || !Number.isFinite(timeMs)) return 0;
    if (gravity === null || lastTime === null) {
      gravity = magnitude; lastTime = timeMs; return 0;
    }
    const dt = Math.min(200, Math.max(1, timeMs - lastTime));
    lastTime = timeMs;
    gravity += (magnitude - gravity) * (dt / (GRAVITY_TAU_MS + dt));
    smooth += (magnitude - gravity - smooth) * (dt / (SMOOTH_TAU_MS + dt));

    if (smooth < threshold * 0.35) armed = true;
    if (!armed || smooth <= threshold) return 0;
    armed = false;

    const gap = timeMs - lastCandidate;
    if (gap < minInterval) return 0;
    lastCandidate = timeMs;
    if (gap > maxInterval) { streak = 1; return 0; }
    streak += 1;
    if (streak === warmup) return warmup;
    return streak > warmup ? 1 : 0;
  };

  return { push, reset };
}
