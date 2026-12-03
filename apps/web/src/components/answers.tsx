/** Each answer has a letter, a colour and a shape, so it never relies on colour alone. */
export const ANSWER_STYLES = [
  { letter: 'A', bg: 'bg-rose-600 [--side:#881337]', text: 'text-white', shape: 'triangle' },
  { letter: 'B', bg: 'bg-sky-700 [--side:#0c4a6e]', text: 'text-white', shape: 'diamond' },
  { letter: 'C', bg: 'bg-amber-400 [--side:#b45309] [--code-bg:rgb(255_255_255/0.35)]', text: 'text-amber-950', shape: 'circle' },
  { letter: 'D', bg: 'bg-emerald-700 [--side:#064e3b]', text: 'text-white', shape: 'square' },
] as const;

export function Shape({ index, className = 'h-6 w-6' }: { index: number; className?: string }) {
  const shape = ANSWER_STYLES[index]?.shape;
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden fill="currentColor">
      {shape === 'triangle' && <path d="M12 3 22 20H2z" />}
      {shape === 'diamond' && <path d="M12 2 22 12 12 22 2 12z" />}
      {shape === 'circle' && <circle cx="12" cy="12" r="10" />}
      {shape === 'square' && <rect x="3" y="3" width="18" height="18" rx="2" />}
    </svg>
  );
}
