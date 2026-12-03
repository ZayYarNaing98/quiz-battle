import { validateQuiz } from '@quiz/engine';
import { describe, expect, it } from 'vitest';
import { PACKS, lessonUrl } from '../src/packs';

describe('built-in packs', () => {
  it.each(PACKS.map((p) => [p.id, p.quiz] as const))('%s is a valid quiz', (_id, quiz) => {
    expect(validateQuiz(quiz)).toEqual({ ok: true, quiz });
  });

  it('never repeat a question or an ID', () => {
    const texts = PACKS.flatMap((p) => p.quiz.questions.map((q) => q.text));
    expect(new Set(texts).size).toBe(texts.length);
    expect(new Set(PACKS.map((p) => p.id)).size).toBe(PACKS.length);
  });

  it('link Vim questions to their lesson, and nothing else', () => {
    expect(lessonUrl('`42G` jumps to line 42.')).toBe('https://vim.zayarnaing.com/lesson/vertical-motions');
    expect(lessonUrl('Which port does SSH use by default?')).toBeNull();
    expect(lessonUrl('A question someone wrote')).toBeNull();
  });
});
