/** Each answer has a letter, a colour and a shape, so it never relies on colour alone. */
export const ANSWER_STYLES = [
  { letter: 'A', bg: 'bg-rose-600', text: 'text-white', bar: 'bg-rose-500', shape: 'triangle' },
  { letter: 'B', bg: 'bg-sky-700', text: 'text-white', bar: 'bg-sky-500', shape: 'diamond' },
  { letter: 'C', bg: 'bg-amber-400', text: 'text-amber-950', bar: 'bg-amber-400', shape: 'circle' },
  { letter: 'D', bg: 'bg-emerald-700', text: 'text-white', bar: 'bg-emerald-500', shape: 'square' },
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

interface TileProps {
  index: number;
  text: string;
  /** Reveal state: true = correct, false = wrong and dimmed, undefined = not revealed. */
  correct?: boolean;
  size?: 'md' | 'lg';
}

/** An option as shown on the host's big screen. */
export function OptionTile({ index, text, correct, size = 'lg' }: TileProps) {
  const style = ANSWER_STYLES[index]!;
  const dim = correct === false ? 'opacity-35' : '';
  const ring = correct === true ? 'ring-4 ring-white' : '';
  return (
    <div
      className={`flex items-center gap-4 rounded-2xl px-5 ${size === 'lg' ? 'min-h-24 py-4 text-2xl md:text-3xl' : 'min-h-16 py-3 text-lg'} font-bold ${style.bg} ${style.text} ${dim} ${ring} transition`}
    >
      <Shape index={index} className="h-8 w-8 shrink-0" />
      <span className="sr-only">{style.letter}.</span>
      <span className="min-w-0 flex-1 break-words">{text}</span>
      {correct === true && (
        <svg viewBox="0 0 24 24" className="h-9 w-9 shrink-0" aria-label="Correct answer" fill="none" stroke="currentColor" strokeWidth={3}>
          <path d="m5 12 5 5L20 7" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      )}
    </div>
  );
}
