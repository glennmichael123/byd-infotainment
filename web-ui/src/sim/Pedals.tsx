import { useStore } from '../store.ts';
import { foot, press, release, sim, type Pedal } from './simulator.ts';
import styles from './SimulatorPanel.module.css';

/** Brushed metal with black rubber grips, like the car's own. The brake is wide, the accelerator tall. */
function Picture({ pedal }: { pedal: Pedal }) {
  const wide = pedal === 'brake';
  const width = wide ? 104 : 58;
  const height = wide ? 70 : 104;
  const grips = wide ? [20, 41, 62, 83] : [18, 34, 50, 66, 82];
  return (
    <svg viewBox={`0 0 ${width} ${height + 5}`} width={width} height={height + 5} aria-hidden="true">
      <defs>
        <linearGradient id={`${pedal}-metal`} x1="0" y1="0" x2="0.35" y2="1">
          <stop offset="0" stopColor="#f3f5f6" />
          <stop offset="0.45" stopColor="#b4bbc0" />
          <stop offset="0.55" stopColor="#cdd3d6" />
          <stop offset="1" stopColor="#7d868c" />
        </linearGradient>
      </defs>
      <g>
        <rect x="1" y="4" width={width - 2} height={height} rx="11" fill="#0b0e10" />
        <rect x="1" y="0" width={width - 2} height={height} rx="11" fill={`url(#${pedal}-metal)`} />
        <rect x="4" y="3" width={width - 8} height={height - 6} rx="8" fill="none" stroke="#fff" strokeOpacity="0.45" />
        {grips.map((at) =>
          wide ? (
            <rect key={at} x={at - 5} y="13" width="10" height={height - 26} rx="5" fill="#1b2023" />
          ) : (
            <rect key={at} x="11" y={at - 4} width={width - 22} height="8" rx="4" fill="#1b2023" />
          ),
        )}
      </g>
    </svg>
  );
}

function PedalButton({
  pedal,
  label,
  down,
  disabled,
}: {
  pedal: Pedal;
  label: string;
  down: boolean;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      className={styles.pedal}
      aria-label={label}
      aria-pressed={down}
      disabled={disabled}
      onPointerDown={(e) => {
        if (e.button !== 0) return;
        // So letting go counts even after the pointer has slid off the pedal.
        e.currentTarget.setPointerCapture(e.pointerId);
        press(pedal);
      }}
      onLostPointerCapture={() => release(pedal)}
      onKeyDown={(e) => {
        if ((e.key === ' ' || e.key === 'Enter') && !e.repeat) press(pedal);
      }}
      onKeyUp={(e) => {
        if (e.key === ' ' || e.key === 'Enter') release(pedal);
      }}
      onBlur={() => release(pedal)}
      onContextMenu={(e) => e.preventDefault()}
    >
      <Picture pedal={pedal} />
    </button>
  );
}

/** Hold a pedal down to drive the made-up car. */
export function Pedals() {
  const down = useStore(foot, (v) => v);
  const brake = useStore(sim, (s) => s.brake);
  const gear = useStore(sim, (s) => s.gear);
  return (
    <div className={styles.pedals}>
      <PedalButton pedal="brake" label="Brake" down={down === 'brake' || brake === true} />
      <PedalButton
        pedal="accelerator"
        label="Accelerator"
        down={down === 'accelerator'}
        disabled={gear === 'P' || gear === 'N'}
      />
    </div>
  );
}
