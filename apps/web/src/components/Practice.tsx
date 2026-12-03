import { useState } from 'react';
import { ApiError } from '../api';
import { type Pack, lessonUrl } from '../packs';
import { ANSWER_STYLES, Shape } from './answers';
import { hostQuiz } from './Home';
import { RichText } from './RichText';
import { Button, ErrorList, Link, Page, buttonClass } from './ui';

export function LessonLink({ text, className = '' }: { text: string; className?: string }) {
  const url = lessonUrl(text);
  if (!url) return null;
  return (
    <a href={url} target="_blank" rel="noreferrer" className={`underline underline-offset-2 ${className}`}>
      Learn this in Vim TypeTutor
    </a>
  );
}

/** Play a built-in quiz alone: no room, no timer, and the answer straight after each question. */
export function Practice({ pack }: { pack: Pack }) {
  const { title, questions } = pack.quiz;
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

  const q = questions[index]!;
  const choice = choices[index];
  const answered = choice !== undefined;
  const right = choice === q.correct;

  return (
    <Page wide>
      <div className="mb-4 flex items-baseline justify-between gap-4">
        <h1 className="text-xl font-bold text-white">{title}</h1>
        <p className="text-slate-300">
          Question {index + 1} of {questions.length}
        </p>
      </div>
      <div className="slab grid min-h-40 place-items-center p-6 text-center">
        <h2 className="text-2xl font-black leading-tight text-white md:text-4xl">
          <RichText text={q.text} />
        </h2>
      </div>

      <div className="mt-6 grid gap-4 sm:grid-cols-2">
        {q.options.map((option, i) => {
          const style = ANSWER_STYLES[i]!;
          const state = !answered ? 'hover:brightness-110' : i === q.correct ? 'outline-4 outline-white' : i === choice ? '' : 'opacity-40';
          return (
            <button
              key={`${index}-${i}`}
              type="button"
              disabled={answered}
              onClick={() => setChoices([...choices, i])}
              className={`key flex min-h-20 items-center gap-4 rounded-2xl px-5 py-3 text-left text-xl font-bold [--depth:8px] focus-visible:outline-4 focus-visible:outline-white ${style.bg} ${style.text} ${state}`}
            >
              <Shape index={i} className="h-7 w-7 shrink-0" />
              <span className="min-w-0 flex-1 break-words">
                <RichText text={option} />
              </span>
              {answered && i === q.correct && <span className="text-sm">Correct</span>}
              {answered && i === choice && !right && <span className="text-sm">Your answer</span>}
            </button>
          );
        })}
      </div>

      <div className="mt-6 flex min-h-16 flex-wrap items-center justify-between gap-4" role="status">
        {answered && (
          <>
            <p className="text-lg text-slate-200">
              <span className="mr-3 font-bold text-white">{right ? 'Correct!' : 'Not this time.'}</span>
              {!right && <LessonLink text={q.text} className="text-violet-300" />}
            </p>
            <Button autoFocus onClick={() => setIndex(index + 1)} className="px-8 py-3 text-lg">
              {index + 1 < questions.length ? 'Next question' : 'See your score'}
            </Button>
          </>
        )}
      </div>
    </Page>
  );
}

function Summary({ pack, choices, onRestart }: { pack: Pack; choices: number[]; onRestart: () => void }) {
  const [error, setError] = useState<string | null>(null);
  const [opening, setOpening] = useState(false);
  const { questions, title } = pack.quiz;
  const missed = questions.filter((q, i) => choices[i] !== q.correct);

  const host = async () => {
    setOpening(true);
    try {
      await hostQuiz({ quiz: pack.quiz });
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not open a room.');
      setOpening(false);
    }
  };

  return (
    <Page>
      <div className="mt-6 text-center">
        <p className="text-slate-300">{title}</p>
        <h1 className="mt-1 text-5xl font-black text-white">
          {questions.length - missed.length} out of {questions.length}
        </h1>
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <Button onClick={onRestart}>Try again</Button>
          <Button variant="secondary" onClick={host} disabled={opening}>
            {opening ? 'Opening a room…' : 'Host it for a group'}
          </Button>
          <Link to="/" className={buttonClass('secondary')}>
            Other quizzes
          </Link>
        </div>
      </div>
      {error && (
        <div className="mt-6">
          <ErrorList errors={[error]} />
        </div>
      )}
      {missed.length > 0 && (
        <section className="slab mt-10 p-5">
          <h2 className="text-lg font-bold text-white">To review</h2>
          <ul className="mt-2 divide-y divide-line">
            {missed.map((q) => (
              <li key={q.text} className="py-3 text-slate-200">
                <p className="font-semibold text-white">
                  <RichText text={q.text} />
                </p>
                <p className="mt-1">
                  Answer: <RichText text={q.options[q.correct]!} />
                </p>
                <LessonLink text={q.text} className="text-sm text-violet-300" />
              </li>
            ))}
          </ul>
        </section>
      )}
    </Page>
  );
}
