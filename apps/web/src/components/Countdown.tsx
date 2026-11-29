import { useNow } from '../useRoom';

/** Seconds left on the server's clock, as a ring. */
export function Countdown({ endsAt, seconds, clockOffset, size = 88 }: { endsAt: number; seconds: number; clockOffset: number; size?: number }) {
  const now = useNow(100) + clockOffset;
  const leftMs = Math.max(endsAt - now, 0);
  const left = Math.ceil(leftMs / 1000);
  const fraction = Math.min(leftMs / (seconds * 1000), 1);
  const r = 42;
  const circumference = 2 * Math.PI * r;
  const urgent = left <= 5;

  return (
    <div className="relative shrink-0" style={{ width: size, height: size }} role="timer" aria-label={`${left} seconds left`}>
      <svg viewBox="0 0 100 100" className="h-full w-full -rotate-90">
        <circle cx="50" cy="50" r={r} fill="none" stroke="currentColor" strokeWidth="8" className="text-line" />
        <circle
          cx="50"
          cy="50"
          r={r}
          fill="none"
          stroke="currentColor"
          strokeWidth="8"
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={circumference * (1 - fraction)}
          className={urgent ? 'text-rose-500' : 'text-violet-400'}
        />
      </svg>
      <span className={`absolute inset-0 grid place-items-center font-black tabular-nums ${urgent ? 'text-rose-400' : 'text-white'}`} style={{ fontSize: size * 0.36 }}>
        {left}
      </span>
    </div>
  );
}
