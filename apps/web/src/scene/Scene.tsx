import { type ReactNode, useEffect, useRef, useState } from 'react';
import type { Mounted } from './runtime';
import type { Piece } from './scenes';

type Props = { className?: string; /** Shown if the device cannot draw 3D. */ fallback?: ReactNode } & (
  | { kind: 'solids'; pieces?: undefined }
  | { kind: 'crowd' | 'podium'; pieces: Piece[] }
);

/**
 * A decorative 3D scene. three.js is loaded only when one is shown, so players' phones never
 * download it during a game. Anything it conveys must also be on the page as text.
 */
export function Scene({ kind, pieces, className = '', fallback = null }: Props) {
  const ref = useRef<HTMLDivElement>(null);
  const mounted = useRef<Mounted<Piece[]> | null>(null);
  const latest = useRef<Piece[]>([]);
  const [failed, setFailed] = useState(false);
  latest.current = pieces ?? [];

  useEffect(() => {
    let cancelled = false;
    Promise.all([import('./runtime'), import('./scenes')])
      .then(([{ mountScene }, scenes]) => {
        if (cancelled || !ref.current) return;
        mounted.current = mountScene<Piece[]>(ref.current, scenes[kind]);
        mounted.current.update(latest.current);
      })
      .catch(() => {
        if (!cancelled) setFailed(true);
      });
    return () => {
      cancelled = true;
      mounted.current?.dispose();
      mounted.current = null;
    };
  }, [kind]);

  const key = latest.current.map((p) => `${p.id}${p.connected ? '+' : '-'}`).join();
  useEffect(() => mounted.current?.update(latest.current), [key]);

  if (failed) return fallback;
  return <div ref={ref} aria-hidden className={className} />;
}
