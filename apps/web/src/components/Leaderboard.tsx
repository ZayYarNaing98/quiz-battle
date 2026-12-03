import type { LeaderboardEntry } from '@quiz/engine';
import { Scene } from '../scene/Scene';
import { BotTag } from './ui';

function Movement({ entry }: { entry: LeaderboardEntry }) {
  if (entry.previousRank === null || entry.previousRank === entry.rank) return <span className="w-10" />;
  const up = entry.rank < entry.previousRank;
  return (
    <span className={`w-10 text-sm font-bold ${up ? 'text-emerald-400' : 'text-slate-500'}`} title={up ? 'Moved up' : 'Moved down'}>
      {up ? '▲' : '▼'}
      {Math.abs(entry.previousRank - entry.rank)}
    </span>
  );
}

export function Leaderboard({ entries, limit = 5 }: { entries: LeaderboardEntry[]; limit?: number }) {
  const shown = entries.slice(0, limit);
  return (
    <ol className="space-y-3">
      {shown.map((e, i) => (
        <li key={e.id} className="pop-in slab flex items-center gap-4 px-5 py-4" style={{ animationDelay: `${Math.min(i, 8) * 70}ms` }}>
          <span className="w-8 text-2xl font-black tabular-nums text-slate-400">{e.rank}</span>
          <Movement entry={e} />
          <span className="flex min-w-0 flex-1 items-center gap-2">
            <span className="truncate text-2xl font-bold text-white">{e.name}</span>
            {e.bot && <BotTag />}
          </span>
          {e.streak >= 2 && (
            <span className="rounded-full bg-orange-500/15 px-2.5 py-1 text-sm font-bold text-orange-300" title={`${e.streak} correct in a row`}>
              🔥 {e.streak}
            </span>
          )}
          {e.lastPoints > 0 && <span className="text-lg font-semibold text-emerald-400 tabular-nums">+{e.lastPoints}</span>}
          <span className="w-24 text-right text-2xl font-black tabular-nums text-white">{e.score.toLocaleString()}</span>
        </li>
      ))}
    </ol>
  );
}

/** Top three on 3D blocks, with their names lined up underneath. */
export function Podium({ entries }: { entries: LeaderboardEntry[] }) {
  return (
    <div className="mx-auto w-full max-w-lg">
      <Scene kind="podium" pieces={entries} className="aspect-[6/5] [mask-image:linear-gradient(transparent,#000_12%)]" fallback={<FlatPodium entries={entries} />} />
      <ol className="grid grid-cols-3 text-center">
        {entries.map((e, i) => (
          <li key={e.id} className={`row-start-1 px-1 ${['col-start-2', 'col-start-1', 'col-start-3'][i]}`}>
            <span className="sr-only">{e.rank}. </span>
            <span className="flex items-center justify-center gap-2">
              <span className="truncate text-lg font-bold text-white md:text-xl">{e.name}</span>
              {e.bot && <BotTag />}
            </span>
            <span className="text-slate-300 tabular-nums md:text-lg">{e.score.toLocaleString()}</span>
          </li>
        ))}
      </ol>
    </div>
  );
}

/** For devices without WebGL. */
function FlatPodium({ entries }: { entries: LeaderboardEntry[] }) {
  // Second, first, third, so the winner stands in the middle.
  const order = [entries[1], entries[0], entries[2]];
  const heights = ['h-32', 'h-44', 'h-24'];
  const medals = ['🥈', '🥇', '🥉'];
  return (
    <div className="mb-3 grid grid-cols-3 items-end justify-items-center" aria-hidden>
      {order.map((e, i) =>
        e ? (
          <div key={e.id} className="pop-in flex w-28 flex-col items-center md:w-44" style={{ animationDelay: `${[300, 600, 0][i]}ms` }}>
            <span className="text-4xl">
              {medals[i]}
            </span>
            <div className={`w-full rounded-t-2xl bg-gradient-to-b from-violet-500 to-violet-800 ${heights[i]} grid place-items-center text-4xl font-black text-white/90`}>
              {e.rank}
            </div>
          </div>
        ) : (
          <div key={i} className="w-28 md:w-44" />
        ),
      )}
    </div>
  );
}
