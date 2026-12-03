# Vim Quiz

## 1. Project overview

Build a live multiplayer quiz about Vim and Linux. A host creates a quiz, opens a room and shows it on a big screen. Players join from their phones with a 6-digit PIN, answer each question against a countdown, and watch a live leaderboard between questions. The fastest correct answers score the most.

The app runs at `quiz.zayarnaing.com` on Cloudflare’s Free plan. Each room is a Durable Object holding the game state and WebSocket connections, and saved quizzes live in D1. Wrangler creates the D1 database and deploys the Worker.

## 2. Game flow

| Stage | Host screen | Player phone |
| --- | --- | --- |
| Create | Write questions in the editor, or import JSON. Save to get a quiz link. | — |
| Lobby | Large PIN, join URL and QR code, and the player list as people join. The host can remove a player, then starts the game. | Enter the PIN and a nickname, then wait. |
| Question | Question text, answer options, countdown, and how many players have answered. | Answer buttons with the option text, each with a distinct colour and shape. |
| Reveal | The correct answer and how many players chose each option. | Correct or wrong, points earned and current rank. |
| Leaderboard | Top 5 players and who moved up. The host moves to the next question. | Own score and rank. |
| Podium | Top 3, then the full results. The host can play again or end the room. | Final rank and score. |

The host controls the pace by moving from reveal to leaderboard to the next question. A question ends when its timer runs out or every connected player has answered.

## 3. Rules

- **Question types.** Multiple choice with 2–4 options and one correct answer, and true/false. Each question has a time limit of 5–60 seconds, 20 by default.
- **Scoring.** A correct answer earns 500–1,000 points, falling linearly with time taken: `round(1000 × (1 − elapsed / limit / 2))`. Wrong or missing answers earn 0. Each consecutive correct answer after the first adds a streak bonus of 100, up to 500.
- **Ties.** Players with equal scores are ranked by total answer time across correct answers, lowest first.
- **Fair timing.** The server records when each question opens and measures elapsed time when an answer arrives. Clients show a countdown but never decide the time. An answer is final once sent.
- **No early leaks.** Players receive the answer options without the correct answer. The server sends the correct answer only at reveal.
- **Players.** Up to 100 per room. Nicknames are 1–20 characters and unique within the room. Players can join between questions and start with 0 points.
- **Reconnects.** Each player gets a seat token stored on the device. Reconnecting with it restores their nickname, score and streak. A player who is disconnected when a question ends scores 0 for it.
- **Bots.** In the lobby the host can add up to 20 bots, labelled BOT on every screen. As a question opens, the server plans each bot’s answer and time from its skill: 45%, 65% or 85% accurate, and faster at higher skill. Room alarms play the answers when due. Once every connected person has answered, the remaining planned answers count straight away. If the host ends a question early, bots that had not answered score 0.
- **Room lifetime.** A room closes 2 hours after its last activity, and its PIN becomes free again.

## 4. Quizzes and storage

Version 1 has no accounts. Saving a quiz returns a public ID and a secret edit key. The browser keeps the edit key in local storage, and the editor shows an edit link so the host can continue on another device. Anyone with the public ID can host the quiz, and only the edit key can change or delete it.

| Limit | Value |
| --- | --- |
| Questions per quiz | 1–50 |
| Question text | 200 characters |
| Answer option | 80 characters |
| Quiz title | 80 characters |

The room copies the quiz when the game starts, so editing a quiz never changes a game in progress. Quizzes can also be exported and imported as JSON.

## 5. Architecture

```text
vim-quiz/
├── packages/engine/   pure game state machine, scoring, validation, wire protocol
├── apps/worker/       Worker: static assets, quiz API, Room Durable Object
└── apps/web/          React + Vite + Tailwind client (host and player screens)
```

| Part | Responsibility |
| --- | --- |
| Worker | Serves the client, the quiz API (`/api/quizzes`) and room creation (`/api/rooms`), and forwards each room’s WebSocket to its Durable Object. Creating quizzes and rooms is limited to 30 requests a minute per visitor IP with the Workers rate limiting binding. |
| `Room` Durable Object | One per PIN, addressed with `idFromName(pin)`. Holds the quiz copy, players, answers and scores in SQLite. Uses WebSocket hibernation so idle rooms cost nothing, and alarms for question timers and the 2-hour expiry. |
| D1 | `quizzes` table: public ID, edit key hash, title, questions as JSON, timestamps. |
| Engine package | The rules from section 3 as pure functions, shared by the Durable Object and the client so both agree on validation and the protocol. Tested without a network. |

Creating a room picks a random PIN and asks that PIN’s Durable Object to reserve it, trying another PIN if it is taken.

### Who owns what

| Owner | Manages |
| --- | --- |
| Wrangler | The D1 database (created once with `wrangler d1 create`), the Worker, its custom domain, its rate limiting binding, Durable Object migrations and D1 schema migrations. `wrangler.jsonc` sets `workers_dev: false` so the custom domain is the only entry point. |

Rate limiting lives in the Worker rather than in a zone rule because Free plan rate limiting rules can match only the URL path, not the hostname. A zone rule on `/api/*` would also throttle the zone’s other apps, which use the same paths.

[Durable Objects WebSocket hibernation](https://developers.cloudflare.com/durable-objects/best-practices/websockets/) · [Cloudflare D1](https://developers.cloudflare.com/d1/)

## 6. Practice and Vim TypeTutor

`/practice/<id>` plays a built-in quiz alone in the browser, without a room, a timer or the server. A wrong answer links to the Vim TypeTutor lesson that teaches it, there and on players’ phones after the reveal. Vim TypeTutor links back when a lesson is finished.

## 7. Out of scope for version 1

Accounts, images in questions (would need R2), typed answers, team mode and multiple correct answers.

## 8. Implementation plan

1. **Engine.** Implement the game states, scoring, streaks, ties and quiz validation with unit tests, plus a simulated game with 100 players answering at random times.
2. **Room Durable Object.** Lobby, join and reconnect, questions with server timers, reveal, leaderboard and podium over WebSockets. Test a full game with several clients, a reconnect mid-question and a timer expiring with missing answers.
3. **Quiz API and D1.** Create, read, update and delete quizzes with the edit key, enforcing the limits. Test that a wrong key cannot change a quiz.
4. **Client.** Home, editor, host screens and player screens. Check the player view on a phone-sized screen and the host view on a projector-sized one.
5. **Infrastructure and deploy.** Create the D1 database with Wrangler, deploy with Wrangler to `quiz.zayarnaing.com`, and add a GitHub Actions workflow that tests every push and deploys on a `production-*` tag.

The first version is complete when a host can create a quiz, run it on `quiz.zayarnaing.com` with players on several phones, and see the correct scores, leaderboard and podium, including a player who reconnects mid-game.
