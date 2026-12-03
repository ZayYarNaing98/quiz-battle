import { useLayoutEffect, useRef, useState } from 'react';
import { type Pack, lessonUrl } from '../packs';
import { useVimKeys } from '../useVimKeys';
import { RichText } from './RichText';
import { Line, VimWindow } from './VimWindow';
import { CopyLinkButton, Link, Page } from './ui';

function LessonLink({ text }: { text: string }) {
  const url = lessonUrl(text);
  if (!url) return null;
  return (
    <a href={url} target="_blank" rel="noreferrer">
      Learn this in Vim TypeTutor
    </a>
  );
}

/** Play a quiz at your own pace, with the answer straight after each question. */
export function Practice({ pack }: { pack: Pack }) {
  const { questions } = pack.quiz;
  const [index, setIndex] = useState(0);
  /** The option chosen for each question answered so far. */
  const [choices, setChoices] = useState<number[]>([]);

  if (index >= questions.length) {
    return (
      <Summary
        pack={pack}
        choices={choices}
        onRestart={() => {
          setIndex(0);
          setChoices([]);
        }}
      />
    );
  }
  return (
    <QuestionView
      key={index}
      pack={pack}
      index={index}
      choice={choices[index]}
      onChoose={(i) => setChoices([...choices, i])}
      onNext={() => setIndex(index + 1)}
    />
  );
}

interface QuestionProps {
  pack: Pack;
  index: number;
  choice: number | undefined;
  onChoose: (option: number) => void;
  onNext: () => void;
}

function QuestionView({ pack, index, choice, onChoose, onNext }: QuestionProps) {
  const { title, questions } = pack.quiz;
  const q = questions[index]!;
  const answered = choice !== undefined;
  const right = choice === q.correct;
  const ref = useRef<HTMLDivElement>(null);
  useVimKeys(ref);
  // The cursor starts on the first answer, and moves to the button once answered.
  useLayoutEffect(() => {
    if (!answered) ref.current?.querySelector<HTMLElement>('[data-line]')?.focus({ preventScroll: true });
  }, [answered]);

  return (
    <Page>
      <VimWindow
        ref={ref}
        file={`${pack.id}.quiz`}
        position={`${index + 1}/${questions.length}`}
        message={
          !answered ? (
            <span className="key-help">
              <kbd>j</kbd> down <kbd>k</kbd> up <kbd>Enter</kbd> answer
            </span>
          ) : right ? (
            <span className="ok-msg">Correct!</span>
          ) : (
            <>
              <span className="error-msg">Not this time.</span> <LessonLink text={q.text} />
            </>
          )
        }
      >
        <Line>
          <h1 className="comment">
            " {title}: question {index + 1} of {questions.length}
          </h1>
        </Line>
        <Line />
        <Line>
          <h2 id="question" className="question">
            <RichText text={q.text} />
          </h2>
        </Line>
        <Line />
        <div role="group" aria-labelledby="question">
          {q.options.map((option, i) => {
            const isAnswer = answered && i === q.correct;
            const isMiss = answered && i === choice && !right;
            return (
              <Line key={option}>
                <button
                  type="button"
                  data-line
                  disabled={answered}
                  className={`entry${isAnswer ? ' correct' : isMiss ? ' missed' : ''}`}
                  onClick={() => onChoose(i)}
                >
                  <span>
                    <span className="checkbox" aria-hidden>
                      {isAnswer ? '[x]' : isMiss ? '[-]' : '[ ]'}
                    </span>{' '}
                    <RichText text={option} />
                  </span>
                  {isAnswer && <span className="note">Correct answer</span>}
                  {isMiss && <span className="note">Your answer</span>}
                </button>
              </Line>
            );
          })}
        </div>
      </VimWindow>
      <div className="actions">
        {answered && (
          <button type="button" className="btn btn-primary" autoFocus onClick={onNext}>
            {index + 1 < questions.length ? 'Next question' : 'See your score'}
          </button>
        )}
        <Link to="/" className="btn">
          All quizzes
        </Link>
      </div>
    </Page>
  );
}

function Summary({ pack, choices, onRestart }: { pack: Pack; choices: number[]; onRestart: () => void }) {
  const { questions, title } = pack.quiz;
  const missed = questions.filter((q, i) => choices[i] !== q.correct);
  const score = questions.length - missed.length;
  useLayoutEffect(() => {
    window.scrollTo(0, 0);
  }, []);

  return (
    <Page>
      <VimWindow file={`${pack.id}.quiz`} position={`${Math.round((score / questions.length) * 100)}%`}>
        <Line>
          <span className="comment">" {title}</span>
        </Line>
        <Line />
        <Line>
          <h1 className="question">
            {score} out of {questions.length}
          </h1>
        </Line>
      </VimWindow>
      <div className="actions">
        <button type="button" className="btn btn-primary" autoFocus onClick={onRestart}>
          Try again
        </button>
        <CopyLinkButton url={location.href} />
        <Link to="/" className="btn">
          All quizzes
        </Link>
      </div>
      {missed.length > 0 && (
        <section className="review">
          <VimWindow file="[Quickfix List]" position={`${missed.length} missed`}>
            <Line>
              <h2 className="directory">To review</h2>
            </Line>
            {missed.map((q) => (
              <div key={q.text}>
                <Line />
                <Line>
                  <span>
                    <RichText text={q.text} />
                  </span>
                </Line>
                <Line className="indent">
                  <span className="correct">
                    <RichText text={q.options[q.correct]!} />
                  </span>
                </Line>
                {lessonUrl(q.text) && (
                  <Line className="indent">
                    <LessonLink text={q.text} />
                  </Line>
                )}
              </div>
            ))}
          </VimWindow>
        </section>
      )}
    </Page>
  );
}
