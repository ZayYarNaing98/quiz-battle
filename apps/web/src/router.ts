import { useSyncExternalStore } from 'react';

export type Route =
  | { name: 'home' }
  | { name: 'create' }
  | { name: 'edit'; id: string }
  | { name: 'quizzes' }
  | { name: 'practice'; packId: string }
  | { name: 'quiz'; id: string }
  | { name: 'notFound' };

export function parseRoute(pathname: string): Route {
  if (pathname === '/') return { name: 'home' };
  if (pathname === '/create') return { name: 'create' };
  if (pathname === '/quizzes') return { name: 'quizzes' };
  let m = pathname.match(/^\/edit\/([2-9a-zA-Z]{10})\/?$/);
  if (m) return { name: 'edit', id: m[1]! };
  m = pathname.match(/^\/practice\/([a-z-]+)\/?$/);
  if (m) return { name: 'practice', packId: m[1]! };
  m = pathname.match(/^\/quiz\/([2-9a-zA-Z]{10})\/?$/);
  if (m) return { name: 'quiz', id: m[1]! };
  return { name: 'notFound' };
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

export function navigate(path: string, replace = false): void {
  if (replace) history.replaceState(null, '', path);
  else history.pushState(null, '', path);
  window.scrollTo(0, 0);
  listeners.forEach((fn) => fn());
}

export function usePathname(): string {
  return useSyncExternalStore(subscribe, () => location.pathname);
}
