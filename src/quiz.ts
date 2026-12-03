export interface Question {
  text: string;
  /** Two to four options. */
  options: string[];
  /** Index into `options`. */
  correct: number;
}

export interface Quiz {
  title: string;
  questions: Question[];
}
