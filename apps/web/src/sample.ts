import type { Quiz } from '@quiz/engine';

/** A short built-in quiz so anyone can try a game without writing one. */
export const SAMPLE_QUIZ: Quiz = {
  title: 'Around the web',
  questions: [
    { kind: 'choice', text: 'What does HTTP status code 404 mean?', options: ['Server error', 'Not found', 'Redirect', 'Unauthorized'], correct: 1, seconds: 20 },
    { kind: 'truefalse', text: 'HTTPS encrypts traffic between your browser and the website.', options: ['True', 'False'], correct: 0, seconds: 15 },
    { kind: 'choice', text: 'Which language styles web pages?', options: ['HTML', 'Python', 'CSS', 'SQL'], correct: 2, seconds: 20 },
    { kind: 'choice', text: 'What does DNS turn a domain name into?', options: ['An IP address', 'A password', 'A web page', 'An email'], correct: 0, seconds: 20 },
    { kind: 'truefalse', text: 'A WebSocket keeps a connection open so the server can push messages.', options: ['True', 'False'], correct: 0, seconds: 15 },
  ],
};
