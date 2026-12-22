/** Steps down when frames are slow: fewer pixels first, then no smoothed edges. */
export const LEVELS = [
  { pixels: 1, smooth: true },
  { pixels: 0.8, smooth: true },
  { pixels: 0.65, smooth: true },
  { pixels: 0.65, smooth: false },
] as const;

/** 30 a second is the aim, so 33 ms is normal. Slower than about 22 a second is slow. */
const SLOW_MS = 45;
const SAMPLE = 60;
/** The first frames load shaders and pictures, and say nothing about the rest. */
const WARM_UP = 20;

/**
 * Watches the time between frames and picks a level. It only goes down: going back up
 * would make it slow again, and the picture would keep changing.
 */
export class Quality {
  level = 0;
  private skip = WARM_UP;
  private count = 0;
  private slow = 0;

  /** Give it the time since the previous frame. Returns true when the level changed. */
  add(ms: number): boolean {
    if (this.skip > 0) {
      this.skip--;
      return false;
    }
    this.count++;
    if (ms > SLOW_MS) this.slow++;
    if (this.count < SAMPLE) return false;
    // Most of the frames must be slow. One long pause never counts for much.
    const step = this.slow > SAMPLE / 2 && this.level < LEVELS.length - 1;
    this.count = this.slow = 0;
    if (!step) return false;
    this.level++;
    this.skip = WARM_UP;
    return true;
  }
}
