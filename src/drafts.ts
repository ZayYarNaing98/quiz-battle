import type { Question } from './quiz';

/** A question that still needs a position for its correct answer. */
export interface Draft {
  (position: number): Question;
  lesson?: string;
}

/** Multiple choice, written with the correct answer first. */
export const pick =
  (text: string, answer: string, ...wrong: string[]): Draft =>
  (position) => ({ text, options: [...wrong.slice(0, position), answer, ...wrong.slice(position)], correct: position });

export const fact =
  (text: string, isTrue: boolean): Draft =>
  () => ({ text, options: ['True', 'False'], correct: isTrue ? 0 : 1 });
