import { lazy, Suspense } from 'react';
import styles from './App.module.css';
import { MusicCard, TyreCard, WheelLabels } from './ui/Cards.tsx';
import { Arrows, Messages } from './ui/Messages.tsx';
import { Gear, Speed } from './ui/TopLeft.tsx';
import { Battery, Clock, UsageLine } from './ui/TopRight.tsx';
import { useFit } from './ui/useFit.ts';
import { hasWebGL2 } from './webgl.ts';

const can3D = hasWebGL2();
// Only while developing. The production build has no simulator code.
const SimulatorPanel = import.meta.env.DEV ? lazy(() => import('./sim/SimulatorPanel.tsx')) : null;

/** The cockpit. The numbers never wait for the 3D, and still show without it. */
export function App() {
  const { ref, area } = useFit<HTMLElement>();
  return (
    <>
      <main ref={ref} className={styles.screen} aria-label="Cockpit">
        <div
          className={styles.layout}
          style={{ width: area.width, height: area.height, transform: `scale(${area.scale})` }}
        >
          {!can3D && <p className={styles.no3d}>The 3D car can't be shown on this screen.</p>}
          <Gear />
          <Speed />
          <UsageLine />
          <Battery />
          <Clock />
          <Arrows />
          <Messages />
          <WheelLabels />
          <MusicCard />
          <TyreCard />
        </div>
      </main>
      {SimulatorPanel && (
        <Suspense fallback={null}>
          <SimulatorPanel />
        </Suspense>
      )}
    </>
  );
}
