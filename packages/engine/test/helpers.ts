import type { Quiz } from '../src';

export function sampleQuiz(count = 3, seconds = 20): Quiz {
  return {
    title: 'Sample',
    questions: Array.from({ length: count }, (_, i) =>
      i % 2 === 1
        ? { kind: 'truefalse' as const, text: `Statement ${i + 1}`, options: ['True', 'False'], correct: 0, seconds }
        : { kind: 'choice' as const, text: `Question ${i + 1}`, options: ['A', 'B', 'C', 'D'], correct: 2, seconds },
    ),
  };
}

/** Small deterministic PRNG (mulberry32) so simulations are repeatable. */
export function seeded(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
