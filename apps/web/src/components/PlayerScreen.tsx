import { LIMITS, type PlayerView, type ServerMessage } from '@quiz/engine';
import { type FormEvent, useRef, useState } from 'react';
import { storage } from '../storage';
import { useRoom } from '../useRoom';
import { ANSWER_STYLES, Shape } from './answers';
import { Countdown } from './Countdown';
import { LessonLink } from './Practice';
import { RichText } from './RichText';
import { BotTag, Button, ConnectionBanner, ErrorList, Link, Logo, ordinal } from './ui';

export function PlayerScreen({ pin }: { pin: string }) {
  const [needsName, setNeedsName] = useState(() => !storage.seatToken(pin));
  const [error, setError] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  const [pending, setPending] = useState<{ index: number; choice: number } | null>(null);
  const nameRef = useRef<string | null>(null);

  const room = useRoom<PlayerView>(pin, {
    onOpen: (request) => {
      const token = storage.seatToken(pin);
      if (token) {
        void request('player:rejoin', { token }).then((ack) => {
          if (ack.ok) return;
          if (ack.error.code === 'NO_SEAT') {
            storage.setSeatToken(pin, null);
            setNeedsName(true);
          } else setError(ack.error.message);
        });
      }
    },
    onMessage: (msg: ServerMessage) => {
      if (msg.type === 'seat') {
        storage.setSeatToken(pin, msg.token);
        setNeedsName(false);
      }
    },
  });

  if (room.state === 'closed') {
    return (
      <Centered>
        <h1 className="text-2xl font-bold text-white">{room.closedReason === 'kicked' ? 'The host removed you from this game' : 'This room has closed'}</h1>
        <Link to="/" className="mt-6 inline-block text-violet-300 underline">
          Back to home
        </Link>
      </Centered>
    );
  }

  const join = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const name = String(new FormData(e.currentTarget).get('name') ?? '');
    nameRef.current = name;
    setSending(true);
    const ack = await room.request('player:join', { name });
    setSending(false);
    if (ack.ok) {
      storage.setNickname(name.trim());
      setError(null);
    } else setError(ack.error.message);
  };

  const answer = async (questionIndex: number, choice: number) => {
    setPending({ index: questionIndex, choice });
    const ack = await room.request('player:answer', { questionIndex, choice });
    if (!ack.ok) {
      setPending(null);
      setError(ack.error.message);
    } else setError(null);
  };

  const view = room.view;
  // An answer still waiting for its ack belongs to one question only.
  const pendingChoice = pending && view?.question?.index === pending.index ? pending.choice : null;
  return (
    <div className="flex min-h-dvh flex-col">
      <ConnectionBanner state={room.state} onRetry={room.reconnectNow} />
      <header className="flex items-center justify-between px-4 py-3">
        <Logo small />
        {view && !needsName && (
          <span className="text-right text-sm text-slate-300">
            <span className="block font-semibold text-white">{view.me.name}</span>
            <span className="tabular-nums">{view.me.score.toLocaleString()} pts</span>
          </span>
        )}
      </header>

      <main className="mx-auto flex w-full max-w-xl flex-1 flex-col px-4 pb-6">
        {error && (
          <div className="mb-3">
            <ErrorList errors={[error]} />
          </div>
        )}
        {needsName ? (
          <form onSubmit={join} className="mx-auto mt-10 flex w-full max-w-sm flex-col gap-4">
            <h1 className="text-center text-2xl font-bold text-white">Joining game {pin.slice(0, 3)} {pin.slice(3)}</h1>
            <label className="flex flex-col gap-2">
              <span className="text-sm text-slate-300">Nickname</span>
              <input
                name="name"
                required
                autoFocus
                maxLength={LIMITS.nickname}
                defaultValue={storage.nickname()}
                autoComplete="nickname"
                className="well rounded-xl px-4 py-3 text-lg text-white outline-none focus:ring-2 focus:ring-violet-400"
              />
            </label>
            <Button type="submit" disabled={sending || room.state !== 'open'} className="py-3 text-lg">
              {sending ? 'Joining…' : 'Join'}
            </Button>
          </form>
        ) : !view ? (
          <Centered>Connecting to the game…</Centered>
        ) : (
          <Stage view={view} pendingChoice={pendingChoice} onAnswer={answer} clockOffset={room.clockOffset} />
        )}
      </main>
    </div>
  );
}

