import { describe, expect, it } from 'vitest';
import { parseRoute } from '../src/router';

describe('parseRoute', () => {
  it('maps paths to screens', () => {
    expect(parseRoute('/')).toEqual({ name: 'home' });
    expect(parseRoute('/create')).toEqual({ name: 'create' });
    expect(parseRoute('/edit/abcDEF2345')).toEqual({ name: 'edit', id: 'abcDEF2345' });
    expect(parseRoute('/quiz/abcDEF2345')).toEqual({ name: 'quiz', id: 'abcDEF2345' });
    expect(parseRoute('/quizzes')).toEqual({ name: 'quizzes' });
  });

  it('rejects malformed IDs and the old live game pages', () => {
    expect(parseRoute('/quiz/short').name).toBe('notFound');
    expect(parseRoute('/join/123456').name).toBe('notFound');
    expect(parseRoute('/host/123456').name).toBe('notFound');
    expect(parseRoute('/edit/short').name).toBe('notFound');
    expect(parseRoute('/nope').name).toBe('notFound');
  });

  it('routes practice by quiz ID', () => {
    expect(parseRoute('/practice/vim-motions')).toEqual({ name: 'practice', packId: 'vim-motions' });
    expect(parseRoute('/practice/')).toEqual({ name: 'notFound' });
  });
});
