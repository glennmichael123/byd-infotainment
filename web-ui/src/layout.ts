/** The screens were designed at this size. */
export const DESIGN = { width: 1920, height: 1080 };
/**
 * Beside another app in split screen the window is narrower than any whole screen. The empty
 * sides then go first, down to the two cards at the bottom side by side, and only after that
 * does everything get smaller. Some parts also move, because there is less space by the car.
 */
const NARROW = { below: 1.6, width: 1280 };

export interface Fit {
  /** Real pixels for each layout pixel. */
  scale: number;
  /** The area the app has, in layout pixels. Its corners are the real corners. */
  width: number;
  height: number;
  narrow: boolean;
}

/**
 * Everything scales by one number, so nothing is stretched. The leftover space goes to
 * the scene: corner parts pin to the real edges and the middle stays in the middle.
 */
export function fit(width: number, height: number): Fit {
  const narrow = width / height < NARROW.below;
  const scale = Math.min(width / (narrow ? NARROW.width : DESIGN.width), height / DESIGN.height);
  return { scale, width: width / scale, height: height / scale, narrow };
}
