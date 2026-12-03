import { exports } from 'cloudflare:workers';
import { describe, expect, it } from 'vitest';

const BASE = 'http://example.com';

const quiz = {
  title: 'Capitals',
  questions: [{ kind: 'choice', text: 'Capital of Japan?', options: ['Osaka', 'Tokyo'], correct: 1 }],
};

const call = (path: string, init?: RequestInit) => exports.default.fetch(`${BASE}${path}`, init);

async function create(body: unknown = quiz) {
  const res = await call('/api/quizzes', { method: 'POST', body: JSON.stringify(body) });
  return { res, body: (await res.json()) as { id: string; editKey: string; error?: string; details?: string[] } };
}

const auth = (key: string) => ({ Authorization: `Bearer ${key}` });

describe('quiz API', () => {
  it('creates a quiz and reads it back', async () => {
    const { res, body } = await create();
    expect(res.status).toBe(201);
    expect(body.id).toMatch(/^[2-9a-zA-Z]{10}$/);
    expect(body.editKey).toMatch(/^[0-9a-f]{64}$/);

    const read = await call(`/api/quizzes/${body.id}`);
    expect(read.status).toBe(200);
    const data = (await read.json()) as { quiz: { title: string }; editKey?: string };
    expect(data.quiz.title).toBe('Capitals');
    expect(data.editKey).toBeUndefined();
  });

  it('returns every validation error', async () => {
    const { res, body } = await create({ title: '', questions: [] });
    expect(res.status).toBe(422);
    expect(body.details).toEqual(['Title is required.', 'A quiz needs 1–50 questions.']);
  });

  it('rejects bodies that are not JSON or too large', async () => {
    expect((await call('/api/quizzes', { method: 'POST', body: 'nope' })).status).toBe(400);
    const big = JSON.stringify({ title: 'x'.repeat(70_000), questions: [] });
    expect((await call('/api/quizzes', { method: 'POST', body: big })).status).toBe(413);
  });

  it('updates only with the right edit key', async () => {
    const { body } = await create();
    const changed = JSON.stringify({ ...quiz, title: 'World capitals' });

    expect((await call(`/api/quizzes/${body.id}`, { method: 'PUT', body: changed })).status).toBe(401);
    const wrong = auth('0'.repeat(64));
    expect((await call(`/api/quizzes/${body.id}`, { method: 'PUT', body: changed, headers: wrong })).status).toBe(403);

    const ok = await call(`/api/quizzes/${body.id}`, { method: 'PUT', body: changed, headers: auth(body.editKey) });
    expect(ok.status).toBe(200);
    const read = (await (await call(`/api/quizzes/${body.id}`)).json()) as { quiz: { title: string } };
    expect(read.quiz.title).toBe('World capitals');
  });

  it('deletes only with the right edit key', async () => {
    const { body } = await create();
    expect((await call(`/api/quizzes/${body.id}`, { method: 'DELETE', headers: auth('1'.repeat(64)) })).status).toBe(403);
    expect((await call(`/api/quizzes/${body.id}`, { method: 'DELETE', headers: auth(body.editKey) })).status).toBe(204);
    expect((await call(`/api/quizzes/${body.id}`)).status).toBe(404);
  });

  it('limits how many quizzes one visitor can create per minute', async () => {
    // A fresh address per run: the limiter's one-minute window can outlive a single test run.
    const ip = () => `2001:db8::${crypto.randomUUID().slice(0, 4)}`;
    const headers = { 'CF-Connecting-IP': ip() };
    const statuses: number[] = [];
    for (let i = 0; i < 31; i++) {
      statuses.push((await call('/api/quizzes', { method: 'POST', body: JSON.stringify(quiz), headers })).status);
    }
    expect(statuses.slice(0, 30).every((s) => s === 201)).toBe(true);
    expect(statuses[30]).toBe(429);
    // Another visitor is unaffected.
    const other = await call('/api/quizzes', { method: 'POST', body: JSON.stringify(quiz), headers: { 'CF-Connecting-IP': ip() } });
    expect(other.status).toBe(201);
  });

  it('has no live game rooms', async () => {
    expect((await call('/api/rooms', { method: 'POST', body: JSON.stringify({ quiz }) })).status).toBe(404);
  });

  it('returns 404 for unknown or malformed IDs', async () => {
    expect((await call('/api/quizzes/abcdefghjk')).status).toBe(404);
    expect((await call('/api/quizzes/bad!')).status).toBe(404);
  });
});
