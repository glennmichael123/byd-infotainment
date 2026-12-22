import { useLayoutEffect, useRef, useState } from 'react';
import { DESIGN, fit } from '../layout.ts';

/** Measures the space the app really has, which is less than the screen, and follows it. */
export function useFit<E extends HTMLElement>() {
  const ref = useRef<E>(null);
  const [area, setArea] = useState(() => fit(DESIGN.width, DESIGN.height));
  useLayoutEffect(() => {
    const element = ref.current;
    if (!element) return;
    const measure = () => {
      const { clientWidth: w, clientHeight: h } = element;
      if (w > 0 && h > 0) setArea(fit(w, h));
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    return () => observer.disconnect();
  }, []);
  return { ref, area };
}
