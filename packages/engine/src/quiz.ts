export const LIMITS = {
  minQuestions: 1,
  maxQuestions: 50,
  title: 80,
  questionText: 200,
  option: 80,
  minOptions: 2,
  maxOptions: 4,
  minSeconds: 5,
  maxSeconds: 60,
  defaultSeconds: 20,
  maxPlayers: 100,
  maxBots: 20,
  nickname: 20,
} as const;

export type QuestionKind = 'choice' | 'truefalse';

export interface Question {
  kind: QuestionKind;
  text: string;
  /** Two to four options. True/false questions always have ["True", "False"]. */
  options: string[];
  /** Index into `options`. */
  correct: number;
  seconds: number;
}

export interface Quiz {
  title: string;
  questions: Question[];
}

export const TRUE_FALSE_OPTIONS = ['True', 'False'] as const;

export type QuizValidation = { ok: true; quiz: Quiz } | { ok: false; errors: string[] };

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);

/** Collapse runs of whitespace and trim, so "  a \n b " and "a b" are the same text. */
export function cleanText(v: unknown): string {
  return typeof v === 'string' ? v.replace(/\s+/g, ' ').trim() : '';
}

/**
 * Validate untrusted quiz input (from the editor, an import or the API) and return a
 * normalized copy. Every problem is reported, not just the first, so the editor can show them all.
 */
export function validateQuiz(input: unknown): QuizValidation {
  const errors: string[] = [];
  if (!isRecord(input)) return { ok: false, errors: ['Quiz must be an object.'] };

  const title = cleanText(input.title);
  if (!title) errors.push('Title is required.');
  else if (title.length > LIMITS.title) errors.push(`Title must be at most ${LIMITS.title} characters.`);

  const rawQuestions = input.questions;
  if (!Array.isArray(rawQuestions)) {
    errors.push('Questions must be a list.');
    return { ok: false, errors };
  }
  if (rawQuestions.length < LIMITS.minQuestions || rawQuestions.length > LIMITS.maxQuestions) {
    errors.push(`A quiz needs ${LIMITS.minQuestions}–${LIMITS.maxQuestions} questions.`);
  }

  const questions: Question[] = [];
  rawQuestions.slice(0, LIMITS.maxQuestions).forEach((raw, i) => {
    const where = `Question ${i + 1}`;
    if (!isRecord(raw)) {
      errors.push(`${where}: must be an object.`);
      return;
    }

    const kind: QuestionKind = raw.kind === 'truefalse' ? 'truefalse' : 'choice';
    if (raw.kind !== undefined && raw.kind !== 'choice' && raw.kind !== 'truefalse') {
      errors.push(`${where}: kind must be "choice" or "truefalse".`);
    }

    const text = cleanText(raw.text);
    if (!text) errors.push(`${where}: question text is required.`);
    else if (text.length > LIMITS.questionText) errors.push(`${where}: text must be at most ${LIMITS.questionText} characters.`);

    let options: string[];
    if (kind === 'truefalse') {
      options = [...TRUE_FALSE_OPTIONS];
    } else if (!Array.isArray(raw.options)) {
      errors.push(`${where}: options must be a list.`);
      options = [];
    } else {
      options = raw.options.map(cleanText);
      if (options.length < LIMITS.minOptions || options.length > LIMITS.maxOptions) {
        errors.push(`${where}: needs ${LIMITS.minOptions}–${LIMITS.maxOptions} options.`);
      }
      options.forEach((o, j) => {
        if (!o) errors.push(`${where}: option ${j + 1} is empty.`);
        else if (o.length > LIMITS.option) errors.push(`${where}: option ${j + 1} must be at most ${LIMITS.option} characters.`);
      });
      // Case matters: in Vim, p and P are different answers.
      const filled = options.filter(Boolean);
      if (new Set(filled).size !== filled.length) errors.push(`${where}: options must be different from each other.`);
    }

    const correct = raw.correct;
    if (typeof correct !== 'number' || !Number.isInteger(correct) || correct < 0 || correct >= Math.max(options.length, 1)) {
      errors.push(`${where}: choose which option is correct.`);
    }

    let seconds: number = LIMITS.defaultSeconds;
    if (raw.seconds !== undefined) {
      if (
        typeof raw.seconds !== 'number' ||
        !Number.isInteger(raw.seconds) ||
        raw.seconds < LIMITS.minSeconds ||
        raw.seconds > LIMITS.maxSeconds
      ) {
        errors.push(`${where}: time limit must be ${LIMITS.minSeconds}–${LIMITS.maxSeconds} seconds.`);
      } else {
        seconds = raw.seconds;
      }
    }

    questions.push({ kind, text, options, correct: typeof correct === 'number' ? correct : 0, seconds });
  });

  return errors.length ? { ok: false, errors } : { ok: true, quiz: { title, questions } };
}

export type NicknameValidation = { ok: true; name: string } | { ok: false; error: string };

export function validateNickname(input: unknown): NicknameValidation {
  const name = cleanText(input);
  if (!name) return { ok: false, error: 'Enter a nickname.' };
  if ([...name].length > LIMITS.nickname) return { ok: false, error: `Nicknames are at most ${LIMITS.nickname} characters.` };
  return { ok: true, name };
}

/** Room PINs are 6 digits and never start with 0, so they survive being typed as numbers. */
export const PIN_PATTERN = /^[1-9][0-9]{5}$/;

export function newPin(random: () => number = Math.random): string {
  return String(100000 + Math.floor(random() * 900000));
}
