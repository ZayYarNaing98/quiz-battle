import { PIN_PATTERN, type Quiz } from '@quiz/engine';
import { type FormEvent, useState } from 'react';
import { ApiError, api } from '../api';
import { navigate } from '../router';
import { SAMPLE_QUIZ } from '../sample';
import { storage } from '../storage';
import { Button, ErrorList, Link, Page } from './ui';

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
        className="rounded-2xl bg-white px-5 py-4 text-center font-mono text-3xl font-black tracking-[0.3em] text-ink outline-none placeholder:tracking-normal placeholder:text-slate-400 focus:ring-4 focus:ring-violet-400"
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
  const [starting, setStarting] = useState(false);

  const trySample = async () => {
    setStarting(true);
    try {
      await hostQuiz({ quiz: SAMPLE_QUIZ });
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not open a room.');
      setStarting(false);
    }
  };

  return (
    <Page>
      <section className="mt-8 text-center">
        <h1 className="text-4xl font-black leading-tight text-white md:text-5xl">Live quizzes for your class, team or friends</h1>
        <p className="mt-4 text-lg text-slate-300">Host on a big screen. Everyone plays from their phone. Fast correct answers score the most.</p>
      </section>

      <section className="mt-10 rounded-3xl bg-panel p-6 ring-1 ring-line">
        <h2 className="mb-4 text-center text-lg font-semibold text-white">Have a PIN?</h2>
        <JoinForm />
      </section>

      <section className="mt-6 grid gap-3 sm:grid-cols-2">
        <Link to="/create" className="rounded-2xl bg-panel p-5 ring-1 ring-line transition hover:bg-line">
          <span className="block text-lg font-bold text-white">Create a quiz</span>
          <span className="text-sm text-slate-400">Write questions, save them, host any time.</span>
        </Link>
        <button type="button" onClick={trySample} disabled={starting} className="rounded-2xl bg-panel p-5 text-left ring-1 ring-line transition hover:bg-line disabled:opacity-60">
          <span className="block text-lg font-bold text-white">{starting ? 'Opening a room…' : 'Try a sample game'}</span>
          <span className="text-sm text-slate-400">Host a 5-question web quiz right now.</span>
        </button>
      </section>
      {error && (
        <div className="mt-4">
          <ErrorList errors={[error]} />
        </div>
      )}
    </Page>
  );
}
