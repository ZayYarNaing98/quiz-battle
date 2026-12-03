# Vim Quiz

An open source, live multiplayer quiz about Vim and Linux, for 1–100 players on Cloudflare's Free plan. A host shows the quiz on a big screen; players join from their phones with a 6-digit PIN and answer against a countdown. Faster correct answers score more.

Design: [`docs/design.md`](docs/design.md)

- `packages/engine`: pure game rules (states, scoring, streaks, ties, quiz validation), views and the wire protocol. Shared by the Worker and the client.
- `apps/worker`: Cloudflare Worker. Serves the client and the quiz API, and routes each room PIN to its own `Room` Durable Object (hibernating WebSockets, SQLite state, alarms for question timers and room expiry). Saved quizzes are in D1.
- `apps/web`: React + Vite + Tailwind client with host and player screens and the quiz editor.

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
npm run dev -w @quiz/worker   # Terminal 1: API + Durable Objects on :8787
npm run dev:web               # Terminal 2: client on :5173, proxies /api to :8787
```

Every ready-made quiz can be played alone at `/practice/<id>`. To try a live game by yourself, host one, add bots in the lobby, and choose **Play on this device too**.

The ready-made quizzes, which also fill the editor's question library, are in `apps/web/src/packs.ts`: 60 Vim questions that follow the lessons of [Vim TypeTutor](https://vim.zayarnaing.com), 60 on Linux, and 20 on history and the web. Text between backticks is shown as code. The 3D scenes are in `apps/web/src/scene` and load three.js only on the home page and the host's lobby and results screens.

## Test

```sh
npm test           # builds the client, then engine, worker and web tests
npm run typecheck
```

The engine tests include simulated 100-player games. The Worker tests run inside the Workers runtime and play full games over WebSockets, including reconnects, timer expiry and the rate limit.

## Rules

- Correct answers earn 500–1,000 points, falling linearly with time taken. Each consecutive correct answer after the first adds 100, up to 500.
- Equal scores are ranked by total time on correct answers, then by who joined first.
- The server times every answer and never sends the correct answer before the reveal.
- A question ends when its timer runs out or every connected player has answered.
- Players can join mid-game and answer from the next question. A seat token on the device restores their score after a reconnect.
- The host can add up to 20 bots in the lobby (easy, medium or hard). They are always labelled as bots, people never wait for them, and they give up their place if the room is full.
- A room closes 2 hours after its last activity.

## Deploy

### 1. Create the D1 database (once)

```sh
cd apps/worker
npx wrangler login
npx wrangler d1 create quiz-battle   # prints the database_id
```

The Worker and its database keep the project's first name, `quiz-battle`: renaming a deployed Worker creates a new one without its rooms.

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
| Players per room | 100, including up to 20 bots |
| Questions per quiz | 1–50 |
| Time per question | 5–60 seconds |
| Quiz and room creation | 30 per minute per IP |

## License

[MIT](LICENSE)
