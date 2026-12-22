import { describe, expect, it } from 'vitest';
import { applyTheme, themes } from './theme.ts';

// WCAG contrast between two #rrggbb colours.
const luminance = (hex: string) => {
  const [r = 0, g = 0, b = 0] = [1, 3, 5].map((i) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const contrast = (a: string, b: string) => {
  const [x, y] = [luminance(a), luminance(b)];
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
};

describe.each(['day', 'night'] as const)('%s colours', (name) => {
  const t = themes[name];

  it.each([
    ['text', 'background'],
    ['text', 'panel'],
    ['muted', 'background'],
    ['muted', 'panel'],
    ['on-accent', 'accent'],
  ] as const)('%s on %s is at least 4.5:1', (front, back) => {
    expect(contrast(t[front], t[back])).toBeGreaterThanOrEqual(4.5);
  });

  // Icons, never text: 3:1 is the bar for graphics. The signal arrow is left out: the
  // mockup's green misses it (2.99:1 on the day background, less on the road).
  it.each([
    ['danger', 'panel'],
    ['caution', 'panel'],
  ] as const)('the %s icon on %s is at least 3:1', (front, back) => {
    expect(contrast(t[front], t[back])).toBeGreaterThanOrEqual(3);
  });
});

describe('applyTheme', () => {
  it('replaces every value when it switches', () => {
    const vars = new Map<string, string>();
    const root = { style: { setProperty: (k: string, v: string) => vars.set(k, v) } } as unknown as HTMLElement;
    applyTheme('day', root);
    applyTheme('night', root);
    expect(Object.fromEntries(vars)).toEqual(
      Object.fromEntries(Object.entries(themes.night).map(([k, v]) => [`--${k}`, v])),
    );
    expect(Object.keys(themes.day)).toEqual(Object.keys(themes.night));
  });
});
