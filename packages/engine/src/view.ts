import { isBot } from './bots';
import { type GameState, type Phase, type QuestionResult, isEligible, findPlayer, ranking, waitingOn } from './game';
import type { QuestionKind } from './quiz';

/** A question as players may see it: never includes the correct answer. */
export interface PublicQuestion {
  index: number;
  total: number;
  kind: QuestionKind;
  text: string;
  options: string[];
  seconds: number;
  startedAt: number;
  endsAt: number;
}

export interface LeaderboardEntry {
  id: string;
  name: string;
  score: number;
  rank: number;
  previousRank: number | null;
  /** Points from the latest revealed question. */
  lastPoints: number;
  streak: number;
  connected: boolean;
  bot: boolean;
}

interface CommonView {
  pin: string;
  phase: Phase;
  title: string;
  questionCount: number;
  question: PublicQuestion | null;
  /** Revealed from the reveal phase onwards, otherwise null. */
  correct: number | null;
  /** Server clock when this view was made, so clients can correct their countdown. */
  now: number;
}

export interface HostView extends CommonView {
  role: 'host';
  players: { id: string; name: string; connected: boolean; bot: boolean }[];
  answeredCount: number;
  eligibleCount: number;
  distribution: number[] | null;
  leaderboard: LeaderboardEntry[];
}

export interface PlayerView extends CommonView {
  role: 'player';
  me: { id: string; name: string; score: number; rank: number; streak: number };
  /** Everyone in the room, bots included. */
  playerCount: number;
  botCount: number;
  canAnswer: boolean;
  myChoice: number | null;
  result: QuestionResult | null;
  /** Top three, from the podium phase onwards. */
  podium: LeaderboardEntry[];
}

function publicQuestion(state: GameState): PublicQuestion | null {
  if (state.phase === 'lobby' || state.phase === 'podium') return null;
  const q = state.quiz.questions[state.questionIndex];
  if (!q) return null;
  return {
    index: state.questionIndex,
    total: state.quiz.questions.length,
    kind: q.kind,
    text: q.text,
    options: q.options,
    seconds: q.seconds,
    startedAt: state.questionStartedAt,
    endsAt: state.questionEndsAt,
  };
}

function revealedCorrect(state: GameState): number | null {
  if (state.phase !== 'reveal' && state.phase !== 'leaderboard') return null;
  return state.quiz.questions[state.questionIndex]?.correct ?? null;
}

export function leaderboard(state: GameState): LeaderboardEntry[] {
  return ranking(state).map(({ rank, player }) => ({
    id: player.id,
    name: player.name,
    score: player.score,
    rank,
    previousRank: player.previousRank,
    lastPoints: state.results[player.id]?.points ?? 0,
    streak: player.streak,
    connected: player.connected,
    bot: isBot(player),
  }));
}

function common(state: GameState, pin: string, now: number): CommonView {
  return {
    pin,
    phase: state.phase,
    title: state.quiz.title,
    questionCount: state.quiz.questions.length,
    question: publicQuestion(state),
    correct: revealedCorrect(state),
    now,
  };
}

export function hostView(state: GameState, pin: string, now: number): HostView {
  const showResults = state.phase === 'reveal' || state.phase === 'leaderboard';
  const eligible = state.phase === 'question' ? state.players.filter((p) => isEligible(state, p)) : [];
  return {
    ...common(state, pin, now),
    role: 'host',
    players: [...state.players]
      .sort((a, b) => a.joinOrder - b.joinOrder)
      .map((p) => ({ id: p.id, name: p.name, connected: p.connected, bot: isBot(p) })),
    answeredCount: Object.keys(state.answers).length,
    eligibleCount: eligible.length,
    distribution: showResults ? state.distribution : null,
    leaderboard: state.phase === 'lobby' || state.phase === 'question' ? [] : leaderboard(state),
  };
}

export function playerView(state: GameState, playerId: string, pin: string, now: number): PlayerView | null {
  const player = findPlayer(state, playerId);
  if (!player) return null;
  const board = leaderboard(state);
  const mine = board.find((e) => e.id === playerId)!;
  const showResults = state.phase === 'reveal' || state.phase === 'leaderboard';
  return {
    ...common(state, pin, now),
    role: 'player',
    me: { id: player.id, name: player.name, score: player.score, rank: mine.rank, streak: player.streak },
    playerCount: state.players.length,
    botCount: state.players.filter(isBot).length,
    canAnswer: waitingOn(state).some((p) => p.id === playerId),
    myChoice: state.answers[playerId]?.choice ?? null,
    result: showResults ? (state.results[playerId] ?? null) : null,
    podium: state.phase === 'podium' ? board.slice(0, 3) : [],
  };
}
