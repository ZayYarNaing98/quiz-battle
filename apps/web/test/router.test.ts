import { describe, expect, it } from 'vitest';
import { parseRoute } from '../src/router';

describe('parseRoute', () => {
  it('maps paths to screens', () => {
    expect(parseRoute('/')).toEqual({ name: 'home' });
    expect(parseRoute('/join')).toEqual({ name: 'join', pin: null });
    expect(parseRoute('/join/123456')).toEqual({ name: 'join', pin: '123456' });
    expect(parseRoute('/host/123456')).toEqual({ name: 'host', pin: '123456' });
    expect(parseRoute('/create')).toEqual({ name: 'create' });
    expect(parseRoute('/edit/abcDEF2345')).toEqual({ name: 'edit', id: 'abcDEF2345' });
    expect(parseRoute('/quizzes')).toEqual({ name: 'quizzes' });
  });

  it('rejects malformed PINs and IDs', () => {
    expect(parseRoute('/join/12345').name).toBe('notFound');
    expect(parseRoute('/host/abcdef').name).toBe('notFound');
    expect(parseRoute('/edit/short').name).toBe('notFound');
    expect(parseRoute('/nope').name).toBe('notFound');
  });

  it('routes practice by quiz ID', () => {
    expect(parseRoute('/practice/vim-motions')).toEqual({ name: 'practice', packId: 'vim-motions' });
    expect(parseRoute('/practice/')).toEqual({ name: 'notFound' });
  });
});
