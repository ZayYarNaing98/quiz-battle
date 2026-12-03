import { type ComponentProps, type ReactNode, useState } from 'react';
import { TUTOR_URL } from '../packs';
import { navigate } from '../router';

export function Link({ to, ...props }: { to: string } & Omit<ComponentProps<'a'>, 'href' | 'onClick'>) {
  return (
    <a
      href={to}
      onClick={(e) => {
        if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
        e.preventDefault();
        navigate(to);
      }}
      {...props}
    />
  );
}

const REPO = 'https://github.com/ZayYarNaing98/vim-quiz';

/** The same header as Vim TypeTutor, so the two sites feel like one. */
export function Page({ children }: { children: ReactNode }) {
  return (
    <>
      <header className="app-header">
        <div className="app-header-inner">
          <Link to="/" className="brand">
            <span className="brand-badge" aria-hidden>
              Q
            </span>
            Vim Quiz
          </Link>
          <nav className="main-nav">
            <a href={TUTOR_URL}>Lessons</a>
            <a href={`${TUTOR_URL}/typing`}>Typing</a>
          </nav>
        </div>
      </header>
      <main>{children}</main>
      <footer>
        <span>Vim Quiz is open source.</span>
        <a href={`${REPO}/blob/main/CONTRIBUTING.md`}>Suggest a question</a>
        <a href={REPO}>Source on GitHub</a>
      </footer>
    </>
  );
}

export function CopyLinkButton({ url }: { url: string }) {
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
    <button type="button" className="btn" onClick={copy} aria-live="polite">
      {{ idle: 'Copy link', copied: 'Link copied', failed: 'Could not copy' }[state]}
    </button>
  );
}
