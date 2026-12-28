# Instructions for agents

This repository holds Control Tower, an OpenChamber extension: a live board of every OpenChamber chat. The
[README](README.md) is for people who install it. [docs/development.md](docs/development.md) explains how it works,
what it needs and how to release it. Read the parts that your change touches before you write code.

## How work is done

- Keep a commit to one change. Do not mix unrelated changes in one commit.
- Commit as `Rafael Belliard <me@rafael.do>`. The repository's git config sets it; do not change it.
- Stage only the files of your change. Do not use `git add -A` when another session may have left changes in the
  working tree; check `git status` first.
- Do not push, tag or rewrite history unless the owner asks. A pushed `v*` tag publishes a release.
- Never weaken a test or a check to make it pass. If a check is wrong, say so and leave it failing.

## Commit messages

Write the subject as `type(scope): summary`, as in [Conventional Commits](https://www.conventionalcommits.org).

- The type is `feat`, `fix`, `docs`, `test`, `refactor`, `perf`, `ci`, `build` or `chore`.
- The scope is the main area: `board`, `search`, `card-menu`, `service`, `kit`, `panel` or `manifest`. Leave out the
  scope only when no single area fits.
- Write the summary in lowercase and in the imperative mood. Do not end it with a period.
- Examples: `feat(search): search chat transcripts through openchamber's message index`,
  `fix(board): draw moves only for cards the filters show`.
- Add a body when the reason is not clear from the subject. Say why, not what.

## Code

- TypeScript, run with Bun. The frames (`src/shared/`, `ui/`) run in OpenChamber's sandboxed page; the service
  (`service/`) runs in Node with the user's access. Keep secrets, such as the OpenCode server password, in the
  service. Never send them to the frames and never log them.
- Keep logic that has no DOM or host in pure modules (`model.ts`, `transitions.ts`, `card-menu.ts`) so tests can
  cover it.
- Prefer what the OpenChamber SDK offers. When the extension uses something outside the SDK, such as OpenChamber's
  message index, say so in `docs/development.md` and fall back gracefully when it does not answer.
- Add a dependency only when it removes real work.

## Checks

- Run `bun run check` before every commit: oxlint, the oxfmt check, typecheck, build, tests and
  `openchamber-guest-check`. Run `bun run format` to fix formatting. Do not turn off a lint rule to pass; fix the code.
- Commit the built files (`ui/*/main.js`, `build/service/main.js`) with their sources. OpenChamber loads them as
  they are.

## Tests

- Tests check behaviour, never the words of a doc.
- A new case is a table row (`test.each`), not a new test, when a table for that behaviour exists.
- No test sleeps or waits for a real deadline. Wait for a condition, with a bound.
- Test data is synthetic.

## Docs

- Follow [ASD-STE100](https://www.asd-ste100.org) as a guide: plain words, short sentences, active voice. Use the
  same word for the same thing.
- Describe the extension as it is. Keep history in commit messages.
- Update the README or `docs/development.md` in the same commit as a change it describes. Keep the README to a
  title, one lead paragraph, the install URL and screenshots with short captions.
