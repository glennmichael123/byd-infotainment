import { renderToString } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';

vi.mock('./webgl.ts', () => ({ hasWebGL2: () => false }));

describe('App without WebGL 2', () => {
  it('shows a plain message instead of the 3D car', async () => {
    const { App } = await import('./App.tsx');
    expect(renderToString(<App />)).toContain("The 3D car can&#x27;t be shown on this screen.");
  });
});
