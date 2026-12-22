import { describe, expect, it } from 'vitest';
import { hasWebGL2 } from './webgl.ts';

const fakeDoc = (getContext: () => unknown) =>
  ({ createElement: () => ({ getContext }) }) as unknown as Pick<Document, 'createElement'>;

describe('hasWebGL2', () => {
  it('is true when a WebGL 2 context is given', () => {
    expect(hasWebGL2(fakeDoc(() => ({ getExtension: () => null })))).toBe(true);
  });

  it('is false when there is no WebGL 2', () => {
    expect(hasWebGL2(fakeDoc(() => null))).toBe(false);
  });

  it('is false when asking for it throws', () => {
    expect(
      hasWebGL2(
        fakeDoc(() => {
          throw new Error('blocked');
        }),
      ),
    ).toBe(false);
  });
});
