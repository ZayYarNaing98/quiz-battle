import { HttpError, createQuiz, deleteQuiz, getQuiz, updateQuiz } from './quizzes';

const json = (body: unknown, status = 200) =>
  Response.json(body, { status, headers: { 'Cache-Control': 'no-store' } });

/** Creating quizzes writes to storage, so it is limited per visitor IP. */
async function checkCreateLimit(request: Request, env: Env): Promise<void> {
  const key = request.headers.get('CF-Connecting-IP') ?? 'unknown';
  const { success } = await env.CREATE_LIMITER.limit({ key });
  if (!success) throw new HttpError(429, 'Too many requests. Wait a minute and try again.');
}

async function route(request: Request, env: Env, url: URL): Promise<Response> {
  const { pathname } = url;
  const method = request.method;

  if (pathname === '/api/quizzes' && method === 'POST') {
    await checkCreateLimit(request, env);
    return json(await createQuiz(env.DB, request), 201);
  }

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
