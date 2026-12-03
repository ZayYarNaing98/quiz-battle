import { type BotPlan, type BotSkill, isBot, planBots, playBots } from './bots';
import { LIMITS, type Quiz, validateNickname } from './quiz';
import { pointsForAnswer, streakBonus } from './scoring';

export type Phase = 'lobby' | 'question' | 'reveal' | 'leaderboard' | 'podium';

/** Answers that arrive this long after the timer still count, to absorb network delay. */
export const ANSWER_GRACE_MS = 300;

export interface Player {
  id: string;
  name: string;
  score: number;
  /** Consecutive correct answers ending with the latest question. */
  streak: number;
  /** Total time spent on correct answers; the tiebreak for equal scores (lower is better). */
  correctMs: number;
  connected: boolean;
  /** Order of joining; the final tiebreak. */
  joinOrder: number;
  /** First question this player may answer. Joining mid-question waits for the next one. */
  firstQuestion: number;
  /** Rank before the latest reveal, to show who moved up. Null until the first reveal. */
  previousRank: number | null;
  /** Set for players run by the server. */
  bot?: BotSkill;
}

export interface Answer {
  choice: number;
  elapsedMs: number;
}

export interface QuestionResult {
  choice: number | null;
  correct: boolean;
  /** Points for this question including the streak bonus. */
  points: number;
  streakBonus: number;
  streak: number;
}

export interface GameState {
  quiz: Quiz;
  phase: Phase;
  /** -1 in the lobby. */
  questionIndex: number;
  questionStartedAt: number;
  questionEndsAt: number;
  players: Player[];
  nextJoinOrder: number;
  /** Answers to the current question, by player ID. */
  answers: Record<string, Answer>;
  /** Results of the latest revealed question, by player ID. */
  results: Record<string, QuestionResult>;
  /** Votes per option for the latest revealed question. */
  distribution: number[];
  /** Answers the bots have yet to give to the current question, by player ID. */
  botPlans?: Record<string, BotPlan>;
}

export type GameError =
  | 'INVALID_NAME'
  | 'NAME_TAKEN'
  | 'ROOM_FULL'
  | 'GAME_OVER'
  | 'WRONG_PHASE'
  | 'NO_PLAYERS'
  | 'NOT_FOUND'
  | 'NOT_ELIGIBLE'
  | 'ALREADY_ANSWERED'
  | 'INVALID_CHOICE'
  | 'TOO_LATE';

export type Result<T = void> = { ok: true; value: T } | { ok: false; error: GameError; message?: string };

const ok = <T>(value: T): Result<T> => ({ ok: true, value });
const fail = (error: GameError, message?: string): Result<never> => ({ ok: false, error, message });

export function createGame(quiz: Quiz): GameState {
  return {
    quiz,
    phase: 'lobby',
    questionIndex: -1,
    questionStartedAt: 0,
    questionEndsAt: 0,
    players: [],
    nextJoinOrder: 0,
    answers: {},
    results: {},
    distribution: [],
  };
}

export function findPlayer(state: GameState, id: string): Player | undefined {
  return state.players.find((p) => p.id === id);
}

export function addPlayer(state: GameState, id: string, rawName: unknown): Result<Player> {
  if (state.phase === 'podium') return fail('GAME_OVER', 'This game has finished.');
  const name = validateNickname(rawName);
  if (!name.ok) return fail('INVALID_NAME', name.error);
  const lower = name.name.toLowerCase();
  if (state.players.some((p) => p.name.toLowerCase() === lower)) return fail('NAME_TAKEN', 'That nickname is taken.');
  if (state.players.length >= LIMITS.maxPlayers) {
    // A person always takes priority over a bot.
    const bot = state.players.filter(isBot).at(-1);
    if (!bot) return fail('ROOM_FULL', 'This room is full.');
    removePlayer(state, bot.id);
  }

  const player = createPlayer(state, id, name.name);
  state.players.push(player);
  return ok(player);
}

export function createPlayer(state: GameState, id: string, name: string): Player {
  return {
    id,
    name,
    score: 0,
    streak: 0,
    correctMs: 0,
    connected: true,
    joinOrder: state.nextJoinOrder++,
    firstQuestion: state.questionIndex + 1,
    previousRank: null,
  };
}

export function removePlayer(state: GameState, id: string): Result {
  const index = state.players.findIndex((p) => p.id === id);
  if (index < 0) return fail('NOT_FOUND');
  state.players.splice(index, 1);
  delete state.answers[id];
  delete state.results[id];
  delete state.botPlans?.[id];
  return ok(undefined);
}

export function setConnected(state: GameState, id: string, connected: boolean): void {
  const player = findPlayer(state, id);
  if (player) player.connected = connected;
}

export function startGame(state: GameState, now: number, random: () => number = Math.random): Result {
  if (state.phase !== 'lobby') return fail('WRONG_PHASE');
  if (state.players.length === 0) return fail('NO_PLAYERS', 'Wait for at least one player.');
  openQuestion(state, 0, now, random);
  return ok(undefined);
}

