import { PACKS, PACK_GROUPS, TUTOR_URL } from '../packs';
import { Scene } from '../scene/Scene';
import { Link, Page, buttonClass } from './ui';

export function Home() {
  return (
    <Page wide>
      <div className="grid items-center gap-x-10 md:grid-cols-[1fr_1.05fr]">
        <section>
          <h1 className="mt-2 text-4xl font-black leading-[1.05] text-balance text-white md:text-6xl">How well do you know Vim?</h1>
          <p className="mt-4 text-lg text-slate-300">
            Free quizzes on Vim and Linux, open to everyone. See the answer after each question and learn what you missed.
          </p>
          <div className="mt-7 flex flex-wrap gap-3">
            <Link to={`/practice/${PACKS[0]!.id}`} className={`${buttonClass()} px-6 py-3.5 text-lg`}>
              Start with {PACKS[0]!.quiz.title}
            </Link>
            <Link to="/create" className={`${buttonClass('secondary')} px-6 py-3.5 text-lg`}>
              Create a quiz
            </Link>
          </div>
        </section>
        <Scene className="h-64 md:h-[28rem]" />
      </div>

      <h2 className="sr-only">All quizzes</h2>
      {PACK_GROUPS.map((group) => (
        <section key={group} className="mt-10" aria-labelledby={`group-${group}`}>
          <div className="mb-4 flex flex-wrap items-baseline gap-x-4">
            <h3 id={`group-${group}`} className="text-2xl font-bold text-white">
              {group}
            </h3>
            {group === 'Vim' && (
              <a href={TUTOR_URL} target="_blank" rel="noreferrer" className="text-sm text-violet-300 underline">
                Learn these in Vim TypeTutor
              </a>
            )}
          </div>
          <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {PACKS.filter((p) => p.group === group).map((pack) => (
              <li key={pack.id}>
                <Link
                  to={`/practice/${pack.id}`}
                  className="key block rounded-2xl bg-panel p-5 [--depth:7px] [--side:#0d0a22] hover:bg-line focus-visible:outline-2 focus-visible:outline-violet-300"
                >
                  <span className="block text-lg font-bold text-white">{pack.quiz.title}</span>
                  <span className="text-sm text-slate-300">{pack.quiz.questions.length} questions</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </Page>
  );
}
