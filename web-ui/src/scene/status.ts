import { createStore } from '../store.ts';

/** Kept apart from the 3D code, so the page can say something before that code arrives. */
export type CarStatus = { state: 'loading'; percent: number | null } | { state: 'ready' } | { state: 'failed' };
export const carStatus = createStore<CarStatus>({ state: 'loading', percent: null });

/** What the last frame cost. Shown in the development panel and read by the tests. */
export const cost = { frames: 0, carDraws: 0, frameMs: 0, calls: 0, triangles: 0, level: 0 };
