import type { ButtonHTMLAttributes, ReactNode } from 'react';
import { navigate } from '../router';
import type { ConnectionState } from '../useRoom';

type Variant = 'primary' | 'secondary' | 'danger' | 'ghost';

const VARIANTS: Record<Variant, string> = {
  primary: 'bg-violet-500 text-white hover:bg-violet-400 disabled:bg-violet-500/40',
  secondary: 'bg-panel text-slate-100 ring-1 ring-line hover:bg-line disabled:opacity-50',
  danger: 'bg-rose-600 text-white hover:bg-rose-500 disabled:opacity-50',
  ghost: 'text-slate-300 hover:bg-panel hover:text-white disabled:opacity-50',
};

export function Button({
  variant = 'primary',
  className = '',
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant }) {
  return (
    <button
      type="button"
      className={`inline-flex items-center justify-center gap-2 rounded-xl px-4 py-2.5 font-semibold transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violet-300 disabled:cursor-not-allowed ${VARIANTS[variant]} ${className}`}
      {...props}
    />
  );
}

export function Link({ to, children, className = '' }: { to: string; children: ReactNode; className?: string }) {
  return (
    <a
      href={to}
      className={className}
      onClick={(e) => {
        if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
        e.preventDefault();
        navigate(to);
      }}
    >
      {children}
    </a>
  );
}

export function Logo({ small = false }: { small?: boolean }) {
  return (
    <Link to="/" className="inline-flex items-center gap-2 font-black tracking-tight text-white">
      <span className={`grid grid-cols-2 gap-0.5 ${small ? 'h-5 w-5' : 'h-7 w-7'}`} aria-hidden>
        <span className="rounded-sm bg-rose-600" />
        <span className="rounded-sm bg-sky-600" />
        <span className="rounded-sm bg-amber-500" />
        <span className="rounded-sm bg-emerald-600" />
      </span>
      <span className={small ? 'text-base' : 'text-xl'}>Quiz Battle</span>
    </Link>
  );
}

export function Page({ children, wide = false }: { children: ReactNode; wide?: boolean }) {
  return (
    <div className="min-h-dvh">
      <header className="mx-auto flex max-w-5xl items-center justify-between px-4 py-4">
        <Logo />
        <nav className="flex gap-1 text-sm">
          <Link to="/quizzes" className="rounded-lg px-3 py-2 text-slate-300 hover:bg-panel hover:text-white">
            My quizzes
          </Link>
          <Link to="/create" className="rounded-lg px-3 py-2 text-slate-300 hover:bg-panel hover:text-white">
            Create
          </Link>
        </nav>
      </header>
      <main className={`mx-auto px-4 pb-16 ${wide ? 'max-w-5xl' : 'max-w-xl'}`}>{children}</main>
    </div>
  );
}

export function ErrorList({ errors }: { errors: string[] }) {
  if (errors.length === 0) return null;
  return (
    <div role="alert" className="rounded-xl bg-rose-950/60 p-4 text-sm text-rose-100 ring-1 ring-rose-800">
      {errors.length === 1 ? (
        <p>{errors[0]}</p>
      ) : (
        <ul className="list-disc space-y-1 pl-5">
          {errors.map((e) => (
            <li key={e}>{e}</li>
          ))}
        </ul>
      )}
    </div>
  );
}

export function ConnectionBanner({ state, onRetry }: { state: ConnectionState; onRetry: () => void }) {
  if (state === 'open' || state === 'closed') return null;
  return (
    <div role="status" className="fixed inset-x-0 top-0 z-50 flex items-center justify-center gap-3 bg-amber-500 px-4 py-2 text-sm font-semibold text-amber-950">
      {state === 'connecting' ? 'Connecting…' : 'Connection lost. Reconnecting…'}
      {state === 'reconnecting' && (
        <button type="button" onClick={onRetry} className="rounded-md bg-amber-950/15 px-2 py-0.5 underline-offset-2 hover:underline">
          Reconnect now
        </button>
      )}
    </div>
  );
}

export function ordinal(n: number): string {
  const s = ['th', 'st', 'nd', 'rd'];
  const v = n % 100;
  return n + (s[(v - 20) % 10] ?? s[v] ?? s[0]!);
}
