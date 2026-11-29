import type { HostView } from '@quiz/engine';
import { useState } from 'react';
import { storage } from '../storage';
import { type Ack, useRoom } from '../useRoom';
import { ANSWER_STYLES, OptionTile, Shape } from './answers';
import { Countdown } from './Countdown';
import { Leaderboard, Podium } from './Leaderboard';
import { QrCode } from './QrCode';
import { Button, ConnectionBanner, ErrorList, Link, Logo } from './ui';

const formatPin = (pin: string) => `${pin.slice(0, 3)} ${pin.slice(3)}`;

export function HostScreen({ pin }: { pin: string }) {
  const hostToken = storage.hostToken(pin);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const room = useRoom<HostView>(pin, {
    onOpen: (request) => {
      if (!hostToken) return;
      void request('host:claim', { hostToken }).then((ack) => {
        if (!ack.ok) setError(ack.error.message);
      });
    },
  });

  if (!hostToken) {
    return (
      <Message title="This device isn't hosting room " pin={pin}>
        Only the device that created the room can host it. Players join at <Link to={`/join/${pin}`} className="underline">/join/{pin}</Link>.
      </Message>
    );
  }
  if (room.state === 'closed') {
    return (
      <Message title="Room closed" pin={pin}>
        This room closed after 2 hours without activity.
      </Message>
    );
  }

  const act = async (type: string, payload: object = {}) => {
    setBusy(true);
    const ack: Ack = await room.request(type, payload);
    setBusy(false);
    setError(ack.ok ? null : ack.error.message);
  };

  const view = room.view;
  return (
    <div className="flex min-h-dvh flex-col">
      <ConnectionBanner state={room.state} onRetry={room.reconnectNow} />
      <header className="flex items-center justify-between gap-4 px-6 py-4">
        <Logo small />
        {view && (
          <div className="flex items-center gap-4 text-slate-300">
            <span className="hidden truncate md:inline">{view.title}</span>
            {view.question && (
              <span className="rounded-full bg-panel px-3 py-1 text-sm font-semibold ring-1 ring-line">
                Question {view.question.index + 1} of {view.question.total}
              </span>
            )}
            {view.phase !== 'lobby' && <span className="font-mono font-bold text-white">PIN {formatPin(pin)}</span>}
          </div>
        )}
      </header>

      <main className="flex flex-1 flex-col px-6 pb-6">
        {error && (
          <div className="mx-auto mb-4 w-full max-w-3xl">
            <ErrorList errors={[error]} />
          </div>
        )}
        {!view ? (
          <p className="m-auto text-slate-400">Opening the room…</p>
        ) : view.phase === 'lobby' ? (
          <Lobby view={view} busy={busy} act={act} />
        ) : view.phase === 'question' || view.phase === 'reveal' ? (
          <QuestionStage view={view} busy={busy} act={act} clockOffset={room.clockOffset} />
        ) : view.phase === 'leaderboard' ? (
          <div className="mx-auto w-full max-w-3xl">
            <h2 className="mb-6 text-center text-4xl font-black text-white">Leaderboard</h2>
            <Leaderboard entries={view.leaderboard} />
            <div className="mt-8 flex justify-end">
              <Button onClick={() => act('host:advance')} disabled={busy} className="px-8 py-3 text-lg">
                {view.question && view.question.index + 1 >= view.question.total ? 'Show results' : 'Next question'}
              </Button>
            </div>
          </div>
        ) : (
          <Final view={view} busy={busy} act={act} />
        )}
      </main>
    </div>
  );
}

type Act = (type: string, payload?: object) => Promise<void>;

