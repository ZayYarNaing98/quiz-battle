import { describe, expect, it } from 'vitest';
import { parseRoute } from '../src/router';

describe('parseRoute', () => {
  it('maps paths to screens', () => {
    expect(parseRoute('/')).toEqual({ name: 'home' });
    expect(parseRoute('/practice/vim-motions')).toEqual({ name: 'practice', packId: 'vim-motions' });
  });

  it('has no pages for making quizzes or live games', () => {
    for (const path of ['/create', '/edit/abcDEF2345', '/quizzes', '/quiz/abcDEF2345', '/join', '/practice/', '/nope']) {
      expect(parseRoute(path).name).toBe('notFound');
    }
  });
});
