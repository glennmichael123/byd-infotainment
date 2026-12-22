import { CORNERS, type CarState, type Corner } from './car/state.ts';
import type { Level, Warnings } from './screen.ts';

/** How long a warning stays after its corner reads clear, so flickering data doesn't flash. */
export const HOLD_MS = 400;

/** Keeps a warning on for a moment after the corner clears. Never after it turns unknown. */
export class WarningHold {
  private last = new Map<Corner, { level: Level; seen: number }>();

  update(warnings: Warnings, parking: CarState['parking'], now: number): { warnings: Warnings; holding: boolean } {
    const out: Partial<Record<Corner, Level>> = { ...warnings };
    let holding = false;
    for (const corner of CORNERS) {
      const level = warnings[corner];
      if (level) {
        this.last.set(corner, { level, seen: now });
        continue;
      }
      const held = this.last.get(corner);
      if (!held) continue;
      if (parking?.value[corner] === 'clear' && now - held.seen < HOLD_MS) {
        out[corner] = held.level;
        holding = true;
      } else this.last.delete(corner);
    }
    return { warnings: out, holding };
  }

  clear() {
    this.last.clear();
  }
}
