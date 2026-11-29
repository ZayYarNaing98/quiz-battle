import { PIN_PATTERN, type Quiz, newPin } from '@quiz/engine';
import { randomToken } from './crypto';
import { HttpError, createQuiz, deleteQuiz, getQuiz, loadQuiz, parseQuiz, readJson, updateQuiz } from './quizzes';

export { Room } from './room';

const json = (body: unknown, status = 200) =>
  Response.json(body, { status, headers: { 'Cache-Control': 'no-store' } });

async function createRoom(env: Env, request: Request) {
  const body = (await readJson(request)) as { quizId?: unknown; quiz?: unknown } | null;
  let quiz: Quiz;
  if (body && typeof body.quizId === 'string') quiz = await loadQuiz(env.DB, body.quizId);
  else if (body && body.quiz !== undefined) quiz = parseQuiz(body.quiz);
  else throw new HttpError(400, 'Send a quizId or a quiz.');

  const hostToken = randomToken();
  for (let attempt = 0; attempt < 8; attempt++) {
    const pin = newPin();
    if (await env.ROOMS.getByName(pin).create(pin, quiz, hostToken)) return json({ pin, hostToken }, 201);
  }
  throw new HttpError(503, 'Could not find a free room PIN. Try again.');
}

/** Creating quizzes and rooms writes to storage, so it is limited per visitor IP. */
async function checkCreateLimit(request: Request, env: Env): Promise<void> {
  const key = request.headers.get('CF-Connecting-IP') ?? 'unknown';
  const { success } = await env.CREATE_LIMITER.limit({ key });
  if (!success) throw new HttpError(429, 'Too many requests. Wait a minute and try again.');
}

async function route(request: Request, env: Env, url: URL): Promise<Response> {
  const { pathname } = url;
  const method = request.method;

  if (method === 'POST' && (pathname === '/api/quizzes' || pathname === '/api/rooms')) await checkCreateLimit(request, env);

  if (pathname === '/api/quizzes' && method === 'POST') return json(await createQuiz(env.DB, request), 201);

  const quizMatch = pathname.match(/^\/api\/quizzes\/([^/]+)$/);
  if (quizMatch) {
    const id = quizMatch[1]!;
    if (method === 'GET') return json(await getQuiz(env.DB, id));
    if (method === 'PUT') return json(await updateQuiz(env.DB, id, request));
    if (method === 'DELETE') {
      await deleteQuiz(env.DB, id, request);
      return new Response(null, { status: 204 });
    }
    throw new HttpError(405, 'Method not allowed.');
  }

  if (pathname === '/api/rooms' && method === 'POST') return createRoom(env, request);

  const roomMatch = pathname.match(/^\/api\/rooms\/([^/]+)(\/ws)?$/);
  if (roomMatch) {
    const pin = roomMatch[1]!;
    if (!PIN_PATTERN.test(pin)) throw new HttpError(400, 'A room PIN is 6 digits.');
    const stub = env.ROOMS.getByName(pin);
    if (roomMatch[2]) {
      if (request.headers.get('Upgrade') !== 'websocket') throw new HttpError(426, 'Expected a WebSocket upgrade.');
      return stub.fetch(request);
    }
    if (method === 'GET') return json(await stub.info());
    throw new HttpError(405, 'Method not allowed.');
  }

  throw new HttpError(404, 'Not found.');
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);
    if (!url.pathname.startsWith('/api/')) return env.ASSETS.fetch(request);
    try {
      return await route(request, env, url);
    } catch (err) {
      if (err instanceof HttpError) return json({ error: err.message, details: err.details }, err.status);
      console.error(err);
      return json({ error: 'Something went wrong.' }, 500);
    }
  },
} satisfies ExportedHandler<Env>;
