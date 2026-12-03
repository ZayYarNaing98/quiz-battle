# Vim Quiz

Free, open source quizzes on Vim and Linux at [quiz.zayarnaing.com](https://quiz.zayarnaing.com). Pick a quiz and play: no sign-up, no timer, and the answer after each question. Anyone can also make a quiz and share its link.

Design: [`docs/design.md`](docs/design.md)

- `packages/engine`: the quiz format and its validation, shared by the Worker and the client.
- `apps/worker`: Cloudflare Worker. Serves the client and the quiz API. Saved quizzes are in D1.
- `apps/web`: React + Vite + Tailwind client with the quizzes and the editor.

## Vim TypeTutor

Vim Quiz works together with [Vim TypeTutor](https://vim.zayarnaing.com) ([vim007](https://github.com/ZayYarNaing98/vim007)). Most built-in Vim questions name the lesson that teaches them (`learn('<lesson slug>', …)` in `packs.ts`), so a wrong answer links to it. Finishing a lesson there links back to `/practice/<id>`, so changing a quiz's ID breaks those links.

## Contribute

New questions and corrections are welcome: see [CONTRIBUTING.md](CONTRIBUTING.md).

## Develop

```sh
npm install
npm run dev        # builds the client, applies D1 migrations locally, serves everything on http://localhost:8787
```

For hot reload of the client, run the Worker and Vite separately:

```sh
npm run migrate:local -w @quiz/worker
npm run dev -w @quiz/worker   # Terminal 1: API on :8787
npm run dev:web               # Terminal 2: client on :5173, proxies /api to :8787
```

| Page | What it is |
| --- | --- |
| `/practice/<id>` | A built-in quiz from `apps/web/src/packs.ts` |
| `/quiz/<id>` | A quiz someone made, public to anyone with the link |
| `/create`, `/edit/<id>` | The editor |

`packs.ts` has 60 Vim questions that follow the lessons of Vim TypeTutor, 60 on Linux, and 20 on history and the web. They also fill the editor's question library. Text between backticks is shown as code. The 3D scene in `apps/web/src/scene` loads three.js only on the home page.

## Test

```sh
npm test           # builds the client, then engine, worker and web tests
npm run typecheck
```

The Worker tests run inside the Workers runtime against a local D1 database.

## Deploy

### 1. Create the D1 database (once)

```sh
cd apps/worker
npx wrangler login
npx wrangler d1 create quiz-battle   # prints the database_id
```

The Worker and its database keep the project's first name, `quiz-battle`: renaming a deployed Worker creates a second one.

To run your own copy, change `routes` in `apps/worker/wrangler.jsonc` to your domain. Put the database ID in `apps/worker/wrangler.jsonc` as `database_id`. The tables are created by the migrations in step 2.

### 2. Deploy the Worker

```sh
npm run deploy       # builds the client, applies D1 migrations remotely, wrangler deploy
```

The app is served at `https://quiz.zayarnaing.com` (a Workers custom domain; Cloudflare creates the DNS record and certificate on deploy). `workers_dev` is off, so the custom domain is the only entry point.

### Continuous deployment

`.github/workflows/deploy.yml` typechecks and tests every push and pull request. Pushing a `production-*` tag (or running the workflow by hand) also deploys. Add the repository secrets `CLOUDFLARE_API_TOKEN` (Workers Scripts Edit, D1 Edit, and Workers Routes Edit on the zone) and `CLOUDFLARE_ACCOUNT_ID`, and a `production` environment.

## Limits

| Limit | Value |
| --- | --- |
| Questions per quiz | 1–50 |
| Quiz creation | 30 per minute per IP |

## License

[MIT](LICENSE)
