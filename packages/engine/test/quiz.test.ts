import { describe, expect, it } from 'vitest';
import { LIMITS, PIN_PATTERN, newPin, parseClientMessage, validateNickname, validateQuiz } from '../src';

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
    expect(result.quiz.questions[0]!.seconds).toBe(15);
    expect(result.quiz.questions[1]).toEqual({
      kind: 'truefalse',
      text: 'The Sun is a star.',
      options: ['True', 'False'],
      correct: 0,
      seconds: LIMITS.defaultSeconds,
    });
  });

  it('reports every problem at once', () => {
    const result = validateQuiz({
      title: '',
      questions: [{ text: '', options: ['A'], correct: 3, seconds: 2 }],
    });
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.errors).toEqual([
      'Title is required.',
      'Question 1: question text is required.',
      'Question 1: needs 2–4 options.',
      'Question 1: choose which option is correct.',
      'Question 1: time limit must be 5–60 seconds.',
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

describe('nicknames and PINs', () => {
  it('trims nicknames and limits their length', () => {
    expect(validateNickname('  Zay  ')).toEqual({ ok: true, name: 'Zay' });
    expect(validateNickname('   ').ok).toBe(false);
    expect(validateNickname('x'.repeat(21)).ok).toBe(false);
  });

  it('makes 6-digit PINs that never start with 0', () => {
    expect(newPin(() => 0)).toBe('100000');
    expect(newPin(() => 0.999999)).toBe('999999');
    for (let i = 0; i < 100; i++) expect(newPin()).toMatch(PIN_PATTERN);
  });
});

describe('parseClientMessage', () => {
  it('accepts well-formed messages', () => {
    expect(parseClientMessage('{"type":"player:answer","requestId":"r1","payload":{"questionIndex":0,"choice":2}}')).toEqual({
      type: 'player:answer',
      requestId: 'r1',
      payload: { questionIndex: 0, choice: 2 },
    });
    expect(parseClientMessage('{"type":"host:start"}')).toEqual({ type: 'host:start', requestId: undefined, payload: {} });
  });

  it('rejects malformed messages', () => {
    expect(parseClientMessage('not json')).toBeNull();
    expect(parseClientMessage('{"type":"unknown"}')).toBeNull();
    expect(parseClientMessage('{"type":"player:answer","payload":{"questionIndex":0,"choice":"2"}}')).toBeNull();
    expect(parseClientMessage('{"type":"player:join","payload":[]}')).toBeNull();
    expect(parseClientMessage(JSON.stringify({ type: 'player:join', payload: { name: 'x'.repeat(5000) } }))).toBeNull();
  });
});