function openQuestion(state: GameState, index: number, now: number, random: () => number): void {
  const question = state.quiz.questions[index]!;
  state.phase = 'question';
  state.questionIndex = index;
  state.questionStartedAt = now;
  state.questionEndsAt = now + question.seconds * 1000;
  state.answers = {};
  planBots(state, random);
}

export function isEligible(state: GameState, player: Player): boolean {
  return player.firstQuestion <= state.questionIndex;
}

export function submitAnswer(state: GameState, playerId: string, choice: unknown, now: number): Result<Answer> {
  if (state.phase !== 'question') return fail('WRONG_PHASE', 'This question has closed.');
  const player = findPlayer(state, playerId);
  if (!player) return fail('NOT_FOUND');
  if (!isEligible(state, player)) return fail('NOT_ELIGIBLE', 'You joined during this question. Wait for the next one.');
  if (state.answers[playerId]) return fail('ALREADY_ANSWERED', 'You already answered.');
  const question = state.quiz.questions[state.questionIndex]!;
  if (typeof choice !== 'number' || !Number.isInteger(choice) || choice < 0 || choice >= question.options.length) {
    return fail('INVALID_CHOICE');
  }
  if (now > state.questionEndsAt + ANSWER_GRACE_MS) return fail('TOO_LATE', 'Time is up.');

  const limitMs = question.seconds * 1000;
  const answer: Answer = { choice, elapsedMs: Math.min(Math.max(now - state.questionStartedAt, 0), limitMs) };
  state.answers[playerId] = answer;
  return ok(answer);
}

/** Players who may answer the current question and are connected; the question ends early once all have answered. */
export function waitingOn(state: GameState): Player[] {
  if (state.phase !== 'question') return [];
  return state.players.filter((p) => p.connected && isEligible(state, p) && !state.answers[p.id]);
}

export function allAnswered(state: GameState): boolean {
  return state.phase === 'question' && waitingOn(state).length === 0;
}

/** Close the current question, score it and move to the reveal. */
export function endQuestion(state: GameState): Result {
  if (state.phase !== 'question') return fail('WRONG_PHASE');
  const question = state.quiz.questions[state.questionIndex]!;
  const limitMs = question.seconds * 1000;

  // Movement only means something when the earlier order came from scores, not just join order.
  const before = ranking(state);
  const tied = state.players.every((p) => p.score === state.players[0]!.score && p.correctMs === state.players[0]!.correctMs);
  before.forEach((entry) => {
    entry.player.previousRank = tied ? null : entry.rank;
  });

  state.distribution = question.options.map(() => 0);
  state.results = {};
  for (const player of state.players) {
    if (!isEligible(state, player)) continue;
    const answer = state.answers[player.id];
    if (answer) state.distribution[answer.choice] = (state.distribution[answer.choice] ?? 0) + 1;

    const correct = answer?.choice === question.correct;
    if (correct) {
      player.streak += 1;
      const bonus = streakBonus(player.streak);
      const points = pointsForAnswer(answer.elapsedMs, limitMs) + bonus;
      player.score += points;
      player.correctMs += answer.elapsedMs;
      state.results[player.id] = { choice: answer.choice, correct, points, streakBonus: bonus, streak: player.streak };
    } else {
      player.streak = 0;
      state.results[player.id] = { choice: answer?.choice ?? null, correct: false, points: 0, streakBonus: 0, streak: 0 };
    }
  }

  state.botPlans = {};
  state.phase = 'reveal';
  return ok(undefined);
}

/** Host action: move forward one step. Reveal → leaderboard → next question (or podium after the last). */
export function advance(state: GameState, now: number, random: () => number = Math.random): Result {
  switch (state.phase) {
    case 'question':
      playBots(state, now);
      return endQuestion(state);
    case 'reveal':
      state.phase = 'leaderboard';
      return ok(undefined);
    case 'leaderboard':
      if (state.questionIndex + 1 >= state.quiz.questions.length) state.phase = 'podium';
      else openQuestion(state, state.questionIndex + 1, now, random);
      return ok(undefined);
    default:
      return fail('WRONG_PHASE');
  }
}

/** Back to the lobby with the same players and quiz, scores cleared. */
export function restart(state: GameState): Result {
  if (state.phase !== 'podium') return fail('WRONG_PHASE');
  state.phase = 'lobby';
  state.questionIndex = -1;
  state.answers = {};
  state.results = {};
  state.distribution = [];
  for (const p of state.players) {
    p.score = 0;
    p.streak = 0;
    p.correctMs = 0;
    p.firstQuestion = 0;
    p.previousRank = null;
  }
  return ok(undefined);
}

export interface RankEntry {
  rank: number;
  player: Player;
}

/** Highest score first; equal scores go to the lower total time on correct answers, then to whoever joined first. */
export function ranking(state: GameState): RankEntry[] {
  return [...state.players]
    .sort((a, b) => b.score - a.score || a.correctMs - b.correctMs || a.joinOrder - b.joinOrder)
    .map((player, i) => ({ rank: i + 1, player }));
}
