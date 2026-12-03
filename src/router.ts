import { useSyncExternalStore } from 'react';

export type Route = { name: 'home' } | { name: 'practice'; packId: string } | { name: 'notFound' };

export function parseRoute(pathname: string): Route {
  if (pathname === '/') return { name: 'home' };
  const m = pathname.match(/^\/practice\/([a-z-]+)\/?$/);
  return m ? { name: 'practice', packId: m[1]! } : { name: 'notFound' };
}

const listeners = new Set<() => void>();
const subscribe = (fn: () => void) => {
  listeners.add(fn);
  window.addEventListener('popstate', fn);
  return () => {
    listeners.delete(fn);
    window.removeEventListener('popstate', fn);
  };
};

export function navigate(path: string): void {
  history.pushState(null, '', path);
  window.scrollTo(0, 0);
  listeners.forEach((fn) => fn());
}

export function usePathname(): string {
  return useSyncExternalStore(subscribe, () => location.pathname);
}
