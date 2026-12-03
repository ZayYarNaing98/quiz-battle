import type { HostView, PlayerView, ServerMessage } from '@quiz/engine';
import { runDurableObjectAlarm, runInDurableObject } from 'cloudflare:test';
import { env, exports } from 'cloudflare:workers';
import { describe, expect, it } from 'vitest';
import type { Room } from '../src/room';

const BASE = 'http://example.com';

const quiz = {
  title: 'Mini',
  questions: [
    { kind: 'choice', text: 'Q1', options: ['A', 'B', 'C'], correct: 1, seconds: 10 },
    { kind: 'truefalse', text: 'Q2', options: ['True', 'False'], correct: 0, seconds: 10 },
  ],
};

async function createRoom(body: unknown = { quiz }) {
  const res = await exports.default.fetch(`${BASE}/api/rooms`, { method: 'POST', body: JSON.stringify(body) });
  expect(res.status).toBe(201);
  return (await res.json()) as { pin: string; hostToken: string };
}

let nextRequest = 0;

async function connect(pin: string) {
  const res = await exports.default.fetch(`${BASE}/api/rooms/${pin}/ws`, { headers: { Upgrade: 'websocket' } });
  expect(res.status).toBe(101);
  const ws = res.webSocket!;
  ws.accept();
  const msgs: ServerMessage[] = [];
  ws.addEventListener('message', (e) => {
    msgs.push(JSON.parse(e.data as string) as ServerMessage);
  });

  const waitFor = async <T extends ServerMessage>(pred: (m: ServerMessage) => m is T, from = 0): Promise<T> => {
    for (let i = 0; i < 200; i++) {
      const found = msgs.slice(from).find(pred);
      if (found) return found;
      await new Promise((r) => setTimeout(r, 10));
    }
    throw new Error('timed out waiting for message');
  };

  const request = async (type: string, payload: object = {}) => {
    const requestId = `r${nextRequest++}`;
    ws.send(JSON.stringify({ type, requestId, payload }));
    return waitFor((m): m is Extract<ServerMessage, { type: 'ack' }> => m.type === 'ack' && m.requestId === requestId);
  };

  const view = <V extends HostView | PlayerView>() =>
    (msgs.filter((m): m is Extract<ServerMessage, { type: 'view' }> => m.type === 'view').at(-1)?.view ?? null) as V | null;

  /** Wait until the latest view satisfies `pred`. */
  const until = async <V extends HostView | PlayerView>(pred: (v: V) => boolean): Promise<V> => {
    for (let i = 0; i < 200; i++) {
      const v = view<V>();
      if (v && pred(v)) return v;
      await new Promise((r) => setTimeout(r, 10));
    }
    throw new Error(`timed out; latest view: ${JSON.stringify(view())}`);
  };

  return { ws, msgs, waitFor, request, view, until };
}

async function host(pin: string, hostToken: string) {
  const c = await connect(pin);
  expect(await c.request('host:claim', { hostToken })).toMatchObject({ ok: true });
  return c;
}

async function player(pin: string, name: string) {
  const c = await connect(pin);
  expect(await c.request('player:join', { name })).toMatchObject({ ok: true });
  const seat = await c.waitFor((m): m is Extract<ServerMessage, { type: 'seat' }> => m.type === 'seat');
  return { ...c, seat };
}