function Lobby({ view, busy, act }: { view: HostView; busy: boolean; act: Act }) {
  const joinUrl = `${location.origin}/join/${view.pin}`;
  return (
    <div className="mx-auto grid w-full max-w-6xl flex-1 gap-8 md:grid-cols-[auto_1fr]">
      <section className="flex flex-col items-center gap-4 self-start rounded-3xl bg-panel p-8 ring-1 ring-line">
        <p className="text-lg text-slate-300">
          Join at <span className="font-bold text-white">{location.host}</span>
        </p>
        <p className="text-sm uppercase tracking-widest text-slate-400">Game PIN</p>
        <p className="font-mono text-7xl font-black tracking-wider text-white md:text-8xl">{formatPin(view.pin)}</p>
        <QrCode value={joinUrl} label={`QR code to join room ${view.pin}`} className="mt-2 w-56 rounded-xl" />
      </section>

      <section className="flex flex-col">
        <div className="mb-4 flex items-center justify-between gap-4">
          <div>
            <h1 className="text-3xl font-black text-white">{view.title}</h1>
            <p className="text-slate-400">
              {view.questionCount} question{view.questionCount === 1 ? '' : 's'} · {view.players.length} player{view.players.length === 1 ? '' : 's'}
            </p>
          </div>
          <Button onClick={() => act('host:start')} disabled={busy || view.players.length === 0} className="px-8 py-3 text-lg">
            Start
          </Button>
        </div>
        {view.players.length === 0 ? (
          <p className="m-auto text-xl text-slate-400">Waiting for players…</p>
        ) : (
          <ul className="flex flex-wrap content-start gap-3">
            {view.players.map((p) => (
              <li key={p.id} className="pop-in group flex items-center gap-2 rounded-full bg-panel py-2 pl-4 pr-2 text-lg font-semibold text-white ring-1 ring-line">
                <span className={p.connected ? '' : 'opacity-50'}>{p.name}</span>
                <button
                  type="button"
                  onClick={() => act('host:kick', { playerId: p.id })}
                  className="grid h-7 w-7 place-items-center rounded-full text-slate-400 hover:bg-rose-600 hover:text-white"
                  aria-label={`Remove ${p.name}`}
                  title={`Remove ${p.name}`}
                >
                  ×
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

function QuestionStage({ view, busy, act, clockOffset }: { view: HostView; busy: boolean; act: Act; clockOffset: number }) {
  const q = view.question!;
  const revealed = view.phase === 'reveal';
  const totalVotes = view.distribution?.reduce((a, b) => a + b, 0) ?? 0;
  const maxVotes = Math.max(1, ...(view.distribution ?? [0]));

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-6">
      <div className="flex items-center gap-6 rounded-3xl bg-panel p-6 ring-1 ring-line md:p-10">
        <h1 className="min-w-0 flex-1 text-3xl font-black leading-tight text-white md:text-5xl">{q.text}</h1>
        {!revealed && <Countdown endsAt={q.endsAt} seconds={q.seconds} clockOffset={clockOffset} size={110} />}
      </div>

      <div className="flex flex-1 items-center justify-center">
        {revealed && view.distribution ? (
          <div className="flex h-48 items-end gap-6" aria-label="How players answered">
            {view.distribution.map((count, i) => (
              <div key={i} className="flex w-20 flex-col items-center gap-2">
                <span className="text-2xl font-black tabular-nums text-white">{count}</span>
                <div
                  className={`w-full rounded-t-lg ${ANSWER_STYLES[i]!.bar} ${i === view.correct ? '' : 'opacity-40'}`}
                  style={{ height: `${Math.max((count / maxVotes) * 140, 6)}px` }}
                />
                <span className={i === view.correct ? 'text-white' : 'text-slate-500'}>
                  <Shape index={i} className="h-6 w-6" />
                </span>
              </div>
            ))}
          </div>
        ) : (
          <p className="text-2xl text-slate-300">
            <span className="text-5xl font-black tabular-nums text-white">{view.answeredCount}</span> / {view.eligibleCount} answered
          </p>
        )}
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        {q.options.map((text, i) => (
          <OptionTile key={i} index={i} text={text} correct={revealed ? i === view.correct : undefined} />
        ))}
      </div>

      <div className="flex items-center justify-between">
        <span className="text-slate-400">{revealed ? `${totalVotes} answer${totalVotes === 1 ? '' : 's'}` : ''}</span>
        <Button onClick={() => act('host:advance')} disabled={busy} variant={revealed ? 'primary' : 'secondary'} className="px-8 py-3 text-lg">
          {revealed ? 'Leaderboard' : 'End question now'}
        </Button>
      </div>
    </div>
  );
}

function Final({ view, busy, act }: { view: HostView; busy: boolean; act: Act }) {
  const [showAll, setShowAll] = useState(false);
  return (
    <div className="mx-auto flex w-full max-w-4xl flex-col gap-10">
      <h1 className="text-center text-5xl font-black text-white">Results</h1>
      <Podium entries={view.leaderboard.slice(0, 3)} />
      {view.leaderboard.length > 3 && (
        <div>
          <Button variant="ghost" onClick={() => setShowAll(!showAll)} aria-expanded={showAll}>
            {showAll ? 'Hide full results' : `Show all ${view.leaderboard.length} players`}
          </Button>
          {showAll && (
            <div className="mt-4">
              <Leaderboard entries={view.leaderboard} limit={Infinity} />
            </div>
          )}
        </div>
      )}
      <div className="flex justify-center gap-3">
        <Button onClick={() => act('host:restart')} disabled={busy} className="px-6 py-3">
          Play again
        </Button>
        <Link to="/" className="rounded-xl px-6 py-3 font-semibold text-slate-300 ring-1 ring-line hover:bg-panel">
          Finish
        </Link>
      </div>
    </div>
  );
}

function Message({ title, pin, children }: { title: string; pin: string; children: React.ReactNode }) {
  return (
    <div className="grid min-h-dvh place-items-center px-6">
      <div className="max-w-md text-center">
        <Logo />
        <h1 className="mt-8 text-2xl font-bold text-white">
          {title}
          {title.endsWith(' ') ? formatPin(pin) : ''}
        </h1>
        <p className="mt-3 text-slate-300">{children}</p>
        <Link to="/" className="mt-6 inline-block text-violet-300 underline">
          Back to home
        </Link>
      </div>
    </div>
  );
}
