/**
 * Every colour on the screen. Styles read them as CSS variables, for example
 * var(--text), and the 3D scene can import them from here. Nothing else defines a
 * colour: stylelint rejects hex colours in the CSS files.
 */
export type Theme = 'day' | 'night';

const shared = {
  danger: '#d3241b',
  caution: '#b06f00',
  signal: '#1e9e57',
};

export const themes = {
  day: {
    background: '#eceff2',
    panel: '#ffffff',
    strong: '#161b1f',
    text: '#3f4a52',
    muted: '#5f6b73',
    accent: '#2b6fcb',
    pedal: '#1c76a3',
    'on-accent': '#ffffff',
    'panel-shadow': '0 4px 22px rgba(25, 35, 45, 0.13)',
    ...shared,
  },
  night: {
    background: '#0d1114',
    panel: '#181e23',
    strong: '#f1f4f5',
    text: '#d0d8dc',
    muted: '#95a1a9',
    accent: '#5aa5ee',
    pedal: '#2f93c4',
    'on-accent': '#07131f',
    'panel-shadow': 'none',
    ...shared,
  },
};

/** Switches the whole screen between day and night. */
export function applyTheme(theme: Theme, root: Pick<HTMLElement, 'style'> = document.documentElement) {
  for (const [name, value] of Object.entries(themes[theme])) root.style.setProperty(`--${name}`, value);
}