describe('rooms', () => {
  it('creates a room from a saved quiz and reports it', async () => {
    const saved = await exports.default.fetch(`${BASE}/api/quizzes`, { method: 'POST', body: JSON.stringify(quiz) });
    const { id } = (await saved.json()) as { id: string };
    const { pin } = await createRoom({ quizId: id });
    expect(pin).toMatch(/^[1-9]\d{5}$/);
    const info = await (await exports.default.fetch(`${BASE}/api/rooms/${pin}`)).json();
    expect(info).toEqual({ exists: true, phase: 'lobby', title: 'Mini', players: 0 });
  });

  it('rejects bad PINs, unknown rooms and invalid quizzes', async () => {
    expect((await exports.default.fetch(`${BASE}/api/rooms/12ab56`)).status).toBe(400);
    expect(await (await exports.default.fetch(`${BASE}/api/rooms/999999`)).json()).toEqual({ exists: false });
    const bad = await exports.default.fetch(`${BASE}/api/rooms`, { method: 'POST', body: JSON.stringify({ quiz: { title: '' } }) });
    expect(bad.status).toBe(422);
  });

  it('only accepts the right host token', async () => {
    const { pin } = await createRoom();
    const c = await connect(pin);
    expect(await c.request('host:claim', { hostToken: 'f'.repeat(64) })).toMatchObject({ ok: false, error: { code: 'BAD_TOKEN' } });
    expect(await c.request('host:start')).toMatchObject({ ok: false, error: { code: 'NOT_HOST' } });
  });

  it('plays a full game: join, answer, early end, reveal, leaderboard, podium', async () => {
    const { pin, hostToken } = await createRoom();
    const h = await host(pin, hostToken);
    const ana = await player(pin, 'Ana');
    const ben = await player(pin, 'Ben');

    const lobby = await h.until<HostView>((v) => v.players.length >= 2);
    expect(lobby.players.map((p) => p.name)).toEqual(['Ana', 'Ben']);

    expect(await h.request('host:start')).toMatchObject({ ok: true });
    const q1 = await ana.until<PlayerView>((v) => v.phase === 'question');
    expect(q1.question).toMatchObject({ index: 0, text: 'Q1', options: ['A', 'B', 'C'] });
    expect(q1.correct).toBeNull();
    expect(JSON.stringify(q1)).not.toContain('"correct":1');

    expect(await ana.request('player:answer', { questionIndex: 0, choice: 1 })).toMatchObject({ ok: true });
    expect(await ana.request('player:answer', { questionIndex: 0, choice: 2 })).toMatchObject({
      ok: false,
      error: { code: 'ALREADY_ANSWERED' },
    });
    await h.until<HostView>((v) => v.answeredCount === 1);

    // Ben answers wrong; now everyone has answered, so the question ends early.
    expect(await ben.request('player:answer', { questionIndex: 0, choice: 0 })).toMatchObject({ ok: true });
    const reveal = await h.until<HostView>((v) => v.phase === 'reveal');
    expect(reveal.correct).toBe(1);
    expect(reveal.distribution).toEqual([1, 1, 0]);

    const anaReveal = await ana.until<PlayerView>((v) => v.phase === 'reveal');
    expect(anaReveal.result).toMatchObject({ correct: true });
    expect(anaReveal.result!.points).toBeGreaterThan(900);
    expect(anaReveal.me.rank).toBe(1);

    await h.request('host:advance');
    const board = await h.until<HostView>((v) => v.phase === 'leaderboard');
    expect(board.leaderboard.map((e) => e.name)).toEqual(['Ana', 'Ben']);

    await h.request('host:advance');
    await ben.until<PlayerView>((v) => v.phase === 'question' && v.question?.index === 1);
    expect(await ben.request('player:answer', { questionIndex: 0, choice: 0 })).toMatchObject({ ok: false, error: { code: 'TOO_LATE' } });
    await ana.request('player:answer', { questionIndex: 1, choice: 0 });
    await ben.request('player:answer', { questionIndex: 1, choice: 0 });
    await h.until<HostView>((v) => v.phase === 'reveal');
    await h.request('host:advance');
    await h.request('host:advance');

    const podium = await ana.until<PlayerView>((v) => v.phase === 'podium');
    expect(podium.podium.map((e) => e.name)).toEqual(['Ana', 'Ben']);
    expect(podium.me.score).toBeGreaterThan(podium.podium[1]!.score);
  });

  it('rejects a duplicate nickname', async () => {
    const { pin } = await createRoom();
    await player(pin, 'Zay');
    const c = await connect(pin);
    expect(await c.request('player:join', { name: 'ZAY' })).toMatchObject({ ok: false, error: { code: 'NAME_TAKEN' } });
  });

  it('restores a player who reconnects mid-question, keeping their answer and score', async () => {
    const { pin, hostToken } = await createRoom();
    const h = await host(pin, hostToken);
    const ana = await player(pin, 'Ana');
    await player(pin, 'Ben');
    await h.request('host:start');
    await ana.until<PlayerView>((v) => v.phase === 'question');
    await ana.request('player:answer', { questionIndex: 0, choice: 1 });

    ana.ws.close();
    await h.until<HostView>((v) => v.players.find((p) => p.name === 'Ana')?.connected === false);

    const again = await connect(pin);
    expect(await again.request('player:rejoin', { token: ana.seat.token })).toMatchObject({ ok: true });
    const view = await again.until<PlayerView>((v) => v.phase === 'question');
    expect(view.me.name).toBe('Ana');
    expect(view.myChoice).toBe(1);
    expect(view.canAnswer).toBe(false);
    await h.until<HostView>((v) => v.players.find((p) => p.name === 'Ana')?.connected === true);

    expect(await (await connect(pin)).request('player:rejoin', { token: 'a'.repeat(64) })).toMatchObject({
      ok: false,
      error: { code: 'NO_SEAT' },
    });
  });

  it('ends a question when the timer runs out, scoring missing answers as 0', async () => {
    const { pin, hostToken } = await createRoom();
    const h = await host(pin, hostToken);
    const ana = await player(pin, 'Ana');
    await player(pin, 'Ben');
    await h.request('host:start');
    await ana.until<PlayerView>((v) => v.phase === 'question');
    await ana.request('player:answer', { questionIndex: 0, choice: 1 });

    const stub = env.ROOMS.getByName(pin);
    // Pretend the timer has passed, then fire the alarm.
    await runInDurableObject(stub, async (room: Room) => {
      const data = (room as unknown as { data: { game: { questionEndsAt: number } } }).data;
      data.game.questionEndsAt = Date.now() - 1;
    });
    expect(await runDurableObjectAlarm(stub)).toBe(true);

    const reveal = await h.until<HostView>((v) => v.phase === 'reveal');
    expect(reveal.leaderboard.find((e) => e.name === 'Ben')).toMatchObject({ score: 0, lastPoints: 0 });
    expect(reveal.leaderboard.find((e) => e.name === 'Ana')!.score).toBeGreaterThan(0);
  });

  it('lets the host remove a player, who is told and cannot rejoin', async () => {
    const { pin, hostToken } = await createRoom();
    const h = await host(pin, hostToken);
    const ana = await player(pin, 'Ana');
    const lobby = await h.until<HostView>((v) => v.players.length === 1);

    expect(await h.request('host:kick', { playerId: lobby.players[0]!.id })).toMatchObject({ ok: true });
    await ana.waitFor((m): m is Extract<ServerMessage, { type: 'closed' }> => m.type === 'closed' && m.reason === 'kicked');
    await h.until<HostView>((v) => v.players.length === 0);
    expect(await (await connect(pin)).request('player:rejoin', { token: ana.seat.token })).toMatchObject({ ok: false });
  });

  it('plays bots the host adds, on alarms, without making people wait', async () => {
    const { pin, hostToken } = await createRoom();
    const h = await host(pin, hostToken);
    const ana = await player(pin, 'Ana');
    expect(await ana.request('host:addBots', { count: 1, skill: 'easy' })).toMatchObject({ ok: false, error: { code: 'NOT_HOST' } });
    expect(await h.request('host:addBots', { count: 3, skill: 'hard' })).toMatchObject({ ok: true });
    const lobby = await h.until<HostView>((v) => v.players.length === 4);
    const bots = lobby.players.filter((p) => p.bot);
    expect(bots).toHaveLength(3);
    expect(await h.request('host:kick', { playerId: bots[0]!.id })).toMatchObject({ ok: true });

    await h.request('host:start');
    await ana.until<PlayerView>((v) => v.phase === 'question');
    expect(await h.request('host:addBots', { count: 1, skill: 'easy' })).toMatchObject({ ok: false, error: { code: 'WRONG_PHASE' } });

    // Make one bot due, then fire its alarm: the host's counter moves and the question stays open.
    const stub = env.ROOMS.getByName(pin);
    await runInDurableObject(stub, async (room: Room) => {
      const { game } = (room as unknown as { data: { game: { botPlans: Record<string, { at: number }> } } }).data;
      game.botPlans[bots[1]!.id]!.at = Date.now() - 1;
      game.botPlans[bots[2]!.id]!.at = Date.now() + 8_000;
    });
    expect(await runDurableObjectAlarm(stub)).toBe(true);
    expect((await h.until<HostView>((v) => v.answeredCount === 1)).phase).toBe('question');

    await ana.request('player:answer', { questionIndex: 0, choice: 1 });
    const reveal = await h.until<HostView>((v) => v.phase === 'reveal');
    expect(reveal.distribution!.reduce((a, b) => a + b)).toBe(3);
    expect(reveal.leaderboard.filter((e) => e.bot)).toHaveLength(2);
  });

  it('rejects malformed messages without closing the socket', async () => {
    const { pin } = await createRoom();
    const c = await connect(pin);
    c.ws.send('not json');
    await c.waitFor((m): m is Extract<ServerMessage, { type: 'ack' }> => m.type === 'ack' && !m.ok);
    c.ws.send(JSON.stringify({ type: 'ping' }));
    await c.waitFor((m): m is Extract<ServerMessage, { type: 'pong' }> => m.type === 'pong');
  });
});
