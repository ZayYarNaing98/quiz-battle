import { RichText } from './RichText';

/** Each answer has a letter, a colour and a shape, so it never relies on colour alone. */
export const ANSWER_STYLES = [
  { letter: 'A', bg: 'bg-rose-600 [--side:#881337]', text: 'text-white', bar: '#f43f5e', shape: 'triangle' },
  { letter: 'B', bg: 'bg-sky-700 [--side:#0c4a6e]', text: 'text-white', bar: '#0ea5e9', shape: 'diamond' },
  { letter: 'C', bg: 'bg-amber-400 [--side:#b45309] [--code-bg:rgb(255_255_255/0.35)]', text: 'text-amber-950', bar: '#fbbf24', shape: 'circle' },
  { letter: 'D', bg: 'bg-emerald-700 [--side:#064e3b]', text: 'text-white', bar: '#10b981', shape: 'square' },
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
}

/** An option as shown on the host's big screen. */
export function OptionTile({ index, text, correct }: TileProps) {
  const style = ANSWER_STYLES[index]!;
  const state = correct === undefined ? '' : correct ? 'tile-correct outline-4 outline-white' : 'tile-wrong';
  return (
    <div
      className={`key tile flex min-h-24 items-center gap-4 rounded-2xl px-5 py-4 text-2xl font-bold md:text-3xl ${style.bg} ${style.text} ${state}`}
      style={{ animationDelay: `${index * 90}ms` }}
    >
      <Shape index={index} className="h-8 w-8 shrink-0" />
      <span className="sr-only">{style.letter}.</span>
      <span className="min-w-0 flex-1 break-words"><RichText text={text} /></span>
      {correct === true && (
        <svg viewBox="0 0 24 24" className="h-9 w-9 shrink-0" aria-label="Correct answer" fill="none" stroke="currentColor" strokeWidth={3}>
          <path d="m5 12 5 5L20 7" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      )}
    </div>
  );
}
