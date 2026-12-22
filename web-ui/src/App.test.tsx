import { renderToString } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';

vi.mock('./webgl.ts', () => ({ hasWebGL2: () => true }));

describe('App', () => {
  it('renders the cockpit screen, with no message when 3D works', async () => {
    const { App } = await import('./App.tsx');
    const html = renderToString(<App />);
    expect(html).toContain('aria-label="Cockpit"');
    expect(html).not.toContain('be shown on this screen');
  });
});
