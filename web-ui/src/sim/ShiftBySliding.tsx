import { useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import type { Gear } from '../car/state.ts';
import { change, sim } from './simulator.ts';
import styles from './SimulatorPanel.module.css';

/** Where the small car rests on the strip, the same as in GearStrip.module.css. */
const TOP = 72;
const MIDDLE = 196;
const BOTTOM = 340;
const place = (gear: Gear | null) => (gear === 'R' ? TOP : gear === 'D' ? BOTTOM : MIDDLE);
/** Moving less than this is a tap. */
const TAP = 6;

/**
 * Lets you slide the small car on the gear strip to shift the made-up car. Development only:
 * in the real app the strip can't be touched. P and N share the middle, so sliding there parks
 * and a tap there swaps the two.
 */
export function ShiftBySliding() {
  const [strip] = useState(() => document.querySelector<HTMLElement>('[data-testid="strip"]'));
  const drag = useRef<{ from: number; at: number; moved: boolean } | null>(null);
  if (!strip) return null;

  const smallCar = () => strip.querySelector<HTMLElement>('[data-testid="strip-car"]');
  // The whole screen is scaled to fit, and the strip with it.
  const scale = () => strip.getBoundingClientRect().height / strip.offsetHeight;
  const letGo = () => {
    drag.current = null;
    const car = smallCar();
    if (car) car.style.transform = car.style.transition = '';
  };

  return createPortal(
    <div
      className={styles.slide}
      data-testid="slide"
      onPointerDown={(e) => {
        // Like a real shifter, not while driving.
        if (e.button !== 0 || (sim.get().speedKmh ?? 0) > 2) return;
        e.currentTarget.setPointerCapture(e.pointerId);
        const from = place(sim.get().gear);
        drag.current = { from: e.clientY - from * scale(), at: from, moved: false };
      }}
      onPointerMove={(e) => {
        const d = drag.current;
        const car = smallCar();
        if (!d || !car) return;
        const at = Math.min(BOTTOM, Math.max(TOP, (e.clientY - d.from) / scale()));
        if (!d.moved && Math.abs(at - d.at) < TAP) return;
        d.moved = true;
        d.at = at;
        car.style.transition = 'none';
        car.style.transform = `translateY(${at}px)`;
      }}
      onPointerUp={(e) => {
        const d = drag.current;
        if (!d) return;
        const { gear } = sim.get();
        // A tap goes to the place that was tapped. The car is 88 high, so its middle is 44 down.
        const at = d.moved ? d.at : (e.clientY - strip.getBoundingClientRect().top) / scale() - 44;
        letGo();
        if (at < (TOP + MIDDLE) / 2) change({ gear: 'R' });
        else if (at > (MIDDLE + BOTTOM) / 2) change({ gear: 'D' });
        else if (!d.moved && gear === 'P') change({ gear: 'N' });
        else if (!d.moved || gear !== 'N') change({ gear: 'P' });
      }}
      onPointerCancel={letGo}
    />,
    strip,
  );
}
