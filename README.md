# Control Tower

A live board of every OpenChamber chat, in a page and a rail panel. It shows what needs you, what failed, what
works and what is done, so you can manage many chats at once.

## Install

- In OpenChamber, open Settings → Extensions → Add, and give it
  `https://github.com/rebelliard/openchamber-control-tower.git#release`. OpenChamber offers an update when a newer
  version is published.
- To stay on one version, use its tag instead of `release`, for example `…openchamber-control-tower.git#v0.1.0`.
- For development, add this folder instead. OpenChamber then runs your local build.
- Requires OpenChamber 2.12.0 or newer.

## Where to find things

- **The board and the list** are on the **Control Tower page** (sidebar → Pages → Control Tower).
- **The rail panel** shows the same cards, grouped by column.
- **Clicking a card** opens its chat in OpenChamber's side panel, so the page stays in view. Older hosts open the
  chat in the main area instead.

## What it does

- **Columns**: **Needs you** (a question or permission waits), **Failed** (the last turn failed), **Working** and
  **Done**. A chat takes the strongest state of its subagents, so it stays out of Done while they work.
- **Cards** show the chat title, project · age, what the chat does now, and an **Unread** chip. Each project's
  folder icon takes its own colour from a palette of twelve. Linked worktrees of one repository share it.
- **Filters**: **Unread** shows only unread chats, the project picker shows one repository, and **Older chats** also
  shows idle chats older than a week. The page and the panel follow the same filters.
- **Search** matches a chat's title, project and reason as you type. From a word of three characters it also searches
  what was said in the chats, the way OpenChamber's own chat search does, through OpenChamber's message index. A
  chat that matches only in its transcript shows the matching passage on its card. Transcript matches include idle
  chats older than a week, but not archived chats. A match in a subagent counts for the chat that started it.
- **Archive and delete**: the archive button on a card archives the chat in OpenChamber. While Shift is held it
  turns into a red trash icon and deletes the chat. Each column can archive or delete all its chats at once, and
  mark its unread chats read.
- **Card menu**: a right-click, a long press on a phone, or the menu key or Shift+F10 on a focused card opens
  **Rename**, **Export JSON**, **Copy session ID**, **Archive** and **Delete**, in that order. **Rename** asks for
  a new chat title in OpenChamber and **Export JSON** saves the JSON file above. **Archive** and **Delete** archive
  or delete the chat, like the card's archive button.
- **JSON file** (chat menu): saves `opencode session export <chat>` in Downloads, or in the home folder when there is
  no Downloads folder, and shows the path with a copy button.
- **Just arrived**: a card that changes column lands on a shelf at the top of its new column, and a short-lived
  ghost shows where it left. Updates wait while the pointer rests on the board, so cards never move under a click.
- **Badge**: the page's sidebar entry counts the chats that need you.

### Keyboard

`j`/`k` or arrow keys move between cards, `Enter` opens the chat, `/` searches, `1`–`4` jump to a column, `Esc`
clears the search.

## Permissions

| Permission                       | Why                                                                                                                                                                       |
| -------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `sessions`                       | List every project's chats and open them.                                                                                                                                 |
| `service` (`opencode` in `exec`) | Rename, archive, delete and mark chats read through the local OpenCode server, map project folders to their repository, and run `opencode session export` for JSON files. |

Transcript search uses OpenChamber's message index, which the desktop app serves on loopback at the port in
`desktopLocalPort` of `~/.config/openchamber/settings.json`. That index is not part of the extension SDK, so a new
OpenChamber release can change it. When it does not answer, search matches titles only and the board says so.

The service finds the OpenCode server through its registration file (`~/.local/state/opencode/service.json`, or
under `XDG_STATE_HOME`). The server password stays in the service; the frames never see it.

## Settings

- **Default view on desktop**: Board or List. The phone always opens on Board.

## How it works

- `kit/`: the shared card, column, icon, status line and form styles.
- `service/main.ts`: the local service (Node, bundled to `build/service/main.js`). It talks to OpenCode's loopback
  session API, exports chats, maps folders to repositories and passes filter changes between open frames.
- `src/shared/`: the frames. `model.ts` maps chats to cards and columns (pure and unit-tested), `app.ts` renders
  and handles events, `transitions.ts` and `board-view.ts` draw the Just arrived shelf and ghosts, and
  `card-menu.ts` builds the card menu.

## Development

```bash
bun install
bun run check          # lint, format check, typecheck, build, test and openchamber-guest-check
bun run format         # format every file with oxfmt
bun run lint           # oxlint, with no warning allowed
```

Commit the built `ui/*/main.js` and `build/service/main.js` with the sources: OpenChamber loads them as they are.

### Release

1. Raise `version` in `package.json` and commit.
2. Run `bun run release`. It runs the check and tags the commit `v<version>`. It refuses a version that is not newer
   than the newest tag, because OpenChamber offers no update for it.
3. Push the commit and the tag: `git push origin HEAD v<version>`.

The [release workflow](.github/workflows/release.yml) then waits for the owner's approval in the `release`
environment. After the approval it checks the tag against `package.json` and the `release` branch, runs every check,
and adds one commit with the shipped files to the `release` branch. Last, it publishes the GitHub release with a ZIP
of the same files and a signed record of the build. Check a downloaded ZIP with
`gh attestation verify control-tower-v<version>.zip --repo rebelliard/openchamber-control-tower`. The `release` branch holds only the manifest, the pages, the bundles, the README and the icon
license. It has no source and no tests.

### Continuous integration

The [ci workflow](.github/workflows/ci.yml) runs on every pull request and every push to the default branch: lint,
format, types, the build (the committed bundles must match it), the tests and OpenChamber's package check.

## Security

Report a security problem privately, as [SECURITY.md](SECURITY.md) says. Do not open a public issue for it.

## License

[MIT](LICENSE). Icons: Remixicon, see [kit/icons/NOTICE.md](kit/icons/NOTICE.md).
