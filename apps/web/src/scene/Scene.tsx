import { useEffect, useRef } from 'react';

/** The turntable of answer shapes. Decorative: three.js loads after the page, and without WebGL the space stays empty. */
export function Scene({ className = '' }: { className?: string }) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let cancelled = false;
    let dispose: (() => void) | undefined;
    Promise.all([import('./runtime'), import('./solids')])
      .then(([{ mountScene }, { solids }]) => {
        if (!cancelled && ref.current) dispose = mountScene(ref.current, solids);
      })
      .catch((err: unknown) => console.info('3D scene not shown:', err));
    return () => {
      cancelled = true;
      dispose?.();
    };
  }, []);

  return <div ref={ref} aria-hidden className={className} />;
}
