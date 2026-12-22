import styles from './App.module.css';
import { hasWebGL2 } from './webgl.ts';

const can3D = hasWebGL2();

// The cockpit screen. The screens come in later issues. If the browser can't draw
// 3D, the car is replaced by a plain message; everything else will still show.
export function App() {
  return (
    <main className={styles.screen} aria-label="Cockpit">
      {!can3D && <p className={styles.no3d}>The 3D car can't be shown on this screen.</p>}
    </main>
  );
}
