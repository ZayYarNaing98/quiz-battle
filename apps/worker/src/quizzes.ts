import { type Quiz, validateQuiz } from '@quiz/engine';
import { randomId, randomToken, sameSecret, sha256 } from './crypto';

export const MAX_BODY_BYTES = 64 * 1024;
export const QUIZ_ID_PATTERN = /^[2-9a-zA-Z]{10}$/;

interface QuizRow {
  id: string;
  edit_key_hash: string;
  title: string;
  data: string;
  created_at: number;
  updated_at: number;
}

export class HttpError extends Error {
  constructor(
    readonly status: number,
    message: string,
    readonly details?: string[],
  ) {
    super(message);
  }
}

export async function readJson(request: Request): Promise<unknown> {
  const text = await request.text();
  if (new TextEncoder().encode(text).byteLength > MAX_BODY_BYTES) throw new HttpError(413, 'Request body is too large.');
  try {
    return JSON.parse(text);
  } catch {
    throw new HttpError(400, 'Request body must be JSON.');
  }
}

export function parseQuiz(input: unknown): Quiz {
  const result = validateQuiz(input);
  if (!result.ok) throw new HttpError(422, 'The quiz is not valid.', result.errors);
  return result.quiz;
}

function bearer(request: Request): string {
  const header = request.headers.get('Authorization') ?? '';
  const match = header.match(/^Bearer ([0-9a-f]{64})$/);
  if (!match) throw new HttpError(401, 'An edit key is required.');
  return match[1]!;
}

async function loadRow(db: D1Database, id: string): Promise<QuizRow> {
  if (!QUIZ_ID_PATTERN.test(id)) throw new HttpError(404, 'Quiz not found.');
  const row = await db.prepare('SELECT * FROM quizzes WHERE id = ?').bind(id).first<QuizRow>();
  if (!row) throw new HttpError(404, 'Quiz not found.');
  return row;
}

async function authorize(request: Request, row: QuizRow): Promise<void> {
  if (!sameSecret(await sha256(bearer(request)), row.edit_key_hash)) throw new HttpError(403, 'This edit key does not match the quiz.');
}

export async function loadQuiz(db: D1Database, id: string): Promise<Quiz> {
  const row = await loadRow(db, id);
  return JSON.parse(row.data) as Quiz;
}

export async function createQuiz(db: D1Database, request: Request) {
  const quiz = parseQuiz(await readJson(request));
  const id = randomId();
  const editKey = randomToken();
  const now = Date.now();
  await db
    .prepare('INSERT INTO quizzes (id, edit_key_hash, title, data, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)')
    .bind(id, await sha256(editKey), quiz.title, JSON.stringify(quiz), now, now)
    .run();
  return { id, editKey, quiz, updatedAt: now };
}

export async function getQuiz(db: D1Database, id: string) {
  const row = await loadRow(db, id);
  return { id: row.id, quiz: JSON.parse(row.data) as Quiz, updatedAt: row.updated_at };
}

export async function updateQuiz(db: D1Database, id: string, request: Request) {
  const row = await loadRow(db, id);
  await authorize(request, row);
  const quiz = parseQuiz(await readJson(request));
  const now = Date.now();
  await db.prepare('UPDATE quizzes SET title = ?, data = ?, updated_at = ? WHERE id = ?').bind(quiz.title, JSON.stringify(quiz), now, id).run();
  return { id, quiz, updatedAt: now };
}

export async function deleteQuiz(db: D1Database, id: string, request: Request): Promise<void> {
  const row = await loadRow(db, id);
  await authorize(request, row);
  await db.prepare('DELETE FROM quizzes WHERE id = ?').bind(id).run();
}
