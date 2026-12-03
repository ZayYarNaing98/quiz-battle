import { Fragment, useLayoutEffect, useRef } from 'react';
import { PACKS, PACK_GROUPS } from '../packs';
import { useVimKeys } from '../useVimKeys';
import { Line, VimWindow } from './VimWindow';
import { Link, Page } from './ui';

export function Home() {
  const ref = useRef<HTMLDivElement>(null);
  useVimKeys(ref);
  useLayoutEffect(() => {
    ref.current?.querySelector<HTMLElement>('[data-line]')?.focus({ preventScroll: true });
  }, []);

  return (
    <Page>
      <h1>How well do you know Vim?</h1>
      <p className="intro">
        Free quizzes on Vim and Linux, open to everyone. See the answer after each question and learn what you missed.
      </p>
      <VimWindow
        ref={ref}
        file="quizzes/"
        position={`${PACKS.length} quizzes`}
        message={
          <span className="key-help">
            <kbd>j</kbd> down <kbd>k</kbd> up <kbd>Enter</kbd> open
          </span>
        }
      >
        {PACK_GROUPS.map((group, i) => (
          <Fragment key={group}>
            {i > 0 && <Line />}
            <Line>
              <h2 className="directory">{group}/</h2>
            </Line>
            {PACKS.filter((p) => p.group === group).map((pack) => (
              <Line key={pack.id}>
                <Link to={`/practice/${pack.id}`} className="entry quiz" data-line>
                  <span>{pack.quiz.title}</span>
                  <span className="comment">{pack.quiz.questions.length} questions</span>
                </Link>
              </Line>
            ))}
          </Fragment>
        ))}
      </VimWindow>
    </Page>
  );
}
