import { describe, expect, it } from 'vitest';
import {
  ANSWER_GRACE_MS,
  addPlayer,
  advance,
  allAnswered,
  createGame,
  endQuestion,
  hostView,
  playerView,
  pointsForAnswer,
  ranking,
  removePlayer,
  restart,
  setConnected,
  startGame,
  streakBonus,
  submitAnswer,
} from '../src';
import { sampleQuiz } from './helpers';

const T0 = 1_000_000;

function gameWith(...names: string[]) {
  const state = createGame(sampleQuiz());
  names.forEach((n, i) => addPlayer(state, `p${i}`, n));
  return state;
}

describe('scoring', () => {
  it('gives 1,000 for an instant answer and 500 at the limit', () => {
    expect(pointsForAnswer(0, 20_000)).toBe(1000);
    expect(pointsForAnswer(10_000, 20_000)).toBe(750);
    expect(pointsForAnswer(20_000, 20_000)).toBe(500);
    expect(pointsForAnswer(25_000, 20_000)).toBe(500);
  });

  it('adds 100 per consecutive correct answer after the first, up to 500', () => {
    expect([1, 2, 3, 6, 7, 20].map(streakBonus)).toEqual([0, 100, 200, 500, 500, 500]);
  });
});

describe('joining', () => {
  it('rejects taken nicknames regardless of case', () => {
    const state = gameWith('Zay');
    const result = addPlayer(state, 'p9', 'zay');
    expect(result).toMatchObject({ ok: false, error: 'NAME_TAKEN' });
  });

  it('caps a room at 100 players', () => {
    const state = createGame(sampleQuiz());
    for (let i = 0; i < 100; i++) expect(addPlayer(state, `p${i}`, `Player ${i}`).ok).toBe(true);
    expect(addPlayer(state, 'extra', 'Extra')).toMatchObject({ ok: false, error: 'ROOM_FULL' });
  });

  it('needs a player to start', () => {
    expect(startGame(createGame(sampleQuiz()), T0)).toMatchObject({ ok: false, error: 'NO_PLAYERS' });
  });

  it('lets a player join mid-question but answer only from the next question', () => {
    const state = gameWith('A');
    startGame(state, T0);
    addPlayer(state, 'late', 'Late');
    expect(submitAnswer(state, 'late', 2, T0 + 1000)).toMatchObject({ ok: false, error: 'NOT_ELIGIBLE' });
    expect(playerView(state, 'late', '123456', T0)!.canAnswer).toBe(false);

    submitAnswer(state, 'p0', 2, T0 + 1000);
    expect(allAnswered(state)).toBe(true);
    endQuestion(state);
    expect(state.results['late']).toBeUndefined();
    advance(state, T0 + 5000);
    advance(state, T0 + 6000);
    expect(submitAnswer(state, 'late', 0, T0 + 7000).ok).toBe(true);
  });

  it('refuses to join after the podium', () => {
    const state = createGame(sampleQuiz(1));
    addPlayer(state, 'p0', 'A');
    startGame(state, T0);
    advance(state, T0);
    advance(state, T0);
    advance(state, T0);
    expect(state.phase).toBe('podium');
    expect(addPlayer(state, 'p1', 'B')).toMatchObject({ ok: false, error: 'GAME_OVER' });
  });
});

