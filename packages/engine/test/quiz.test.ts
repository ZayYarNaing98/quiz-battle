import { describe, expect, it } from 'vitest';
import { validateQuiz } from '../src';

const valid = {
  title: '  Space   facts ',
  questions: [
    { kind: 'choice', text: 'Largest planet?', options: ['Mars', 'Jupiter', 'Venus'], correct: 1, seconds: 15 },
    { kind: 'truefalse', text: 'The Sun is a star.', options: ['whatever'], correct: 0 },
  ],
};

describe('validateQuiz', () => {
  it('accepts a valid quiz and normalizes it', () => {
    const result = validateQuiz(valid);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.quiz.title).toBe('Space facts');
    // Quizzes saved when questions had a time limit still load, without it.
    expect(result.quiz.questions[0]).not.toHaveProperty('seconds');
    expect(result.quiz.questions[1]).toEqual({
      kind: 'truefalse',
      text: 'The Sun is a star.',
      options: ['True', 'False'],
      correct: 0,
    });
  });

  it('reports every problem at once', () => {
    const result = validateQuiz({
      title: '',
      questions: [{ text: '', options: ['A'], correct: 3 }],
    });
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.errors).toEqual([
      'Title is required.',
      'Question 1: question text is required.',
      'Question 1: needs 2–4 options.',
      'Question 1: choose which option is correct.',
    ]);
  });

  it('rejects duplicate, empty and overlong options', () => {
    const result = validateQuiz({
      title: 'T',
      questions: [{ text: 'Q', options: ['Same', 'Same ', '', 'x'.repeat(81)], correct: 0 }],
    });
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.errors).toContain('Question 1: option 3 is empty.');
    expect(result.errors).toContain('Question 1: option 4 must be at most 80 characters.');
    expect(result.errors).toContain('Question 1: options must be different from each other.');
  });

  it('allows options that differ only by case, such as Vim commands', () => {
    expect(validateQuiz({ title: 'T', questions: [{ text: 'Paste before?', options: ['p', 'P'], correct: 1 }] }).ok).toBe(true);
  });

  it('does not call empty options duplicates', () => {
    const result = validateQuiz({ title: 'T', questions: [{ text: 'Q', options: ['', ''], correct: 0 }] });
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.errors).not.toContain('Question 1: options must be different from each other.');
  });

  it('enforces the question count', () => {
    expect(validateQuiz({ title: 'T', questions: [] }).ok).toBe(false);
    const many = Array.from({ length: 51 }, () => ({ text: 'Q', options: ['a', 'b'], correct: 0 }));
    expect(validateQuiz({ title: 'T', questions: many }).ok).toBe(false);
  });

  it('rejects non-objects', () => {
    expect(validateQuiz(null).ok).toBe(false);
    expect(validateQuiz({ title: 'T', questions: 'nope' }).ok).toBe(false);
  });
});
