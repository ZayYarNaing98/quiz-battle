# Vim Quiz

Free, open source quizzes on Vim and Linux at [quiz.zayarnaing.com](https://quiz.zayarnaing.com). Pick a quiz and play: no sign-up, no timer, and the answer after each question. It looks and moves like Vim: `j` and `k` move the cursor line, `gg` and `G` jump to the first and last, and `Enter` picks. A mouse or a tap works too.

It is a static React and Vite app, without a server or a database.

## Vim TypeTutor

Vim Quiz works together with [Vim TypeTutor](https://vim.zayarnaing.com) ([vim007](https://github.com/ZayYarNaing98/vim007)). Most built-in Vim questions name the lesson that teaches them (`learn('<lesson slug>', …)` in `packs.ts`), so a wrong answer links to it. Each lesson also has its own five-question quiz at `/practice/lesson-<lesson slug>`: the general questions that name the lesson, plus the ones in `lessons.ts`. Vim TypeTutor links to `/practice/<id>`, so changing a quiz's ID breaks those links.

## Contribute

New questions and corrections are welcome: see [CONTRIBUTING.md](CONTRIBUTING.md). Quizzes are added by pull request; there is no editor on the site.

## Develop

```sh
npm install
npm run dev        # http://localhost:5173
npm test
npm run typecheck
```

| Place | What it is |
| --- | --- |
| `src/packs.ts` | The general quizzes: 60 Vim questions, 60 on Linux, and 20 on history and the web |
| `src/lessons.ts` | The lesson quizzes: five questions for each of the 38 Vim TypeTutor lessons |
| `src/components` | The Vim window, the quiz list and the quiz itself |
| `src/useVimKeys.ts` | The Vim keys |
| `src/index.css` | Styles, in the colours of Vim TypeTutor |

## Deploy

Pushing a `production-*` tag tests the app and deploys it to Cloudflare (`.github/workflows/deploy.yml`). It needs the repository secrets `CLOUDFLARE_API_TOKEN` and `CLOUDFLARE_ACCOUNT_ID`, and a `production` environment. `npm run deploy` does the same from your computer.

To run your own copy, change `name` and `routes` in `wrangler.jsonc`. The Worker keeps the project's first name, `quiz-battle`, because renaming a deployed Worker creates a second one.

## License

[MIT](LICENSE)