describe('answering', () => {
  it('rejects a second answer, invalid choices and answers after the grace period', () => {
    const state = gameWith('A', 'B', 'C');
    startGame(state, T0);
    expect(submitAnswer(state, 'p0', 7, T0)).toMatchObject({ ok: false, error: 'INVALID_CHOICE' });
    expect(submitAnswer(state, 'p0', 1, T0 + 100).ok).toBe(true);
    expect(submitAnswer(state, 'p0', 2, T0 + 200)).toMatchObject({ ok: false, error: 'ALREADY_ANSWERED' });

    const endsAt = state.questionEndsAt;
    expect(submitAnswer(state, 'p1', 2, endsAt + ANSWER_GRACE_MS).ok).toBe(true);
    expect(submitAnswer(state, 'p2', 2, endsAt + ANSWER_GRACE_MS + 1)).toMatchObject({ ok: false, error: 'TOO_LATE' });
  });

  it('clamps a late-but-accepted answer to the time limit', () => {
    const state = gameWith('A');
    startGame(state, T0);
    const result = submitAnswer(state, 'p0', 2, state.questionEndsAt + 100);
    expect(result).toEqual({ ok: true, value: { choice: 2, elapsedMs: 20_000 } });
    endQuestion(state);
    expect(state.players[0]!.score).toBe(500);
  });

  it('ends early only when every connected eligible player has answered', () => {
    const state = gameWith('A', 'B');
    startGame(state, T0);
    submitAnswer(state, 'p0', 2, T0 + 100);
    expect(allAnswered(state)).toBe(false);
    setConnected(state, 'p1', false);
    expect(allAnswered(state)).toBe(true);
  });
});

describe('reveal and scoring a question', () => {
  it('scores correct answers by speed, zeroes wrong and missing ones, and counts votes', () => {
    const state = gameWith('Fast', 'Slow', 'Wrong', 'Silent');
    startGame(state, T0);
    submitAnswer(state, 'p0', 2, T0 + 2000);
    submitAnswer(state, 'p1', 2, T0 + 10_000);
    submitAnswer(state, 'p2', 0, T0 + 1000);
    endQuestion(state);

    expect(state.phase).toBe('reveal');
    expect(state.distribution).toEqual([1, 0, 2, 0]);
    expect(state.results['p0']).toEqual({ choice: 2, correct: true, points: 950, streakBonus: 0, streak: 1 });
    expect(state.results['p1']).toMatchObject({ correct: true, points: 750 });
    expect(state.results['p2']).toEqual({ choice: 0, correct: false, points: 0, streakBonus: 0, streak: 0 });
    expect(state.results['p3']).toEqual({ choice: null, correct: false, points: 0, streakBonus: 0, streak: 0 });
  });

  it('builds and breaks streaks', () => {
    const state = createGame(sampleQuiz(3));
    addPlayer(state, 'p0', 'A');
    startGame(state, T0);
    submitAnswer(state, 'p0', 2, T0); // correct
    endQuestion(state);
    advance(state, T0);
    advance(state, T0);
    submitAnswer(state, 'p0', 0, T0); // correct (true/false, correct = 0)
    endQuestion(state);
    expect(state.results['p0']).toMatchObject({ points: 1100, streakBonus: 100, streak: 2 });
    advance(state, T0);
    advance(state, T0);
    submitAnswer(state, 'p0', 1, T0); // wrong
    endQuestion(state);
    expect(state.players[0]!.streak).toBe(0);
    expect(state.players[0]!.score).toBe(2100);
  });

  it('breaks score ties by total correct-answer time, then join order', () => {
    const state = gameWith('A', 'B', 'C');
    startGame(state, T0);
    // Same points (rounded) but different elapsed time.
    submitAnswer(state, 'p0', 2, T0 + 1001);
    submitAnswer(state, 'p1', 2, T0 + 1000);
    endQuestion(state);
    expect(state.players[0]!.score).toBe(state.players[1]!.score);
    expect(ranking(state).map((e) => e.player.id)).toEqual(['p1', 'p0', 'p2']);
  });

  it('shows no movement after the first question, when everyone started tied', () => {
    const state = gameWith('A', 'B');
    startGame(state, T0);
    submitAnswer(state, 'p1', 2, T0 + 1000);
    endQuestion(state);
    expect(state.players.map((p) => p.previousRank)).toEqual([null, null]);
  });

  it('records the rank before the reveal so the leaderboard can show movement', () => {
    const state = gameWith('A', 'B');
    startGame(state, T0);
    submitAnswer(state, 'p0', 2, T0 + 1000);
    endQuestion(state);
    advance(state, T0);
    advance(state, T0);
    submitAnswer(state, 'p1', 0, T0 + 100);
    submitAnswer(state, 'p0', 1, T0 + 100);
    endQuestion(state);
    advance(state, T0);
    expect(state.phase).toBe('leaderboard');
    const board = hostView(state, '123456', T0).leaderboard;
    // B answered the second question correctly and overtook A.
    expect(board.map((e) => [e.id, e.rank, e.previousRank])).toEqual([
      ['p1', 1, 2],
      ['p0', 2, 1],
    ]);
  });
});

