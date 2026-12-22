import { Canvas, useFrame, useLoader, useThree } from '@react-three/fiber';
import { Suspense, useEffect, useRef, useState } from 'react';
import { NeutralToneMapping } from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { car } from '../car/stores.ts';
import { blinkOn, motion, onFrame, screen } from '../cockpit.ts';
import carUrl from './car.glb?url';
import { Guard } from './Guard.tsx';
import { LEVELS, Quality } from './quality.ts';
import { Stage } from './stage.ts';
import { carStatus, cost } from './status.ts';

const progress = ({ loaded, total }: ProgressEvent) =>
  carStatus.set({ state: 'loading', percent: total > 0 ? Math.min(99, Math.round((loaded / total) * 100)) : null });

function Scene({ smooth }: { smooth: boolean }) {
  const renderer = useThree((s) => s.gl);
  const invalidate = useThree((s) => s.invalidate);
  const model = useLoader(GLTFLoader, carUrl, undefined, progress);
  const stage = useRef<Stage | null>(null);

  // Made and cleaned up in the same place, because React may run both twice.
  useEffect(() => {
    const made = (stage.current = new Stage(renderer, model.scene.clone()));
    carStatus.set({ state: 'ready' });
    return () => {
      stage.current = null;
      made.dispose();
    };
  }, [renderer, model]);
  useEffect(() => {
    stage.current?.setSmooth(smooth);
    invalidate();
  }, [renderer, model, smooth, invalidate]);
  // Draw only when the cockpit says something moved.
  useEffect(() => onFrame(() => invalidate()), [invalidate]);

  // A priority above 0 hands the drawing over to us.
  useFrame(() => {
    const signal = blinkOn.get() ? car.get().signal?.value : 'off';
    stage.current?.draw(
      motion,
      signal === 'left' || signal === 'hazard',
      signal === 'right' || signal === 'hazard',
      screen.get().openWindows,
    );
  }, 1);
  return null;
}

/** How often to start the 3D again after Android takes the graphics away. */
const MAX_RESTARTS = 5;

export default function CarView() {
  const [level, setLevel] = useState(0);
  const [restarts, setRestarts] = useState(0);

  useEffect(() => {
    const quality = new Quality();
    let last: number | null = null;
    return onFrame((moving) => {
      const now = performance.now();
      if (last !== null && quality.add(now - last)) {
        cost.level = quality.level;
        setLevel(quality.level);
      }
      // Time spent standing still is not a slow frame.
      last = moving ? now : null;
    });
  }, []);

  const { pixels, smooth } = LEVELS[level]!;
  return (
    <Guard>
      <Canvas
        key={restarts}
        frameloop="demand"
        // The screen's own pixels, and never more.
        dpr={window.devicePixelRatio * pixels}
        gl={{ antialias: false, alpha: false, depth: false, stencil: false, toneMapping: NeutralToneMapping }}
        style={{ position: 'absolute', top: 0, left: 0 }}
        role="img"
        aria-label="3D view of your car"
        onCreated={({ gl }) => {
          gl.domElement.addEventListener(
            'webglcontextlost',
            () => {
              // Taking the canvas away on purpose also lands here. Then it is no longer on the page.
              if (!gl.domElement.isConnected) return;
              if (restarts < MAX_RESTARTS) setTimeout(() => setRestarts(restarts + 1), 500);
              else carStatus.set({ state: 'failed' });
            },
            { once: true },
          );
        }}
      >
        <Suspense fallback={null}>
          <Scene smooth={smooth} />
        </Suspense>
      </Canvas>
    </Guard>
  );
}
