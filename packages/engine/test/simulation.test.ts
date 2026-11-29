import { describe, expect, it } from 'vitest';
import {
  LIMITS,
  MAX_POINTS,
  MAX_STREAK_BONUS,
  addPlayer,
  advance,
  allAnswered,
  createGame,
  endQuestion,
  hostView,
  playerView,
  ranking,
  setConnected,
  startGame,
  submitAnswer,
  validateQuiz,
} from '../src';
import { sampleQuiz, seeded } from './helpers';

describe('simulated games', () => {
  for (const seed of [1, 2, 3, 4, 5]) {
    it(`100 players, 10 questions, random answers and disconnects (seed ${seed})`, () => {
      const random = seeded(seed);
      const quiz = sampleQuiz(10, 15);
      expect(validateQuiz(quiz).ok).toBe(true);

      const state = createGame(quiz);
      for (let i = 0; i < LIMITS.maxPlayers; i++) expect(addPlayer(state, `p${i}`, `Player ${i}`).ok).toBe(true);

      let now = 1_000_000;
      startGame(state, now);
      const expected = new Map(state.players.map((p) => [p.id, 0]));

      while (state.phase !== 'podium') {
        expect(state.phase).toBe('question');
        const question = quiz.questions[state.questionIndex]!;

        // Some players drop out and come back between questions.
        for (const p of state.players) setConnected(state, p.id, random() > 0.05);

        for (const p of state.players) {
          if (!p.connected || random() < 0.1) continue; // some never answer
          const choice = Math.floor(random() * question.options.length);
          const at = state.questionStartedAt + Math.floor(random() * question.seconds * 1000);
          expect(submitAnswer(state, p.id, choice, at).ok).toBe(true);
        }

        // Views stay consistent and never leak the answer mid-question.
        const host = hostView(state, '123456', now);
        expect(host.correct).toBeNull();
        expect(host.answeredCount).toBe(Object.keys(state.answers).length);
        expect(allAnswered(state)).toBe(host.answeredCount === state.players.filter((p) => p.connected).length);

        endQuestion(state);
        for (const p of state.players) {
          const r = state.results[p.id]!;
          expect(r.points).toBeGreaterThanOrEqual(0);
          expect(r.points).toBeLessThanOrEqual(MAX_POINTS + MAX_STREAK_BONUS);
          if (r.correct) expect(r.points).toBeGreaterThanOrEqual(500);
          expected.set(p.id, expected.get(p.id)! + r.points);
        }
        const totalVotes = state.distribution.reduce((a, b) => a + b, 0);
        expect(totalVotes).toBe(Object.keys(state.answers).length);

        now = state.questionEndsAt + 5000;
        advance(state, now); // leaderboard
        advance(state, now); // next question or podium
      }

      // Scores equal the sum of per-question points, and the ranking is sorted and complete.
      for (const p of state.players) expect(p.score).toBe(expected.get(p.id));
      const ranks = ranking(state);
      expect(ranks).toHaveLength(LIMITS.maxPlayers);
      for (let i = 1; i < ranks.length; i++) {
        const [a, b] = [ranks[i - 1]!.player, ranks[i]!.player];
        expect(a.score > b.score || (a.score === b.score && a.correctMs <= b.correctMs)).toBe(true);
      }
      expect(new Set(ranks.map((r) => r.rank)).size).toBe(LIMITS.maxPlayers);

      const winner = playerView(state, ranks[0]!.player.id, '123456', now)!;
      expect(winner.me.rank).toBe(1);
      expect(winner.podium).toHaveLength(3);
    });
  }
});
