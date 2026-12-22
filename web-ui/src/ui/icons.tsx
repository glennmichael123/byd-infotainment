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
