import { describe, expect, it } from 'vitest';
import { LESSONS } from '../src/lessons';
import { PACKS, lessonUrl } from '../src/packs';

describe('quizzes', () => {
  it.each(PACKS.map((p) => [p.id, p.quiz] as const))('%s has questions that fit the screen and have one answer', (id, quiz) => {
    expect(id).toMatch(/^[a-z-]+$/);
    for (const q of quiz.questions) {
      expect(q.text.length, q.text).toBeLessThanOrEqual(200);
      expect(q.options.length, q.text).toBeGreaterThanOrEqual(2);
      expect(q.options.length, q.text).toBeLessThanOrEqual(4);
      // Case matters: in Vim, p and P are different answers.
      expect(new Set(q.options).size, q.text).toBe(q.options.length);
      for (const option of q.options) {
        expect(option.trim(), q.text).not.toBe('');
        expect(option.length, option).toBeLessThanOrEqual(80);
      }
      expect(q.options[q.correct], q.text).toBeDefined();
    }
  });

  it('never repeat a question within the general quizzes, or an ID', () => {
    const texts = PACKS.filter((p) => p.group !== 'Vim lessons').flatMap((p) => p.quiz.questions.map((q) => q.text));
    expect(new Set(texts).size).toBe(texts.length);
    expect(new Set(PACKS.map((p) => p.id)).size).toBe(PACKS.length);
  });

  it('have five different questions for every lesson, shared only with the general quizzes', () => {
    const lessonPacks = PACKS.filter((p) => p.group === 'Vim lessons');
    for (const p of lessonPacks) expect(p.quiz.questions.length, p.id).toBe(5);
    const texts = lessonPacks.flatMap((p) => p.quiz.questions.map((q) => q.text));
    expect(new Set(texts).size).toBe(texts.length);
    const own = new Set(LESSONS.flatMap((l) => l.questions.map((draft) => draft(0).text)));
    const general = PACKS.filter((p) => p.group !== 'Vim lessons').flatMap((p) => p.quiz.questions.map((q) => q.text));
    expect(general.filter((text) => own.has(text))).toEqual([]);
  });

  it('name only lessons that have a quiz', () => {
    const slugs = new Set<string | null>([null, ...LESSONS.map((l) => l.slug)]);
    expect(PACKS.flatMap((p) => p.lessons).filter((slug) => !slugs.has(slug))).toEqual([]);
  });

  it('link Vim questions to their lesson, and nothing else', () => {
    expect(lessonUrl('`42G` jumps to line 42.')).toBe('https://vim.zayarnaing.com/lesson/vertical-motions');
    expect(lessonUrl('Which port does SSH use by default?')).toBeNull();
  });
});
