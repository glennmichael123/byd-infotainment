import type { ReactNode } from 'react';
import styles from './ui.module.css';

const Line = ({ size, children }: { size: number; children: ReactNode }) => (
  <svg
    aria-hidden="true"
    width={size}
    height={size}
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.4"
    strokeLinecap="round"
    strokeLinejoin="round"
  >
    {children}
  </svg>
);

export const NoteIcon = () => (
  <Line size={36}>
    <path d="M9 18V5.5l11-2V16" />
    <circle cx="6.3" cy="18" r="2.7" />
    <circle cx="17.3" cy="16" r="2.7" />
  </Line>
);
export const PreviousIcon = () => (
  <Line size={34}>
    <path d="M18 6v12l-8.5-6zM6.5 6v12" />
  </Line>
);
export const NextIcon = () => (
  <Line size={34}>
    <path d="M6 6v12l8.5-6zM17.5 6v12" />
  </Line>
);
export const PauseIcon = () => (
  <Line size={34}>
    <path d="M8.5 5.5v13M15.5 5.5v13" />
  </Line>
);
export const PlayIcon = () => (
  <Line size={34}>
    <path d="M8 5.5v13l10.5-6.5z" />
  </Line>
);

/** Red for very close, amber for close. The words beside it always say which. */
export const WarningIcon = ({ colour }: { colour: 'danger' | 'caution' }) => (
  <svg aria-hidden="true" width="26" height="26" viewBox="0 0 26 26">
    <path d="M13 2.5 25 23.5H1z" fill={`var(--${colour})`} />
    <path d="M13 10v6.4" stroke="#fff" strokeWidth="2.6" strokeLinecap="round" />
    <circle cx="13" cy="20" r="1.6" fill="#fff" />
  </svg>
);
export const UnavailableIcon = () => (
  <svg
    aria-hidden="true"
    width="26"
    height="26"
    viewBox="0 0 26 26"
    fill="none"
    stroke="currentColor"
    strokeWidth="2.4"
  >
    <circle cx="13" cy="13" r="10" />
    <path d="M6 20 20 6" />
  </svg>
);
export const ArrowIcon = ({ side }: { side: 'left' | 'right' }) => (
  <svg aria-hidden="true" width="76" height="64" viewBox="0 0 52 44">
    <path
      d={side === 'left' ? 'M24 4 4 22l20 18V29h24V15H24z' : 'M28 4l20 18-20 18V29H4V15h24z'}
      fill="var(--signal)"
    />
  </svg>
);