function Stage({
  view,
  pendingChoice,
  onAnswer,
  clockOffset,
}: {
  view: PlayerView;
  pendingChoice: number | null;
  onAnswer: (questionIndex: number, choice: number) => void;
  clockOffset: number;
}) {
  const q = view.question;

  if (view.phase === 'lobby') {
    return (
      <Centered>
        <p className="text-5xl" aria-hidden>
          ✅
        </p>
        <h1 className="mt-4 text-3xl font-black text-white">You're in!</h1>
        <p className="mt-2 text-slate-300">Look for your name on the big screen. The game starts soon.</p>
        <p className="mt-6 text-sm text-slate-400">{view.playerCount - view.botCount} player{view.playerCount - view.botCount === 1 ? '' : 's'}
          {view.botCount > 0 && ` and ${view.botCount} bot${view.botCount === 1 ? '' : 's'}`} in the room
        </p>
      </Centered>
    );
  }

  if (view.phase === 'question' && q) {
    const chosen = view.myChoice ?? (view.canAnswer ? null : pendingChoice);
    if (view.canAnswer && view.myChoice === null) {
      return (
        <div className="flex flex-1 flex-col gap-3">
          <div className="flex items-center justify-between gap-3">
            <p className="text-sm text-slate-400">
              Question {q.index + 1} of {q.total}
            </p>
            <Countdown endsAt={q.endsAt} seconds={q.seconds} clockOffset={clockOffset} size={52} />
          </div>
          <p className="text-lg font-semibold text-white"><RichText text={q.text} /></p>
          <div className={`grid flex-1 gap-3 ${q.options.length > 2 ? 'grid-cols-2' : 'grid-cols-1'}`}>
            {q.options.map((text, i) => {
              const style = ANSWER_STYLES[i]!;
              return (
                <button
                  key={i}
                  type="button"
                  disabled={pendingChoice !== null}
                  onClick={() => onAnswer(q.index, i)}
                  className={`key flex min-h-28 flex-col items-center justify-center gap-2 rounded-2xl p-3 text-center font-bold [--depth:9px] ${style.bg} ${style.text} focus-visible:outline-4 focus-visible:outline-white disabled:opacity-60`}
                >
                  <Shape index={i} className="h-12 w-12 drop-shadow-[0_4px_0_rgb(0_0_0/0.28)]" />
                  <span className="max-w-full break-words text-lg leading-snug [&>code:only-child]:text-2xl"><RichText text={text} /></span>
                </button>
              );
            })}
          </div>
        </div>
      );
    }
    return (
      <Centered>
        {chosen !== null ? (
          <>
            <span className={`key pop-in grid h-24 w-24 place-items-center rounded-3xl [--depth:9px] ${ANSWER_STYLES[chosen]!.bg} ${ANSWER_STYLES[chosen]!.text}`}>
              <Shape index={chosen} className="h-12 w-12" />
            </span>
            <h1 className="mt-5 text-2xl font-bold text-white">Answer locked in</h1>
            <p className="mt-2 text-slate-300">Waiting for everyone else…</p>
          </>
        ) : (
          <>
            <h1 className="text-2xl font-bold text-white">Get ready</h1>
            <p className="mt-2 text-slate-300">You joined during this question. You can answer from the next one.</p>
          </>
        )}
      </Centered>
    );
  }

  if (view.phase === 'reveal' || view.phase === 'leaderboard') {
    const r = view.result;
    const tone = !r ? 'bg-panel' : r.correct ? 'bg-emerald-600' : 'bg-rose-700';
    const heading = !r ? 'Next question soon' : r.correct ? 'Correct!' : r.choice === null ? "Time's up" : 'Not this time';
    return (
      <div className={`pop-in -mx-4 -mb-6 flex flex-1 flex-col items-center justify-center px-6 text-center ${tone}`}>
        <h1 className="text-4xl font-black text-white">{heading}</h1>
        {r?.correct && (
          <p className="mt-3 text-2xl font-bold text-white tabular-nums">
            +{r.points.toLocaleString()}
            {r.streakBonus > 0 && <span className="ml-2 text-base font-semibold text-white/80">(includes 🔥 {r.streak} streak +{r.streakBonus})</span>}
          </p>
        )}
        {r && !r.correct && view.correct !== null && q && (
          <p className="mt-3 text-white/90">
            The answer was <span className="font-bold"><RichText text={q.options[view.correct]!} /></span>
          </p>
        )}
        {r && !r.correct && q && <LessonLink text={q.text} className="mt-3 text-white" />}
        <p className="mt-8 rounded-full bg-black/20 px-5 py-2 text-lg font-semibold text-white">
          {ordinal(view.me.rank)} of {view.playerCount} · {view.me.score.toLocaleString()} pts
        </p>
      </div>
    );
  }

  // Podium
  const onPodium = view.me.rank <= 3;
  return (
    <Centered>
      <p className="text-6xl" aria-hidden>
        {['🥇', '🥈', '🥉'][view.me.rank - 1] ?? '🎉'}
      </p>
      <h1 className="mt-4 text-3xl font-black text-white">{onPodium ? `You came ${ordinal(view.me.rank)}!` : `You finished ${ordinal(view.me.rank)}`}</h1>
      <p className="mt-2 text-xl text-slate-200 tabular-nums">{view.me.score.toLocaleString()} points</p>
      <ol className="mt-8 w-full max-w-xs space-y-2 text-left">
        {view.podium.map((e) => (
          <li key={e.id} className="slab flex items-center justify-between gap-3 px-4 py-2">
            <span className="flex min-w-0 items-center gap-2">
              <span className="truncate text-white">
                {e.rank}. {e.name}
              </span>
              {e.bot && <BotTag />}
            </span>
            <span className="tabular-nums text-slate-300">{e.score.toLocaleString()}</span>
          </li>
        ))}
      </ol>
    </Centered>
  );
}

function Centered({ children }: { children: React.ReactNode }) {
  return <div className="m-auto flex max-w-sm flex-col items-center py-10 text-center text-slate-300">{children}</div>;
}
