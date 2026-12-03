import { type RefObject, useEffect } from 'react';

/**
 * Move between the `[data-line]` links and buttons in a window as in Vim: j, k, gg and G.
 * The focused one is the cursor line, so Enter, Tab and screen readers work as usual.
 */
export function useVimKeys(ref: RefObject<HTMLElement | null>): void {
  useEffect(() => {
    let pendingG = false;
    const onKey = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const lines = [...(ref.current?.querySelectorAll<HTMLElement>('[data-line]:not(:disabled)') ?? [])];
      const at = lines.indexOf(document.activeElement as HTMLElement);
      const second = e.key === 'g' && pendingG;
      pendingG = e.key === 'g' && !second;

      let to: number;
      if (e.key === 'j' || (e.key === 'ArrowDown' && at >= 0)) to = Math.min(at + 1, lines.length - 1);
      else if (e.key === 'k' || (e.key === 'ArrowUp' && at >= 0)) to = Math.max(at - 1, 0);
      else if (e.key === 'G') to = lines.length - 1;
      else if (second) to = 0;
      else return;

      const line = lines[to];
      if (!line) return;
      e.preventDefault();
      line.focus();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [ref]);
}
