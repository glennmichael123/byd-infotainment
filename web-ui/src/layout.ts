/** The screens were designed at this size. */
export const DESIGN = { width: 1920, height: 1080 };

export interface Fit {
  /** Real pixels for each layout pixel. */
  scale: number;
  /** The area the app has, in layout pixels. Its corners are the real corners. */
  width: number;
  height: number;
}

/**
 * Everything scales by one number, so nothing is stretched. The leftover space goes to
 * the scene: corner parts pin to the real edges and the middle stays in the middle.
 */
export function fit(width: number, height: number): Fit {
  const scale = Math.min(width / DESIGN.width, height / DESIGN.height);
  return { scale, width: width / scale, height: height / scale };
}
