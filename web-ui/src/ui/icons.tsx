import type { ReactNode } from 'react';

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

export const BatteryIcon = ({ percent }: { percent: number }) => (
  <svg aria-hidden="true" width="48" height="26.5" viewBox="0 0 58 32" fill="none">
    <rect x="1.25" y="3.25" width="50.5" height="25.5" rx="8" stroke="currentColor" strokeWidth="2.5" opacity=".42" />
    <path d="M54.5 11.6c1.7.7 2.8 2.4 2.8 4.4s-1.1 3.7-2.8 4.4z" fill="currentColor" opacity=".48" />
    <rect x="5" y="7" width={(43 * percent) / 100} height="18" rx="4.6" fill="currentColor" />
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
/** The brake and the accelerator, with the one to press now dark and the other faint. */
export const PedalsIcon = ({ next }: { next: 'brake' | 'accelerator' }) => (
  <svg aria-hidden="true" width="92" height="68" viewBox="0 0 92 68" fill="currentColor">
    <g opacity={next === 'brake' ? 1 : 0.25}>
      <rect x="23" y="2" width="8" height="30" rx="3" />
      <rect x="2" y="26" width="50" height="38" rx="10" />
      <path d="M15 36v18M27 36v18M39 36v18" stroke="var(--background)" strokeWidth="4" strokeLinecap="round" />
    </g>
    <rect x="66" y="12" width="22" height="52" rx="8" opacity={next === 'accelerator' ? 1 : 0.25} />
  </svg>
);
export const FuelIcon = () => (
  <Line size={32}>
    <path d="M4.5 20.5V5.5a2 2 0 0 1 2-2h5a2 2 0 0 1 2 2v15M3 20.5h12M4.5 10.5h9M13.5 13h1.7a1.6 1.6 0 0 1 1.6 1.6v2.2a1.7 1.7 0 0 0 3.4 0V9l-3.4-3.4" />
  </Line>
);
