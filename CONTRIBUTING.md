# Contributing

Thanks for helping. New questions are the easiest way to start, and corrections are just as welcome.

## Run it locally

```sh
npm install
npm run dev        # http://localhost:8787, no Cloudflare account needed
```

## Add or fix a question

The built-in quizzes are in `apps/web/src/packs.ts`. Write the correct answer first; the app moves it to a different position in each question.

```ts
pick('Which command deletes the whole current line?', '`dd`', '`dw`', '`D`', '`x`'),
fact('`42G` jumps to line 42.', true),
```

If a [Vim TypeTutor](https://vim.zayarnaing.com) lesson teaches it, wrap the question in `learn('<lesson slug>', …)`. The slug is the last part of the lesson's address.

- Try the answer in Vim started with `vim --clean`, or in a shell, before you send it.
- Check that no wrong option also works.
- Put keys and commands between backticks, so they show as code.
- Questions are at most 200 characters and answers at most 80.

## Before you open a pull request

- `npm run typecheck` and `npm test` pass.
- A change to the quiz format goes in `packages/engine`, with a test.
- Keep pull requests small and focused on one change.

## Where things go

| Change | Place |
| --- | --- |
| A question or a built-in quiz | `apps/web/src/packs.ts` |
| The quiz format and its validation | `packages/engine/src` |
| The quiz API | `apps/worker/src` |
| Screens and the editor | `apps/web/src/components` |
| The 3D scene | `apps/web/src/scene` |
| A database change | a new file in `apps/worker/migrations`; never edit an applied one |
