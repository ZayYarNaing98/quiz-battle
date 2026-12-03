import { type GameState, type Player, createPlayer, endQuestion, isEligible, submitAnswer } from './game';
import { LIMITS } from './quiz';

export const BOT_SKILLS = ['easy', 'medium', 'hard'] as const;
export type BotSkill = (typeof BOT_SKILLS)[number];

/** Chance of answering correctly, and the part of the time limit in which the bot answers. */
const SKILL: Record<BotSkill, { accuracy: number; from: number; to: number }> = {
  easy: { accuracy: 0.45, from: 0.35, to: 0.9 },
  medium: { accuracy: 0.65, from: 0.2, to: 0.7 },
  hard: { accuracy: 0.85, from: 0.1, to: 0.45 },
};

/** Even a hard bot needs a moment to "read" the question. */
const MIN_THINK_MS = 800;

const BOT_NAMES = [
  'Gizmo', 'Sprocket', 'Widget', 'Beep', 'Cog', 'Dynamo', 'Rivet', 'Turbo', 'Pixel', 'Boop',
  'Servo', 'Gadget', 'Bolt', 'Nibble', 'Socket', 'Tinker', 'Zigzag', 'Magnet', 'Circuit', 'Whirr',
];

export interface BotPlan {
  choice: number;
  /** Server time at which the bot answers. */
  at: number;
}

export const isBot = (player: Player): boolean => !!player.bot;

/** Add up to `count` bots in the lobby. Returns how many fitted. */
export function addBots(state: GameState, count: number, skill: BotSkill, newId: () => string): number {
  if (state.phase !== 'lobby') return 0;
  const room = Math.min(LIMITS.maxBots - state.players.filter(isBot).length, LIMITS.maxPlayers - state.players.length);
  const adding = Math.max(Math.min(count, room), 0);
  for (let i = 0; i < adding; i++) {
    state.players.push({ ...createPlayer(state, newId(), freeName(state)), bot: skill });
  }
  return adding;
}

export function removeBots(state: GameState): void {
  if (state.phase !== 'lobby') return;
  state.players = state.players.filter((p) => !isBot(p));
}

function freeName(state: GameState): string {
  const taken = new Set(state.players.map((p) => p.name.toLowerCase()));
  for (let round = 1; ; round++) {
    const name = BOT_NAMES.map((n) => (round === 1 ? n : `${n} ${round}`)).find((n) => !taken.has(n.toLowerCase()));
    if (name) return name;
  }
}

/** Decide what each bot will answer, and when, as a question opens. */
export function planBots(state: GameState, random: () => number): void {
  const question = state.quiz.questions[state.questionIndex]!;
  const limitMs = question.seconds * 1000;
  state.botPlans = {};
  for (const player of state.players) {
    if (!player.bot) continue;
    const { accuracy, from, to } = SKILL[player.bot];
    const wrong = question.options.map((_, i) => i).filter((i) => i !== question.correct);
    const choice = random() < accuracy ? question.correct : wrong[Math.floor(random() * wrong.length)]!;
    const think = Math.max(limitMs * (from + random() * (to - from)), MIN_THINK_MS);
    state.botPlans[player.id] = { choice, at: state.questionStartedAt + Math.round(think) };
  }
}

/** Submit the answers of every bot whose time has come. Returns whether any answered. */
export function playBots(state: GameState, now: number): boolean {
  let played = false;
  for (const [id, plan] of Object.entries(state.botPlans ?? {})) {
    if (plan.at > now) continue;
    // Answer at the planned time, however late the caller is.
    submitAnswer(state, id, plan.choice, plan.at);
    delete state.botPlans![id];
    played = true;
  }
  return played;
}

/** When the next bot answers, or null if none is still thinking. */
export function nextBotAt(state: GameState): number | null {
  if (state.phase !== 'question') return null;
  const times = Object.values(state.botPlans ?? {}).map((p) => p.at);
  return times.length ? Math.min(...times) : null;
}

/**
 * End the question if nobody is left to wait for. People never wait for bots: once every connected
 * person has answered, the remaining bots' planned answers count straight away. If everyone has
 * dropped out, the timer keeps running so they can reconnect. A room of only bots plays in real time.
 */
export function endIfAnswered(state: GameState): boolean {
  if (state.phase !== 'question' || state.players.length === 0) return false;
  const people = state.players.filter((p) => !isBot(p));
  if (people.length > 0 && !people.some((p) => p.connected)) return false;

  const eligiblePeople = people.filter((p) => isEligible(state, p));
  const waitFor = eligiblePeople.length > 0 ? eligiblePeople.filter((p) => p.connected) : state.players.filter((p) => isEligible(state, p));
  if (waitFor.some((p) => !state.answers[p.id])) return false;

  playBots(state, Infinity);
  return endQuestion(state).ok;
}
