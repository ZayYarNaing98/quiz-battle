import type { Quiz } from '@quiz/engine';

export class ApiError extends Error {
  constructor(
    readonly status: number,
    message: string,
    readonly details: string[] = [],
  ) {
    super(message);
  }
}

async function call<T>(path: string, init: RequestInit = {}): Promise<T> {
  let res: Response;
  try {
    res = await fetch(path, {
      ...init,
      headers: { 'Content-Type': 'application/json', ...init.headers },
      signal: AbortSignal.timeout(10_000),
    });
  } catch {
    throw new ApiError(0, 'Could not reach the server. Check your connection and try again.');
  }
  if (res.status === 204) return undefined as T;
  const body = (await res.json().catch(() => ({}))) as { error?: string; details?: string[] };
  if (!res.ok) throw new ApiError(res.status, body.error ?? `Request failed (${res.status}).`, body.details);
  return body as T;
}

const auth = (editKey: string) => ({ Authorization: `Bearer ${editKey}` });

export const api = {
  createQuiz: (quiz: Quiz) =>
    call<{ id: string; editKey: string; updatedAt: number }>('/api/quizzes', { method: 'POST', body: JSON.stringify(quiz) }),
  getQuiz: (id: string) => call<{ id: string; quiz: Quiz; updatedAt: number }>(`/api/quizzes/${id}`),
  updateQuiz: (id: string, quiz: Quiz, editKey: string) =>
    call<{ updatedAt: number }>(`/api/quizzes/${id}`, { method: 'PUT', body: JSON.stringify(quiz), headers: auth(editKey) }),
  deleteQuiz: (id: string, editKey: string) => call<void>(`/api/quizzes/${id}`, { method: 'DELETE', headers: auth(editKey) }),
  createRoom: (source: { quizId: string } | { quiz: Quiz }) =>
    call<{ pin: string; hostToken: string }>('/api/rooms', { method: 'POST', body: JSON.stringify(source) }),
  roomInfo: (pin: string) =>
    call<{ exists: false } | { exists: true; phase: string; title: string; players: number }>(`/api/rooms/${pin}`),
};
