# Vim Quiz

## 1. Overview

Public quizzes on Vim and Linux that anyone can open and play at `quiz.zayarnaing.com`. There are no accounts and no live games: each person plays at their own pace in the browser. The app runs on Cloudflare’s Free plan.

Until version 1.0.0 it was Quiz Battle, a live multiplayer game. Its rooms, PINs, timers and bots were removed; they remain in the git history.

## 2. Playing

| Step | What happens |
| --- | --- |
| Question | The question and 2–4 answers, each with its own colour and shape. There is no time limit. |
| Answer | The correct answer is shown straight away. A wrong answer to a built-in Vim question links to the Vim TypeTutor lesson that teaches it. |
| Score | The number correct, and the missed questions with their answers. |

Playing sends nothing to the server, and scores are not stored.

## 3. Quizzes

- **Built in.** `apps/web/src/packs.ts`, played at `/practice/<id>`. Vim TypeTutor links to these addresses when a lesson is finished, so their IDs must not change.
- **Made by visitors.** Saving a quiz returns a public ID and a secret edit key. Anyone with the link `/quiz/<id>` can play it, and only the edit key can change or delete it. The browser keeps the key in local storage, and the editor shows an edit link for other devices. There is no public list of these quizzes.

Questions are multiple choice with one correct answer, or true/false. Answers that differ only by case are different, because `p` and `P` are different Vim commands. Quizzes can be exported and imported as JSON.

| Limit | Value |
| --- | --- |
| Questions per quiz | 1–50 |
| Question text | 200 characters |
| Answer option | 80 characters |
| Quiz title | 80 characters |

## 4. Architecture

| Part | Responsibility |
| --- | --- |
| `apps/web` | React client: quizzes, editor and the 3D scene on the home page. |
| `apps/worker` | Serves the client and the quiz API (`/api/quizzes`). Creating quizzes is limited to 30 a minute per visitor IP with the Workers rate limiting binding. |
| `packages/engine` | The quiz format and its validation, shared by both. |
| D1 | `quizzes` table: public ID, edit key hash, title, questions as JSON, timestamps. |

Wrangler manages the Worker, its custom domain, its rate limiting binding and the D1 migrations. `wrangler.jsonc` sets `workers_dev: false` so the custom domain is the only entry point.

Rate limiting lives in the Worker rather than in a zone rule because Free plan rate limiting rules can match only the URL path, not the hostname. A zone rule on `/api/*` would also throttle the zone’s other apps, which use the same paths.

## 5. Out of scope

Live games, accounts, images in questions, typed answers and multiple correct answers.
