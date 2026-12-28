// Runs the built Control Tower service against a fake OpenChamber callback, a fake OpenCode server
// and a fake `opencode` binary.
import { afterAll, beforeAll, describe, expect, test } from 'bun:test';
import { spawn, type ChildProcess } from 'node:child_process';
import { chmodSync, existsSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createServer } from 'node:net';

const root = join(import.meta.dir, '..');
const serviceFile = join(root, 'build/service/main.js');
const TOKEN = 'test-token-' + Math.random().toString(36).slice(2);
const PASSWORD = 'pw-' + Math.random().toString(36).slice(2);

let callback: ReturnType<typeof Bun.serve>;
let opencode: ReturnType<typeof Bun.serve>;
let index: ReturnType<typeof Bun.serve>;
const indexCalls: URLSearchParams[] = [];
let child: ChildProcess;
let base = '';
let dir = '';
const hostCalls: Array<{ method: string; input: any }> = [];
const opencodeCalls: Array<{ method: string; path: string; body: any; auth: string | null }> = [];

function freePort(): Promise<number> {
  return new Promise((resolve) => {
    const srv = createServer();
    srv.listen(0, '127.0.0.1', () => {
      const port = (srv.address() as { port: number }).port;
      srv.close(() => resolve(port));
    });
  });
}

async function api(method: string, path: string, body?: unknown, auth = true): Promise<{ status: number; body: any }> {
  const res = await fetch(base + path, {
    method,
    headers: { ...(auth ? { authorization: `Bearer ${TOKEN}` } : {}), ...(body !== undefined ? { 'content-type': 'application/json' } : {}) },
    ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
  });
  return { status: res.status, body: await res.json() };
}

