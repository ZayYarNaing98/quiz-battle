import { describe, expect, it } from 'vitest';
import {
  LIMITS,
  addBots,
  addPlayer,
  advance,
  createGame,
  endIfAnswered,
  hostView,
  nextBotAt,
  parseClientMessage,
  playBots,
  removeBots,
  restart,
  setConnected,
  startGame,
  submitAnswer,
} from '../src';
import { sampleQuiz, seeded } from './helpers';

const T0 = 1_000_000;

function game(people: number, bots: number, questions = 3) {
  const state = createGame(sampleQuiz(questions));
  for (let i = 0; i < people; i++) addPlayer(state, `p${i}`, `Person ${i}`);
  let n = 0;
  addBots(state, bots, 'medium', () => `b${n++}`);
  return state;
}

describe('bots', () => {
  it('get unique names, are marked as bots, and stop at the limit', () => {
    const state = createGame(sampleQuiz());
    addPlayer(state, 'p0', 'gizmo');
    let n = 0;
    expect(addBots(state, 50, 'easy', () => `b${n++}`)).toBe(LIMITS.maxBots);
    expect(addBots(state, 1, 'easy', () => 'x')).toBe(0);
    const { players } = hostView(state, '123456', T0);
    expect(new Set(players.map((p) => p.name.toLowerCase())).size).toBe(LIMITS.maxBots + 1);
    expect(players.filter((p) => p.bot)).toHaveLength(LIMITS.maxBots);
    removeBots(state);
    expect(state.players.map((p) => p.id)).toEqual(['p0']);
  });

  it('make way for a person when the room is full', () => {
    const state = game(0, 5);
    for (let i = 0; i < LIMITS.maxPlayers - 5; i++) addPlayer(state, `p${i}`, `Person ${i}`);
    for (let i = 0; i < 5; i++) expect(addPlayer(state, `late${i}`, `Late ${i}`).ok).toBe(true);
    expect(state.players).toHaveLength(LIMITS.maxPlayers);
    expect(addPlayer(state, 'extra', 'Extra')).toMatchObject({ ok: false, error: 'ROOM_FULL' });
  });

  it('answer over time, at their planned moment, and inside the limit', () => {
    const state = game(1, 10);
    startGame(state, T0, seeded(1));
    expect(playBots(state, T0)).toBe(false);
    const first = nextBotAt(state)!;
    expect(first).toBeGreaterThan(T0);
    playBots(state, first);
    expect(Object.keys(state.answers)).toHaveLength(1);
    playBots(state, state.questionEndsAt);
    expect(Object.keys(state.answers)).toHaveLength(10);
    expect(Object.values(state.answers).every((a) => a.elapsedMs < 20_000)).toBe(true);
    expect(nextBotAt(state)).toBeNull();
    expect(endIfAnswered(state)).toBe(false);
  });

  it('never keep people waiting', () => {
    const state = game(2, 5);
    startGame(state, T0, seeded(2));
    submitAnswer(state, 'p0', 2, T0 + 500);
    expect(endIfAnswered(state)).toBe(false);
    submitAnswer(state, 'p1', 2, T0 + 600);
    expect(endIfAnswered(state)).toBe(true);
    expect(state.phase).toBe('reveal');
    expect(state.distribution.reduce((a, b) => a + b)).toBe(7);
  });

  it('do not end the question while the only person is reconnecting', () => {
    const state = game(1, 3);
    startGame(state, T0, seeded(3));
    setConnected(state, 'p0', false);
    playBots(state, state.questionEndsAt);
    expect(endIfAnswered(state)).toBe(false);
  });

  it('get nothing for answers they had not given when the host ends the question', () => {
    const state = game(1, 5);
    startGame(state, T0, seeded(4));
    advance(state, T0 + 1);
    expect(state.phase).toBe('reveal');
    expect(state.players.every((p) => p.score === 0)).toBe(true);
  });

  it('can play a whole game alone, and again after a restart', () => {
    const state = game(0, 4);
    for (let round = 0; round < 2; round++) {
      expect(startGame(state, T0, seeded(round)).ok).toBe(true);
      while (state.phase !== 'podium') {
        if (state.phase === 'question') {
          expect(endIfAnswered(state)).toBe(false);
          playBots(state, state.questionEndsAt);
          expect(endIfAnswered(state)).toBe(true);
        } else advance(state, T0, seeded(9));
      }
      expect(restart(state).ok).toBe(true);
    }
    expect(state.players).toHaveLength(4);
  });

  it('are more accurate at higher skill', () => {
    const correct = (skill: 'easy' | 'medium' | 'hard') => {
      const state = createGame(sampleQuiz(50));
      let n = 0;
      addBots(state, 20, skill, () => `b${n++}`);
      const random = seeded(7);
      startGame(state, T0, random);
      let hits = 0;
      while (state.phase !== 'podium') {
        if (state.phase === 'question') {
          playBots(state, Infinity);
          endIfAnswered(state);
          hits += Object.values(state.results).filter((r) => r.correct).length;
        } else advance(state, T0, random);
      }
      return hits / 1000;
    };
    expect(correct('easy')).toBeCloseTo(0.45, 1);
    expect(correct('medium')).toBeCloseTo(0.65, 1);
    expect(correct('hard')).toBeCloseTo(0.85, 1);
  });

  it('reject malformed requests', () => {
    const parse = (payload: object) => parseClientMessage(JSON.stringify({ type: 'host:addBots', payload }));
    expect(parse({ count: 3, skill: 'easy' })).not.toBeNull();
    for (const bad of [{ count: 0, skill: 'easy' }, { count: 21, skill: 'easy' }, { count: 1.5, skill: 'easy' }, { count: 1, skill: 'god' }, {}]) {
      expect(parse(bad)).toBeNull();
    }
  });
});
