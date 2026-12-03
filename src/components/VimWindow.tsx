import type { ReactNode, Ref } from 'react';

interface WindowProps {
  /** File name in the status line. */
  file: string;
  /** Right side of the status line. */
  position: string;
  /** Vim's message line, under the status line. */
  message?: ReactNode;
  children: ReactNode;
  ref?: Ref<HTMLDivElement>;
}

/** A Vim window: numbered lines, `~` past the end, a status line and a message line. */
export function VimWindow({ file, position, message, children, ref }: WindowProps) {
  return (
    <div className="vim-window" ref={ref}>
      <div className="vim-buffer">{children}</div>
      <div className="vim-tildes" aria-hidden>
        {'~\n~\n~'}
      </div>
      <div className="vim-status">
        <span className="vim-mode">NORMAL</span>
        <span className="vim-file">{file}</span>
        <span className="vim-position">{position}</span>
      </div>
      {message && (
        <div className="vim-message" role="status">
          {message}
        </div>
      )}
    </div>
  );
}

/** One buffer line. CSS counts the line numbers. */
export function Line({ children, className = '' }: { children?: ReactNode; className?: string }) {
  return <div className={`vim-line ${className}`}>{children}</div>;
}