beforeAll(async () => {
  if (!existsSync(serviceFile)) throw new Error('build/service/main.js is missing: run bun run build first');
  dir = mkdtempSync(join(tmpdir(), 'control-tower-'));
  callback = Bun.serve({
    port: 0,
    hostname: '127.0.0.1',
    async fetch(req) {
      const body = (await req.json()) as { method: string; input: any };
      hostCalls.push(body);
      if (body.method === 'panels.emit') return Response.json({ result: { delivered: true } });
      return Response.json({ error: { code: 'BAD_METHOD', message: body.method } }, { status: 400 });
    },
  });
  opencode = Bun.serve({
    port: 0,
    hostname: '127.0.0.1',
    async fetch(req) {
      const url = new URL(req.url);
      const text = req.method === 'PATCH' || req.method === 'POST' ? await req.text() : '';
      let body: unknown = null;
      try {
        body = text ? JSON.parse(text) : null;
      } catch {
        body = null;
      }
      opencodeCalls.push({ method: req.method, path: url.pathname, body, auth: req.headers.get('authorization') });
      if (url.pathname === '/api/session/ses_gone') return Response.json({ error: 'not found' }, { status: 404 });
      if (req.method === 'GET' && url.pathname === '/api/session/ses_unread')
        return Response.json({ data: { id: 'ses_unread', time: { idle: 200, viewed: 100 } } });
      if (req.method === 'GET' && url.pathname === '/api/session/ses_seen')
        return Response.json({ data: { id: 'ses_seen', time: { idle: 200, viewed: 200 } } });
      return Response.json({ data: { id: url.pathname.split('/')[3] } });
    },
  });
  // A stand-in for OpenChamber's message index; the query picks the answer.
  index = Bun.serve({
    port: 0,
    hostname: '127.0.0.1',
    fetch(req) {
      const url = new URL(req.url);
      if (url.pathname !== '/api/openchamber/message-search/sessions') return new Response('no', { status: 404 });
      indexCalls.push(url.searchParams);
      const q = url.searchParams.get('q');
      if (q === 'down') return new Response('busy', { status: 503 });
      if (q === 'ab') return Response.json({ status: 'query-too-short' });
      return Response.json({
        status: 'ok',
        hits: [
          { sessionId: 'ses_hit1', snippet: 'the \uE000login\uE001  page', matchCount: 3 },
          { sessionId: '../x', snippet: 'bad id', matchCount: 1 },
        ],
        next: null,
      });
    },
  });
  mkdirSync(join(dir, '.local', 'state', 'opencode'), { recursive: true });
  writeFileSync(
    join(dir, '.local', 'state', 'opencode', 'service.json'),
    JSON.stringify({ url: `http://127.0.0.1:${opencode.port}`, password: PASSWORD, pid: process.pid }),
  );
  // A stand-in for `opencode session export <id>`: prints the session id it was given.
  mkdirSync(join(dir, 'bin'), { recursive: true });
  writeFileSync(join(dir, 'bin', 'opencode'), `#!/bin/sh\n[ "$1 $2" = "session export" ] || exit 2\nprintf '{"info":{"id":"%s"},"messages":[]}' "$3"\n`);
  chmodSync(join(dir, 'bin', 'opencode'), 0o755);

  const port = await freePort();
  base = `http://127.0.0.1:${port}`;
  child = spawn(process.execPath, [serviceFile], {
    env: {
      PATH: `${join(dir, 'bin')}:${process.env.PATH ?? ''}`,
      HOME: dir,
      OPENCHAMBER_SERVICE_PORT: String(port),
      OPENCHAMBER_SERVICE_TOKEN: TOKEN,
      OPENCHAMBER_SERVICE_DATA_DIR: join(dir, 'data'),
      OPENCHAMBER_HOST_CALLBACK_URL: `http://127.0.0.1:${callback.port}`,
      OPENCHAMBER_DESKTOP_PORT: String(index.port),
    },
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  for (let i = 0; i < 100; i++) {
    try {
      if ((await api('GET', '/health')).status === 200) break;
    } catch {
      /* not yet */
    }
    await new Promise((r) => setTimeout(r, 50));
  }
});

afterAll(() => {
  child?.kill('SIGTERM');
  callback?.stop(true);
  opencode?.stop(true);
  index?.stop(true);
  if (dir) rmSync(dir, { recursive: true, force: true });
});

describe('Control Tower service', () => {
  test.each([
    ['GET', '/health'],
    ['POST', '/chat/archive'],
    ['POST', '/chat/rename'],
    ['POST', '/export-session'],
  ] as const)('%s %s needs the service token', async (method, path) => {
    expect((await api(method, path, method === 'POST' ? {} : undefined, false)).status).toBe(401);
  });

  test('health answers, and an unknown route is not found', async () => {
    expect((await api('GET', '/health')).body).toEqual({ ok: true });
    expect((await api('GET', '/snapshot')).status).toBe(404);
  });

  test('Export JSON writes opencode session export to a file, and refuses what is not a session id', async () => {
    const res = await api('POST', '/export-session', { sessionId: 'ses_abc123' });
    expect(res.status).toBe(200);
    expect(res.body.path.startsWith(join(dir, 'opencode-session-ses_abc123-'))).toBe(true);
    expect(JSON.parse(readFileSync(res.body.path, 'utf8'))).toEqual({ info: { id: 'ses_abc123' }, messages: [] });
    expect((await api('POST', '/export-session', { sessionId: '--help' })).status).toBe(400);
  });

  test('project folders map to their git common folder, linked worktrees included', async () => {
    const projects = join(dir, 'projects');
    const main = join(projects, 'main');
    const plain = join(projects, 'plain');
    const linked = join(projects, 'linked');
    mkdirSync(join(main, '.git', 'worktrees', 'linked'), { recursive: true });
    mkdirSync(join(main, 'src'), { recursive: true });
    mkdirSync(join(plain, '.git'), { recursive: true });
    mkdirSync(linked, { recursive: true });
    writeFileSync(join(linked, '.git'), `gitdir: ${join(main, '.git', 'worktrees', 'linked')}\n`);
    writeFileSync(join(main, '.git', 'worktrees', 'linked', 'commondir'), '../..\n');
    const res = await api('POST', '/project-repos', { directories: [join(main, 'src'), plain, linked, join(projects, 'none'), 'relative'] });
    const common = realpathSync(join(main, '.git'));
    expect(res.body.projects).toEqual([
      { directory: join(main, 'src'), commonDir: common },
      { directory: plain, commonDir: realpathSync(join(plain, '.git')) },
      { directory: linked, commonDir: common },
      { directory: join(projects, 'none'), commonDir: null },
    ]);
  });

  test.each([
    ['archive', 'PATCH', { archived: true }],
    ['delete', 'DELETE', null],
  ] as const)('%s goes to the OpenCode session API with its password', async (action, method, body) => {
    const reply = await api('POST', `/chat/${action}`, { sessionId: 'ses_chat1' });
    expect(reply).toEqual({ status: 200, body: { ok: true, action } });
    const call = opencodeCalls.findLast((c) => c.method === method && c.path === '/api/session/ses_chat1');
    expect(call?.body).toEqual(body);
    expect(call?.auth).toBe('Basic ' + Buffer.from(`opencode:${PASSWORD}`).toString('base64'));
  });

  test.each([
    ['a chat already gone leaves the board', { sessionId: 'ses_gone' }, 200, { ok: true, action: 'archive', gone: true }],
    ['a bad id is refused', { sessionId: '../x' }, 400, { ok: false, message: 'Not a chat id.' }],
  ] as const)('%s', async (_name, input, status, body) => {
    expect(await api('POST', '/chat/archive', input)).toEqual({ status, body });
  });

  test('a chat rename trims the title and writes it through the same session API', async () => {
    const renamed = await api('POST', '/chat/rename', { sessionId: 'ses_chat1', title: '  New title  ' });
    expect(renamed).toEqual({ status: 200, body: { ok: true, title: 'New title' } });
    const call = opencodeCalls.findLast((c) => c.method === 'PATCH' && c.path === '/api/session/ses_chat1' && c.body?.title);
    expect(call?.body).toEqual({ title: 'New title' });
    expect(await api('POST', '/chat/rename', { sessionId: 'ses_chat1', title: '   ' })).toEqual({
      status: 400,
      body: { ok: false, message: 'Type a title for the chat.' },
    });
    expect((await api('POST', '/chat/rename', { sessionId: '../x', title: 'x' })).status).toBe(400);
    expect((await api('POST', '/chat/rename', { sessionId: 'ses_gone', title: 'x' })).status).toBe(404);
  });

  test('mark read records a view at the last idle time, only for a chat with an unseen turn', async () => {
    const reply = await api('POST', '/chat/read', { sessionIds: ['ses_unread', 'ses_seen'] });
    expect(reply.body).toEqual({ ok: true, read: 2, failed: 0 });
    expect(opencodeCalls.filter((c) => c.method === 'POST' && c.path.endsWith('/view')).map((c) => [c.path, c.body])).toEqual([
      ['/api/session/ses_unread/view', { idle: 200 }],
    ]);
    expect((await api('POST', '/chat/read', { sessionIds: ['../x'] })).status).toBe(400);
  });

  test.each([
    ['/read-marks', { marks: { ses_a: 5, bad: 6 } }, 'read-marks', { marks: { ses_a: 5 } }],
    ['/archived-marks', { marks: { ses_b: 7 } }, 'archived-marks', { marks: { ses_b: 7 } }],
    ['/repo-filter', { value: '/repos/a/.git' }, 'repo-filter', { value: '/repos/a/.git' }],
    ['/older-chats', { on: true }, 'older-chats', { on: true }],
    ['/unread-only', { on: 'yes' }, 'unread-only', { on: false }],
  ] as const)('%s passes to every open frame', async (path, input, topic, data) => {
    expect((await api('POST', path, input)).body).toEqual({ ok: true });
    // The service answers first and emits after, so look for the emit until it arrives.
    const sent = () => hostCalls.some((c) => c.method === 'panels.emit' && c.input?.topic === topic && Bun.deepEquals(c.input?.data, data));
    for (let i = 0; i < 100 && !sent(); i++) await new Promise((r) => setTimeout(r, 20));
    expect(sent()).toBe(true);
  });

  test.each([
    [
      'matches come from active chats, with plain snippets and bad ids dropped',
      'login',
      { available: true, hits: [{ sessionId: 'ses_hit1', snippet: 'the login page', matchCount: 3 }] },
    ],
    ['a query the index finds too short has no hits', 'ab', { available: true, hits: [] }],
    ['an index that does not answer is unavailable', 'down', { available: false, hits: [] }],
    ['an empty query asks nothing', '', { available: true, hits: [] }],
  ] as const)('transcript search: %s', async (_name, q, want) => {
    const before = indexCalls.length;
    expect((await api('GET', `/search?q=${encodeURIComponent(q)}`)).body).toEqual({ ok: true, query: q, ...want });
    const asked = indexCalls.slice(before);
    expect(asked.length).toBe(q ? 1 : 0);
    if (q) expect([asked[0]!.get('lifecycle'), asked[0]!.get('limit')]).toEqual(['active', '100']);
  });
});