const LAMP = 'M12.5 5.500h1.500a6.5 6.5 0 0 1 0 13h-1.500c1.3-4 1.3-9 0-13z';
/** Low beam points down and high beam straight ahead. Parking lights are two small lamps, back to back. */
export const HeadlightIcon = ({ shape }: { shape: 'parking' | 'low' | 'high' }) => (
  <Line size={48}>
    {shape === 'parking' ? (
      <path d="M9.5 8v8a4 4 0 0 1 0-8zM14.5 8v8a4 4 0 0 0 0-8zM3.3 12H1.500M4.3 8.2 2.8 7.200M4.3 15.800l-1.5 1M20.7 12h1.800M19.7 8.200l1.5-1M19.7 15.800l1.5 1" />
    ) : (
      <path
        d={`${LAMP}${shape === 'low' ? 'M9.8 6.3 2.5 8.300M10.3 10 2.5 12.100M10.3 13.800l-7.8 2.100M9.8 17.600l-7.3 2' : 'M9.8 6.500H2.500M10.3 10.200H2.500M10.3 13.800H2.500M9.8 17.500H2.5'}`}
      />
    )}
  </Line>
);
/** Someone with a belt across. */
export const BeltIcon = () => (
  <svg aria-hidden="true" width="48" height="48" viewBox="0 0 24 24" fill="currentColor">
    <circle cx="12" cy="5" r="2.9" />
    <path d="M6 20c0-6.7 1.5-11 6-11s6 4.3 6 11z" />
    <path d="M7.2 9.5 17.5 20.5" fill="none" stroke="var(--background)" strokeWidth="1.8" />
    <path d="M2.5 17.500h2M19.5 17.500h2" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
  </svg>
);
/** Solid, like Tesla's: the empty part is a lighter gray and there is no outline. */
export const BatteryIcon = ({ percent }: { percent: number }) => (
  <svg aria-hidden="true" width="54" height="22" viewBox="0 0 54 22" fill="currentColor">
    <clipPath id="battery">
      <rect width="50" height="22" rx="5" />
    </clipPath>
    <rect width="50" height="22" rx="5" opacity=".4" />
    <path d="M51.5 7.5c1.5.5 2.5 1.8 2.5 3.5s-1 3-2.5 3.5z" opacity=".4" />
    <rect width={percent / 2} height="22" clipPath="url(#battery)" />
  </svg>
);
export const SmallBatteryIcon = () => (
  <Line size={34}>
    <rect x="2" y="7" width="17" height="10" rx="2.6" />
    <path d="M21.8 10.5v3M11.2 9l-2 3h2.8l-2 3" />
  </Line>
);
/** A wheel from the side: a thick tyre, and a rim with five spokes. */
export const TyreIcon = () => (
  <Line size={60}>
    <circle cx="12" cy="12" r="9.6" strokeWidth="2.8" />
    <circle cx="12" cy="12" r="1.7" />
    <path d="M12.00 10.00L12.00 5.40M13.90 11.38L18.28 9.96M13.18 13.62L15.88 17.34M10.82 13.62L8.12 17.34M10.10 11.38L5.72 9.96" />
  </Line>
);
/** One pedal: a body with grooves, on an arm that fades out at the top. The gradients take the pedal's own color. */
const Pedal = ({
  name,
  on,
  body,
  arm,
  grooves,
}: Record<'name' | 'body' | 'arm' | 'grooves', string> & { on: boolean }) => (
  <g className={on ? styles.pedalOn : styles.pedalOff}>
    <linearGradient id={`${name}-arm`} x1="0" y1="1" x2="0" y2="0">
      <stop offset="0" stopColor="currentColor" />
      <stop offset="1" stopColor="currentColor" stopOpacity="0" />
    </linearGradient>
    <linearGradient id={`${name}-shade`} x1="0" y1="1" x2="0" y2="0">
      <stop offset="0" stopOpacity=".5" />
      <stop offset=".6" stopOpacity="0" />
    </linearGradient>
    <linearGradient id={`${name}-light`} x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stopColor="white" stopOpacity="0" />
      <stop offset="1" stopColor="white" stopOpacity=".2" />
    </linearGradient>
    <path d={arm} fill={`url(#${name}-arm)`} />
    <path d={arm} fill={`url(#${name}-shade)`} />
    <path d={body} fill="currentColor" />
    <path d={body} fill={`url(#${name}-light)`} />
    <path d={grooves} stroke="black" strokeOpacity=".2" strokeWidth="6" strokeLinecap="round" />
  </g>
);

/** The brake and the accelerator, with the one to press now in blue and the other faint. */
export const PedalsIcon = ({ next }: { next: 'brake' | 'accelerator' }) => (
  <svg aria-hidden="true" width="150" height="98" viewBox="0 0 150 98" fill="none">
    <Pedal
      name="brake"
      on={next === 'brake'}
      arm="M51 43 74 2h12L66 43z"
      body="M9 41h58q8 0 8 8v21q0 7-3 13l-3 6q-3 7-10 7H17q-7 0-10-7l-3-6q-3-6-3-13V49q0-8 8-8z"
      grooves="M12 51v26M22.4 51v34M32.8 51v34M43.2 51v34M53.6 51v34M64 51v26"
    />
    <Pedal
      name="accelerator"
      on={next === 'accelerator'}
      arm="M125 25V2h14v23z"
      body="M121 23h22q5 0 5 5l1 63q0 5-5 5h-24q-5 0-5-5l1-63q0-5 5-5z"
      grooves="M124 33v53M132 33v53M140 33v53"
    />
  </svg>
);
export const FuelIcon = () => (
  <Line size={32}>
    <path d="M4.5 20.5V5.5a2 2 0 0 1 2-2h5a2 2 0 0 1 2 2v15M3 20.5h12M4.5 10.5h9M13.5 13h1.7a1.6 1.6 0 0 1 1.6 1.6v2.2a1.7 1.7 0 0 0 3.4 0V9l-3.4-3.4" />
  </Line>
);
