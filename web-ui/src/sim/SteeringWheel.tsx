import { useRef } from 'react';
import { useStore } from '../store.ts';
import { grip, letGoOfWheel, sim, turnWheel } from './simulator.ts';
import styles from './SimulatorPanel.module.css';

/** From the middle of the wheel to the pointer, in degrees. */
function angleOf(e: React.PointerEvent) {
  const box = e.currentTarget.getBoundingClientRect();
  const x = e.clientX - (box.left + box.width / 2);
  const y = e.clientY - (box.top + box.height / 2);
  return (Math.atan2(y, x) * 180) / Math.PI;
}

/** Shows how far the made-up car's wheel is turned. Grab it and turn it to steer. */
export function SteeringWheel() {
  const degrees = useStore(sim, (s) => s.steeringDeg);
  const last = useRef<number | null>(null);
  const shown = Math.round(degrees ?? 0);
  const side = shown === 0 ? '' : shown > 0 ? 'right' : 'left';
  return (
    <div
      className={styles.wheel}
      role="slider"
      aria-label="Steering wheel"
      aria-valuemin={-360}
      aria-valuemax={360}
      aria-valuenow={shown}
      aria-valuetext={degrees === null ? 'Unknown' : `${Math.abs(shown)} degrees ${side}`}
      aria-disabled={degrees === null}
      onPointerDown={(e) => {
        if (e.button !== 0 || degrees === null) return;
        e.currentTarget.setPointerCapture(e.pointerId);
        last.current = angleOf(e);
        grip();
      }}
      onPointerMove={(e) => {
        if (last.current === null) return;
        const now = angleOf(e);
        // The short way around, so it can go past half a turn.
        turnWheel(((now - last.current + 540) % 360) - 180);
        last.current = now;
      }}
      onLostPointerCapture={() => {
        last.current = null;
        letGoOfWheel();
      }}
    >
      <svg viewBox="0 0 160 160" aria-hidden="true" style={{ transform: `rotate(${degrees ?? 0}deg)` }}>
        <circle cx="80" cy="80" r="69" fill="none" stroke="#0b0e10" strokeWidth="18" />
        <circle cx="80" cy="80" r="69" fill="none" stroke="#2a3035" strokeWidth="13" />
        <path d="M18 72 H142 V92 H112 Q104 112 90 116 V142 H70 V116 Q56 112 48 92 H18 Z" fill="#1b2023" />
        <circle cx="80" cy="84" r="29" fill="#2a3035" />
        {/* The mark at the top, so you see where straight is. */}
        <path d="M73 5 H87 V17 H73 Z" fill="#4d92e8" />
      </svg>
      <span>{degrees === null ? '?' : `${Math.abs(shown)}°`}</span>
      <small>{side}</small>
    </div>
  );
}
