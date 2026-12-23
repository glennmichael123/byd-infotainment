import { lazy, Suspense } from 'react';
import styles from './App.module.css';
import { MusicCard, TyreCard, WheelLabels } from './ui/Cards.tsx';
import { GearStrip } from './ui/GearStrip.tsx';
import { Arrows, Messages } from './ui/Messages.tsx';
import { EffortLine, Gear, Openings, Speed } from './ui/TopLeft.tsx';
import { Battery } from './ui/Battery.tsx';
import { Telltales } from './ui/Telltales.tsx';
import { Padlock } from './ui/Padlock.tsx';
import ui from './ui/ui.module.css';
import { useFit } from './ui/useFit.ts';
import { Guard } from './scene/Guard.tsx';
import { carStatus } from './scene/status.ts';
import { screen } from './cockpit.ts';
import { useStore } from './store.ts';
import { hasWebGL2 } from './webgl.ts';

const can3D = hasWebGL2();
// In its own file, so the numbers never wait for the 3D code.
const CarView = lazy(() => import('./scene/CarView.tsx'));
// Only while developing. The production build has no simulator code.
const SimulatorPanel = import.meta.env.DEV ? lazy(() => import('./sim/SimulatorPanel.tsx')) : null;

function CarMessage() {
  const status = useStore(carStatus, (s) => s);
  if (can3D && status.state === 'ready') return null;
  const text = !can3D
    ? "The 3D car can't be shown on this screen."
    : status.state === 'failed'
      ? "The 3D car couldn't load."
      : `Loading your car${status.state === 'loading' && status.percent !== null ? `, ${status.percent}%` : ''}`;
  return (
    <p className={styles.no3d} data-testid={can3D && status.state === 'loading' ? 'loading' : 'no3d'}>
      {text}
    </p>
  );
}

/** The cockpit. The numbers never wait for the 3D, and still show without it. */
export function App() {
  const { ref, area } = useFit<HTMLElement>();
  const strip = useStore(screen, (s) => s.strip);
  return (
    <>
      <main ref={ref} className={styles.screen} aria-label="Cockpit">
        {can3D && (
          <Guard>
            <Suspense fallback={null}>
              <CarView />
            </Suspense>
          </Guard>
        )}
        <div
          className={`${styles.layout} ${area.narrow ? ui.narrow : ''} ${strip ? ui.withStrip : ''}`}
          style={{ width: area.width, height: area.height, transform: `scale(${area.scale})` }}
        >
          <CarMessage />
          <Gear />
          <EffortLine />
          <Speed />
          <Telltales />
          <Openings />
          <GearStrip />
          <Padlock narrow={area.narrow} />
          <Battery />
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
