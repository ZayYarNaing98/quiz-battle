import { type BotSkill, type HostView, LIMITS } from '@quiz/engine';
import { type CSSProperties, type ReactNode, useState } from 'react';
import { Scene } from '../scene/Scene';
import { storage } from '../storage';
import { type Ack, useRoom } from '../useRoom';
import { ANSWER_STYLES, OptionTile, Shape } from './answers';
import { Countdown } from './Countdown';
import { Leaderboard, Podium } from './Leaderboard';
import { QrCode } from './QrCode';
import { RichText } from './RichText';
import { BotTag, Button, ConnectionBanner, ErrorList, Link, Logo, buttonClass } from './ui';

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
              <span className="well rounded-full px-3 py-1 text-sm font-semibold">
                Question {view.question.index + 1} of {view.question.total}
              </span>
            )}
            {view.phase !== 'lobby' && <span className="font-bold tabular-nums text-white">PIN {formatPin(pin)}</span>}
          </div>
        )}
      </header>

      <main className="flex flex-1 flex-col overflow-x-clip px-4 pb-6 md:px-6">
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
  const bots = view.players.filter((p) => p.bot).length;
  const people = view.players.length - bots;
  const joinUrl = `${location.origin}/join/${view.pin}`;
  return (
    <div className="mx-auto grid w-full max-w-6xl flex-1 gap-8 md:grid-cols-[auto_1fr]">
      <section className="flex flex-col items-center gap-4 slab self-start p-5 md:p-8">
        <p className="text-lg text-slate-300">
          Join at <span className="font-bold text-white">{location.host}</span>
        </p>
        <p className="sr-only">Game PIN {formatPin(view.pin)}</p>
        <div className="flex gap-2" aria-hidden>
          {[...view.pin].map((digit, i) => (
            <span key={i} className={`key rounded-xl bg-white px-1.5 py-2 text-4xl font-black tabular-nums text-ink [--side:#a5a0cf] sm:px-2.5 sm:text-5xl lg:text-6xl ${i === 3 ? 'ml-2' : ''}`}>
              {digit}
            </span>
          ))}
        </div>
        <QrCode value={joinUrl} label={`QR code to join room ${view.pin}`} className="mt-2 w-56 rounded-xl" />
        <a href={`/join/${view.pin}`} target="_blank" rel="noreferrer" className="text-sm text-violet-300 underline">
          Play on this device too
        </a>
      </section>

      <section className="flex min-w-0 flex-col">
        <div className="mb-4 flex items-center justify-between gap-4">
          <div>
            <h1 className="text-3xl font-black text-white">{view.title}</h1>
            <p className="text-slate-400">
              {view.questionCount} question{view.questionCount === 1 ? '' : 's'} · {people} player{people === 1 ? '' : 's'}
              {bots > 0 && ` and ${bots} bot${bots === 1 ? '' : 's'}`}
            </p>
          </div>
          <Button onClick={() => act('host:start')} disabled={busy || view.players.length === 0} className="px-8 py-3 text-lg">
            Start
          </Button>
        </div>
        <div className="relative">
          <Scene kind="crowd" pieces={view.players} className="h-64 md:h-80" />
          {view.players.length === 0 && <p className="absolute inset-x-0 top-1/2 text-center text-xl text-slate-200">Waiting for players…</p>}
        </div>
        <BotControls bots={bots} busy={busy} act={act} />
        {view.players.length > 0 && (
          <ul className="mt-5 flex flex-wrap content-start gap-3">
            {view.players.map((p) => (
              <li key={p.id} className="pop-in slab flex items-center gap-2 py-1.5 pl-4 pr-2 text-lg font-semibold text-white">
                <span className={p.connected ? '' : 'opacity-50'}>{p.name}</span>
                {p.bot && <BotTag />}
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

function BotControls({ bots, busy, act }: { bots: number; busy: boolean; act: Act }) {
  const [skill, setSkill] = useState<BotSkill>('medium');
  const space = LIMITS.maxBots - bots;
  const add = (count: number) => act('host:addBots', { count: Math.min(count, space), skill });
  return (
    <div className="slab mt-4 flex flex-wrap items-center gap-3 px-4 py-3">
      <div className="mr-auto">
        <p className="font-semibold text-white">Bots</p>
        <p className="text-sm text-slate-300">Up to {LIMITS.maxBots} computer players</p>
      </div>
      <select value={skill} onChange={(e) => setSkill(e.target.value as BotSkill)} className="well rounded-lg px-3 py-2.5 text-white" aria-label="Skill of new bots">
        <option value="easy">Easy</option>
        <option value="medium">Medium</option>
        <option value="hard">Hard</option>
      </select>
      <Button variant="secondary" onClick={() => add(1)} disabled={busy || space === 0}>
        Add 1
      </Button>
      <Button variant="secondary" onClick={() => add(5)} disabled={busy || space === 0}>
        Add 5
      </Button>
      {bots > 0 && (
        <Button variant="ghost" onClick={() => act('host:removeBots')} disabled={busy}>
          Remove all
        </Button>
      )}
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
      <div className="slab flex items-center gap-6 p-6 md:p-10">
        <h1 className="min-w-0 flex-1 text-3xl font-black leading-tight text-white md:text-5xl"><RichText text={q.text} /></h1>
        {!revealed && <Countdown endsAt={q.endsAt} seconds={q.seconds} clockOffset={clockOffset} size={110} />}
      </div>

      <div className="flex flex-1 items-center justify-center">
        {revealed && view.distribution ? (
          <div className="flex min-h-56 items-end gap-5 pt-6 md:gap-12" role="group" aria-label="How players answered">
            {view.distribution.map((count, i) => (
              <div key={i} className="flex flex-col items-center">
                <span className="mb-7 text-3xl font-black tabular-nums text-white">{count}</span>
                <div
                  className="bar"
                  style={{ '--h': `${Math.max((count / maxVotes) * 120, 6)}px`, '--face': i === view.correct ? ANSWER_STYLES[i]!.bar : `color-mix(in srgb, ${ANSWER_STYLES[i]!.bar} 40%, #241f4d)` } as CSSProperties}
                  aria-hidden
                >
                  <i className="front" />
                  <i className="right" />
                  <i className="top" />
                </div>
                <span className={`mt-6 ${i === view.correct ? 'text-white' : 'text-slate-400'}`}>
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

      <div key={q.index} className="tiles grid gap-4 md:grid-cols-2">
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
        <div className="text-center">
          <Button variant="ghost" onClick={() => setShowAll(!showAll)} aria-expanded={showAll}>
            {showAll ? 'Hide full results' : `Show all ${view.leaderboard.length} players`}
          </Button>
          {showAll && (
            <div className="mt-4 text-left">
              <Leaderboard entries={view.leaderboard} limit={Infinity} />
            </div>
          )}
        </div>
      )}
      <div className="flex justify-center gap-3">
        <Button onClick={() => act('host:restart')} disabled={busy} className="px-6 py-3">
          Play again
        </Button>
        <Link to="/" className={`${buttonClass('secondary')} px-6 py-3`}>
          Finish
        </Link>
      </div>
    </div>
  );
}

function Message({ title, pin, children }: { title: string; pin: string; children: ReactNode }) {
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
