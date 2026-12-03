import { PIN_PATTERN, type Quiz } from '@quiz/engine';
import { type FormEvent, useState } from 'react';
import { ApiError, api } from '../api';
import { navigate } from '../router';
import { PACKS, PACK_GROUPS, type Pack, TUTOR_URL } from '../packs';
import { Scene } from '../scene/Scene';
import { storage } from '../storage';
import { Button, ErrorList, Link, Page, buttonClass } from './ui';

/** Create a room for a quiz, remember the host token on this device, and open the host screen. */
export async function hostQuiz(source: { quizId: string } | { quiz: Quiz }): Promise<void> {
  const { pin, hostToken } = await api.createRoom(source);
  storage.setHostToken(pin, hostToken);
  navigate(`/host/${pin}`);
}

export function JoinForm({ autoFocus = true }: { autoFocus?: boolean }) {
  const [error, setError] = useState<string | null>(null);
  const [checking, setChecking] = useState(false);

  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const pin = String(new FormData(e.currentTarget).get('pin') ?? '').replace(/\D/g, '');
    if (!PIN_PATTERN.test(pin)) {
      setError('A game PIN is 6 digits.');
      return;
    }
    setChecking(true);
    try {
      const info = await api.roomInfo(pin);
      if (!info.exists) setError('No game with that PIN. Check the big screen and try again.');
      else if (info.phase === 'podium') setError('That game has finished.');
      else navigate(`/join/${pin}`);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Something went wrong.');
    } finally {
      setChecking(false);
    }
  };

  return (
    <form onSubmit={submit} className="flex flex-col gap-3">
      <label htmlFor="pin" className="sr-only">
        Game PIN
      </label>
      <input
        id="pin"
        name="pin"
        inputMode="numeric"
        autoComplete="off"
        placeholder="Game PIN"
        autoFocus={autoFocus}
        maxLength={7}
        className="w-full rounded-2xl bg-white px-5 py-4 text-center text-3xl font-black tracking-[0.25em] text-ink tabular-nums shadow-[inset_0_5px_0_#c9c5e8] outline-none placeholder:tracking-normal placeholder:text-slate-500 focus:ring-4 focus:ring-violet-400"
      />
      <Button type="submit" disabled={checking} className="py-4 text-xl">
        {checking ? 'Checking…' : 'Join game'}
      </Button>
      {error && <ErrorList errors={[error]} />}
    </form>
  );
}

export function Home() {
  const [error, setError] = useState<string | null>(null);
  const [opening, setOpening] = useState<string | null>(null);

  const hostPack = async (pack: Pack) => {
    setOpening(pack.id);
    setError(null);
    try {
      await hostQuiz({ quiz: pack.quiz });
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not open a room.');
      setOpening(null);
    }
  };

  return (
    <Page wide>
      <div className="grid items-center gap-x-10 md:grid-cols-[1fr_1.05fr]">
        <section>
          <h1 className="mt-2 text-4xl font-black leading-[1.05] text-balance text-white md:text-5xl">How well do you know Vim?</h1>
          <p className="mt-4 text-lg text-slate-300">Live Vim and Linux quizzes for a group. Host on a big screen, play from your phone. Fast correct answers score the most.</p>
        </section>
        <Scene kind="solids" className="h-60 md:row-span-2 md:h-[30rem]" />
        <section className="slab p-5 md:mt-8">
          <h2 className="mb-3 font-semibold text-white">Have a PIN?</h2>
          <JoinForm autoFocus={matchMedia('(pointer: fine)').matches} />
        </section>
      </div>

      <section className="mt-14">
        <div className="mb-5 flex flex-wrap items-end justify-between gap-4">
          <div>
            <h2 className="text-2xl font-bold text-white">Ready-made quizzes</h2>
            <p className="text-slate-300">Play alone at your own pace, or host one live for a group.</p>
          </div>
          <Link to="/create" className={buttonClass()}>
            Create a quiz
          </Link>
        </div>
        {error && (
          <div className="mb-5">
            <ErrorList errors={[error]} />
          </div>
        )}
        {PACK_GROUPS.map((group) => (
          <section key={group} className="mt-8" aria-labelledby={`group-${group}`}>
            <div className="mb-3 flex flex-wrap items-baseline gap-x-4">
              <h3 id={`group-${group}`} className="text-xl font-bold text-white">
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
                <li key={pack.id} className="slab flex flex-col p-5">
                  <h4 className="text-lg font-bold text-white">{pack.quiz.title}</h4>
                  <p className="text-sm text-slate-300">{pack.quiz.questions.length} questions</p>
                  <div className="mt-4 grid grid-cols-2 gap-3">
                    <Link to={`/practice/${pack.id}`} className={buttonClass()}>
                      Play alone
                    </Link>
                    <Button variant="secondary" onClick={() => hostPack(pack)} disabled={opening !== null}>
                      {opening === pack.id ? 'Opening…' : 'Host'}
                    </Button>
                  </div>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </section>
    </Page>
  );
}
