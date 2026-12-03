import { type ButtonHTMLAttributes, type ReactNode, useState } from 'react';
import { navigate } from '../router';

type Variant = 'primary' | 'secondary' | 'danger' | 'ghost';

const VARIANTS: Record<Variant, string> = {
  primary: 'key [--side:#4c1d95] bg-violet-600 text-white hover:bg-violet-500 disabled:opacity-50',
  secondary: 'key [--side:#1a1640] bg-line text-white hover:bg-[#4a4290] disabled:opacity-50',
  danger: 'key [--side:#881337] bg-rose-600 text-white hover:bg-rose-500 disabled:opacity-50',
  ghost: 'text-slate-300 hover:bg-panel hover:text-white disabled:opacity-50',
};

/** Button looks, for links that should match. */
export const buttonClass = (variant: Variant = 'primary') =>
  `inline-flex items-center justify-center gap-2 rounded-xl px-4 py-2.5 font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violet-300 disabled:cursor-not-allowed ${VARIANTS[variant]}`;

export function Button({
  variant = 'primary',
  className = '',
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant }) {
  return (
    <button
      type="button"
      className={`${buttonClass(variant)} ${className}`}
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
      <span className={small ? 'text-base' : 'text-xl'}>Vim Quiz</span>
    </Link>
  );
}

const REPO = 'https://github.com/ZayYarNaing98/vim-quiz';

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
      <footer className="mx-auto flex max-w-5xl flex-wrap gap-x-5 gap-y-1 border-t border-line px-4 py-6 text-sm text-slate-300">
        <span className="mr-auto">Vim Quiz is open source.</span>
        <a href={`${REPO}/blob/main/CONTRIBUTING.md`} className="underline hover:text-white">
          Suggest a question
        </a>
        <a href={REPO} className="underline hover:text-white">
          Source on GitHub
        </a>
      </footer>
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

export function CopyLinkButton({ url, label = 'Copy link' }: { url: string; label?: string }) {
  const [state, setState] = useState<'idle' | 'copied' | 'failed'>('idle');
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(url);
      setState('copied');
    } catch {
      setState('failed');
    }
    setTimeout(() => setState('idle'), 2000);
  };
  return (
    <Button variant="secondary" onClick={copy} aria-live="polite">
      {{ idle: label, copied: 'Link copied', failed: 'Could not copy' }[state]}
    </Button>
  );
}
