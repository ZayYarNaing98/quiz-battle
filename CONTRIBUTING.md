# Contributing

Thanks for helping. New questions are the easiest way to start, and corrections are just as welcome.

## Run it locally

```sh
npm install
npm run dev        # http://localhost:5173
```

## Add or fix a question

The built-in quizzes are in `src/packs.ts`. Write the correct answer first; the app moves it to a different position in each question.

```ts
pick('Which command deletes the whole current line?', '`dd`', '`dw`', '`D`', '`x`'),
fact('`42G` jumps to line 42.', true),
```

If a [Vim TypeTutor](https://vim.zayarnaing.com) lesson teaches it, wrap the question in `learn('<lesson slug>', …)`. The slug is the last part of the lesson's address. The question then also appears in that lesson's quiz.

Questions only for a lesson's quiz go in `src/lessons.ts`. Each lesson quiz has five questions in total, so adding one means replacing another.

- Try the answer in Vim started with `vim --clean`, or in a shell, before you send it.
- Check that no wrong option also works.
- Put keys and commands between backticks, so they show as code.
- Questions are at most 200 characters and answers at most 80.

## Before you open a pull request

- `npm run typecheck` and `npm test` pass.
- Keep pull requests small and focused on one change.

The [README](README.md#develop) lists where things are.
