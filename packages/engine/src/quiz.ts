export const LIMITS = {
  minQuestions: 1,
  maxQuestions: 50,
  title: 80,
  questionText: 200,
  option: 80,
  minOptions: 2,
  maxOptions: 4,
} as const;

export type QuestionKind = 'choice' | 'truefalse';

export interface Question {
  kind: QuestionKind;
  text: string;
  /** Two to four options. True/false questions always have ["True", "False"]. */
  options: string[];
  /** Index into `options`. */
  correct: number;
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

    questions.push({ kind, text, options, correct: typeof correct === 'number' ? correct : 0 });
  });

  return errors.length ? { ok: false, errors } : { ok: true, quiz: { title, questions } };
}
