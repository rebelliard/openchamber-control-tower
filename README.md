# Control Tower

Every OpenChamber chat on one board: what needs you, what failed, what is working and what is done.

![The Control Tower board, with chats from several projects in the Needs you, Failed, Working and Done columns](https://raw.githubusercontent.com/rebelliard/openchamber-control-tower/main/docs/images/board.jpg)

## Install

In OpenChamber, open **Settings → Extensions → Add** and paste:

```text
https://github.com/rebelliard/openchamber-control-tower.git#release
```

Paste it as it is, with nothing after `release`. OpenChamber offers an update when a new version is out. Requires
OpenChamber 2.12.0 or newer.

## What it does

- **One board for every chat**, in every project: **Needs you**, **Failed**, **Working** and **Done**. A chat stays in
  Working while its subagents work.
- **Just arrived**: a chat that changes column lands on a shelf at the top, and a short-lived marker shows where it
  left. Hover over either to see the path.
- **Search** chat titles, projects and what was said in the chats.
- **Filter** by unread chats, by project, or include idle chats older than a week.
- **Act from the card**: click to open the chat. Right-click to rename, export as JSON, copy the session ID, archive
  or delete. Each column can archive or mark all its chats read at once.
- **Rail panel**: the same cards, grouped by column, beside any chat.
- **Keyboard**: `j`/`k` move, `Enter` opens, `/` searches, `1`–`4` jump to a column.

![A chat that moved from Working to Needs you, with a line from its old place to its new one](https://raw.githubusercontent.com/rebelliard/openchamber-control-tower/main/docs/images/board-hovered.jpg)

![The Control Tower rail panel beside a chat, with the cards grouped by column](https://raw.githubusercontent.com/rebelliard/openchamber-control-tower/main/docs/images/panel.jpg)

Everything stays on your computer: the extension talks only to OpenChamber and the local OpenCode server.

## More

- [Development, release and how it works](https://github.com/rebelliard/openchamber-control-tower/blob/main/docs/development.md)
- [Security policy](https://github.com/rebelliard/openchamber-control-tower/blob/main/SECURITY.md)
- [MIT license](LICENSE). Icons: Remixicon, see [kit/icons/NOTICE.md](kit/icons/NOTICE.md).