describe('flow', () => {
  it('runs lobby → question → reveal → leaderboard → … → podium, then restarts', () => {
    const state = createGame(sampleQuiz(2));
    addPlayer(state, 'p0', 'A');
    const phases: string[] = [state.phase];
    startGame(state, T0);
    phases.push(state.phase);
    for (let i = 0; i < 6; i++) {
      advance(state, T0);
      phases.push(state.phase);
    }
    expect(phases).toEqual(['lobby', 'question', 'reveal', 'leaderboard', 'question', 'reveal', 'leaderboard', 'podium']);
    expect(advance(state, T0)).toMatchObject({ ok: false, error: 'WRONG_PHASE' });

    expect(restart(state).ok).toBe(true);
    expect(state.phase).toBe('lobby');
    expect(state.players[0]).toMatchObject({ score: 0, streak: 0, firstQuestion: 0 });
  });

  it('removes a kicked player and their answer', () => {
    const state = gameWith('A', 'B');
    startGame(state, T0);
    submitAnswer(state, 'p1', 2, T0);
    expect(removePlayer(state, 'p1').ok).toBe(true);
    expect(state.answers['p1']).toBeUndefined();
    expect(state.players.map((p) => p.id)).toEqual(['p0']);
  });
});

describe('views', () => {
  it('never reveals the correct answer before the reveal', () => {
    const state = gameWith('A');
    startGame(state, T0);
    const host = hostView(state, '123456', T0);
    const player = playerView(state, 'p0', '123456', T0)!;
    expect(host.correct).toBeNull();
    expect(player.correct).toBeNull();
    expect(JSON.stringify(host)).not.toContain('"correct":2');
    expect(JSON.stringify(player)).not.toContain('"correct":2');
    expect(host.distribution).toBeNull();

    submitAnswer(state, 'p0', 1, T0);
    endQuestion(state);
    expect(hostView(state, '123456', T0).correct).toBe(2);
    expect(playerView(state, 'p0', '123456', T0)!.result).toMatchObject({ correct: false });
  });

  it('shows the host how many have answered, and each player their own choice', () => {
    const state = gameWith('A', 'B');
    startGame(state, T0);
    submitAnswer(state, 'p0', 3, T0);
    expect(hostView(state, '123456', T0)).toMatchObject({ answeredCount: 1, eligibleCount: 2 });
    expect(playerView(state, 'p0', '123456', T0)).toMatchObject({ myChoice: 3, canAnswer: false });
    expect(playerView(state, 'p1', '123456', T0)).toMatchObject({ myChoice: null, canAnswer: true });
  });

  it('shows the top three on the podium', () => {
    const state = createGame(sampleQuiz(1));
    ['A', 'B', 'C', 'D'].forEach((n, i) => addPlayer(state, `p${i}`, n));
    startGame(state, T0);
    state.players.forEach((p, i) => submitAnswer(state, p.id, 2, T0 + i * 1000));
    advance(state, T0);
    advance(state, T0);
    advance(state, T0);
    const view = playerView(state, 'p3', '123456', T0)!;
    expect(view.podium.map((e) => e.name)).toEqual(['A', 'B', 'C']);
    expect(view.me.rank).toBe(4);
    expect(view.question).toBeNull();
  });

  it('returns null for an unknown player', () => {
    expect(playerView(gameWith('A'), 'nobody', '123456', T0)).toBeNull();
  });
});
