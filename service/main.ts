// Control Tower service: archives, deletes and marks chats read through the local OpenCode server,
// exports a chat as JSON, maps project folders to their git repository, and passes board filters
// between the open frames. Built to build/service/main.js (--node).
import { createServer, type IncomingMessage, type ServerResponse } from 'node:http';
import { spawn, type ChildProcess } from 'node:child_process';
import { readFileSync, realpathSync, statSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { dirname, isAbsolute, join, resolve } from 'node:path';
import { timingSafeEqual } from 'node:crypto';
import { createServiceHost } from '@openchamber/sdk';

const PORT = Number(process.env.OPENCHAMBER_SERVICE_PORT ?? '0');
const TOKEN = process.env.OPENCHAMBER_SERVICE_TOKEN ?? '';
const host = createServiceHost({ env: process.env });

const SESSION_ID = /^ses_[A-Za-z0-9]+$/;

// ------------------------------------------------------------------ session export

const EXPORT_LIMIT = 512 * 1024 * 1024;

/** Where an export goes: the Downloads folder when it exists, else the home folder. */
function exportFolder(): string {
  const downloads = join(homedir(), 'Downloads');
  try {
    if (statSync(downloads).isDirectory()) return downloads;
  } catch {
    /* no Downloads folder */
  }
  return homedir();
}

/** `opencode session export <id>`, written to a JSON file. */
function exportSession(sessionId: string): Promise<{ ok: true; path: string } | { ok: false; error: string }> {
  return new Promise((done) => {
    const home = homedir();
    const extraPath = [join(home, '.opencode/bin'), '/opt/homebrew/bin', '/usr/local/bin', join(home, '.local/bin')].join(':');
    let child: ChildProcess;
    try {
      child = spawn('opencode', ['session', 'export', sessionId], {
        cwd: home,
        env: { ...(process.env as Record<string, string>), PATH: `${process.env.PATH ?? ''}:${extraPath}` },
        stdio: ['ignore', 'pipe', 'pipe'],
      });
    } catch {
      done({ ok: false, error: 'opencode was not found on PATH.' });
      return;
    }
    const out: Buffer[] = [];
    let size = 0;
    let err = '';
    child.stdout?.on('data', (chunk: Buffer) => {
      size += chunk.length;
      if (size > EXPORT_LIMIT) {
        child.kill('SIGTERM');
        return;
      }
      out.push(chunk);
    });
    child.stderr?.on('data', (chunk: Buffer) => {
      if (err.length < 4000) err += chunk.toString('utf8');
    });
    child.on('error', () => done({ ok: false, error: 'opencode was not found on PATH.' }));
    child.on('close', (code) => {
      if (size > EXPORT_LIMIT) {
        done({ ok: false, error: 'The export is larger than 512 MB.' });
        return;
      }
      if (code !== 0) {
        const line = err.trim().split('\n').filter(Boolean).pop() ?? '';
        done({ ok: false, error: `opencode session export failed${line ? `: ${line}` : '.'}` });
        return;
      }
      const stamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
      const path = join(exportFolder(), `opencode-session-${sessionId}-${stamp}.json`);
      try {
        writeFileSync(path, Buffer.concat(out));
        done({ ok: true, path });
      } catch {
        done({ ok: false, error: `Could not write ${path}.` });
      }
    });
  });
}

// ------------------------------------------------------------------ OpenCode server

function opencodeRegistrationFiles(): string[] {
  const files: string[] = [];
  const xdg = String(process.env.XDG_STATE_HOME ?? '').trim();
  if (xdg) files.push(join(xdg, 'opencode', 'service.json'));
  files.push(join(homedir(), '.local', 'state', 'opencode', 'service.json'));
  return [...new Set(files)];
}

function loopbackOrigin(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  try {
    const url = new URL(raw);
    if (url.protocol !== 'http:') return null;
    const name = url.hostname;
    if (name !== '127.0.0.1' && name !== 'localhost' && name !== '[::1]') return null;
    return url.origin;
  } catch {
    return null;
  }
}

/**
 * One request to the local OpenCode server, found through its own registration file, or null when
 * no registered server answers. The password travels only in the Authorization header to that
 * loopback address; it never reaches the frames and is never logged.
 */
async function opencodeRequest(method: string, path: string, body?: unknown): Promise<{ status: number; body: any } | null> {
  for (const file of opencodeRegistrationFiles()) {
    try {
      const saved = readIfThere(file);
      if (saved === null) continue;
      const registration = JSON.parse(saved) as { url?: unknown; password?: unknown };
      const origin = loopbackOrigin(registration.url);
      if (!origin) continue;
      const headers: Record<string, string> = { Accept: 'application/json' };
      if (typeof registration.password === 'string' && registration.password) {
        headers.Authorization = 'Basic ' + Buffer.from(`opencode:${registration.password}`).toString('base64');
      }
      if (body !== undefined) headers['Content-Type'] = 'application/json';
      const res = await fetch(`${origin}${path}`, {
        method,
        headers,
        ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
        signal: AbortSignal.timeout(8000),
      });
      const text = await res.text();
      let parsed: unknown = null;
      try {
        parsed = text ? JSON.parse(text) : null;
      } catch {
        parsed = null;
      }
      return { status: res.status, body: parsed };
    } catch {
      /* try the next registration file */
    }
  }
  return null;
}

/** Archive or delete a chat through OpenCode's session API, as OpenChamber's sidebar does. */
function sessionAction(action: 'archive' | 'delete', sessionId: string): Promise<{ status: number; body: any } | null> {
  const path = `/api/session/${encodeURIComponent(sessionId)}`;
  return action === 'archive' ? opencodeRequest('PATCH', path, { archived: true }) : opencodeRequest('DELETE', path);
}

/** Mark a chat read the way OpenChamber does: record a view at the chat's last idle time. */
async function markChatRead(sessionId: string): Promise<boolean> {
  const path = `/api/session/${encodeURIComponent(sessionId)}`;
  const got = await opencodeRequest('GET', path);
  if (!got || got.status < 200 || got.status >= 300) return false;
  const time = (got.body?.data ?? got.body)?.time as { idle?: unknown; viewed?: unknown } | undefined;
  const idle = typeof time?.idle === 'number' ? time.idle : null;
  if (idle === null) return true;
  if (typeof time?.viewed === 'number' && time.viewed >= idle) return true;
  const viewed = await opencodeRequest('POST', `${path}/view`, { idle });
  return !!viewed && viewed.status >= 200 && viewed.status < 300;
}

// ------------------------------------------------------------------ transcript search

// OpenChamber's own message index, the one its sidebar search reads. It is not part of the
// extension SDK: the desktop app serves it on loopback at the port it records in its settings. When
// the port, the route or the answer's shape changes, search falls back to titles in the frames.
const SEARCH_LIMIT = 100;

function openchamberOrigin(): string | null {
  const port =
    (process.env.OPENCHAMBER_DESKTOP_PORT ?? '').trim() ||
    (() => {
      try {
        const settings = JSON.parse(readFileSync(join(homedir(), '.config', 'openchamber', 'settings.json'), 'utf8')) as { desktopLocalPort?: unknown };
        return String(settings.desktopLocalPort ?? '');
      } catch {
        return '';
      }
    })();
  return /^\d{2,5}$/.test(port) ? `http://127.0.0.1:${port}` : null;
}

type SearchHit = { sessionId: string; snippet: string; matchCount: number };

/** The chats whose transcript matches, at most one hit per chat, archived chats left out. */
async function searchTranscripts(query: string): Promise<{ available: boolean; hits: SearchHit[] }> {
  const origin = openchamberOrigin();
  if (!origin) return { available: false, hits: [] };
  try {
    const params = new URLSearchParams({ q: query, lifecycle: 'active', limit: String(SEARCH_LIMIT) });
    const res = await fetch(`${origin}/api/openchamber/message-search/sessions?${params}`, { signal: AbortSignal.timeout(8000) });
    if (!res.ok) return { available: false, hits: [] };
    const body = (await res.json()) as { status?: unknown; hits?: unknown };
    if (body.status === 'query-too-short') return { available: true, hits: [] };
    if (body.status !== 'ok' || !Array.isArray(body.hits)) return { available: false, hits: [] };
    const hits: SearchHit[] = [];
    for (const raw of body.hits as Array<Record<string, unknown>>) {
      if (typeof raw.sessionId !== 'string' || !SESSION_ID.test(raw.sessionId)) continue;
      // The index marks each match with U+E000 … U+E001; the card shows plain text.
      const snippet =
        typeof raw.snippet === 'string'
          ? raw.snippet
              .replace(/[\uE000\uE001]/g, '')
              .replace(/\s+/g, ' ')
              .trim()
              .slice(0, 300)
          : '';
      hits.push({ sessionId: raw.sessionId, snippet, matchCount: typeof raw.matchCount === 'number' ? raw.matchCount : 1 });
    }
    return { available: true, hits };
  } catch {
    return { available: false, hits: [] };
  }
}

// ------------------------------------------------------------------ project repositories

// The git common folder of each OpenChamber project folder, so linked worktrees of one repository
// share a filter entry and a colour. Each folder is read from disk at most once per PROJECT_TTL_MS.
const PROJECT_TTL_MS = 10 * 60 * 1000;
const projectCache = new Map<string, { at: number; commonDir: string | null }>();

/** The text of a file, or null when it is not there. Reading once, with no check first, leaves no
 *  gap in which the file can change between the check and the read. */
function readIfThere(path: string): string | null {
  try {
    return readFileSync(path, 'utf8');
  } catch {
    return null;
  }
}

function readCommonDir(directory: string): string | null {
  let top = resolve(directory);
  for (;;) {
    const dotGit = join(top, '.git');
    // Read `.git` once, with no check first. A folder answers EISDIR; nothing there answers ENOENT.
    let text: string | null = null;
    try {
      text = readFileSync(dotGit, 'utf8');
    } catch (error) {
      const code = (error as NodeJS.ErrnoException).code;
      if (code === 'EISDIR') {
        try {
          return realpathSync(dotGit);
        } catch {
          return null;
        }
      }
      if (code !== 'ENOENT' && code !== 'ENOTDIR') return null;
    }
    if (text !== null) {
      // A linked worktree: `.git` is a file that names its git folder, whose `commondir` names
      // the shared one.
      try {
        const line = /^gitdir:\s*(.+)$/m.exec(text)?.[1]?.trim() ?? '';
        const gitDir = isAbsolute(line) ? line : resolve(top, line);
        const common = readIfThere(join(gitDir, 'commondir'));
        return realpathSync(common === null ? gitDir : resolve(gitDir, common.trim()));
      } catch {
        return null;
      }
    }
    const up = dirname(top);
    if (up === top) return null;
    top = up;
  }
}

function projectCommonDir(directory: string, now: number): string | null {
  const hit = projectCache.get(directory);
  if (hit && now - hit.at < PROJECT_TTL_MS) return hit.commonDir;
  const commonDir = readCommonDir(directory);
  projectCache.set(directory, { at: now, commonDir });
  return commonDir;
}

// ------------------------------------------------------------------ HTTP

function send(res: ServerResponse, status: number, body: unknown): void {
  const text = JSON.stringify(body);
  res.writeHead(status, { 'content-type': 'application/json; charset=utf-8', 'content-length': Buffer.byteLength(text) });
  res.end(text);
}

function authorized(req: IncomingMessage): boolean {
  const header = req.headers.authorization ?? '';
  if (!TOKEN) return false;
  const given = Buffer.from(header);
  const expected = Buffer.from(`Bearer ${TOKEN}`);
  return given.length === expected.length && timingSafeEqual(given, expected);
}

function readBody(req: IncomingMessage, limit = 1_000_000): Promise<string> {
  return new Promise((done, reject) => {
    let size = 0;
    const chunks: Buffer[] = [];
    req.on('data', (chunk: Buffer) => {
      size += chunk.length;
      if (size > limit) {
        reject(new Error('too large'));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => done(Buffer.concat(chunks).toString('utf8')));
    req.on('error', reject);
  });
}

function json<T>(text: string): T | null {
  try {
    return JSON.parse(text) as T;
  } catch {
    return null;
  }
}

/** Chat id to update time marks from a frame, limited to well-formed ids. */
function readMarks(raw: unknown): Record<string, number> {
  const marks: Record<string, number> = {};
  if (raw && typeof raw === 'object') {
    for (const [id, at] of Object.entries(raw as Record<string, unknown>).slice(0, 500)) {
      if (SESSION_ID.test(id) && typeof at === 'number') marks[id] = at;
    }
  }
  return marks;
}

const server = createServer(async (req, res) => {
  try {
    if (!authorized(req)) {
      send(res, 401, { ok: false, error: 'unauthorized' });
      return;
    }
    const url = new URL(req.url ?? '/', 'http://127.0.0.1');
    const path = url.pathname;
    const method = req.method ?? 'GET';

    if (method === 'GET' && path === '/health') {
      send(res, 200, { ok: true });
      return;
    }

    // Chats one frame archived, deleted or marked read: every open frame shows the same.
    if (method === 'POST' && (path === '/archived-marks' || path === '/read-marks')) {
      const doc = json<{ marks?: unknown }>(await readBody(req));
      void host.emit(path.slice(1), { marks: readMarks(doc?.marks) }).catch(() => {});
      send(res, 200, { ok: true });
      return;
    }

    // The board's filters: every open frame follows the one that changed them.
    if (method === 'POST' && path === '/repo-filter') {
      const doc = json<{ value?: unknown }>(await readBody(req));
      void host.emit('repo-filter', { value: typeof doc?.value === 'string' ? doc.value.slice(0, 500) : '' }).catch(() => {});
      send(res, 200, { ok: true });
      return;
    }
    if (method === 'POST' && (path === '/older-chats' || path === '/unread-only')) {
      const doc = json<{ on?: unknown }>(await readBody(req));
      void host.emit(path.slice(1), { on: doc?.on === true }).catch(() => {});
      send(res, 200, { ok: true });
      return;
    }

    if (method === 'GET' && path === '/search') {
      const query = (url.searchParams.get('q') ?? '').trim().slice(0, 200);
      send(res, 200, { ok: true, query, ...(query ? await searchTranscripts(query) : { available: true, hits: [] }) });
      return;
    }

    if (method === 'POST' && path === '/export-session') {
      const doc = json<{ sessionId?: unknown }>(await readBody(req));
      const sessionId = typeof doc?.sessionId === 'string' ? doc.sessionId : '';
      if (!SESSION_ID.test(sessionId)) {
        send(res, 400, { ok: false, error: 'Not a session id.' });
        return;
      }
      const result = await exportSession(sessionId);
      send(res, result.ok ? 200 : 502, result);
      return;
    }

    if (method === 'POST' && path === '/project-repos') {
      const doc = json<{ directories?: unknown }>(await readBody(req));
      const directories = Array.isArray(doc?.directories)
        ? doc.directories.filter((d): d is string => typeof d === 'string' && isAbsolute(d)).slice(0, 200)
        : [];
      const now = Date.now();
      send(res, 200, { ok: true, projects: directories.map((directory) => ({ directory, commonDir: projectCommonDir(directory, now) })) });
      return;
    }

    // Mark chats read, as opening them in OpenChamber does.
    if (method === 'POST' && path === '/chat/read') {
      const doc = json<{ sessionIds?: unknown }>(await readBody(req));
      const ids = Array.isArray(doc?.sessionIds)
        ? doc.sessionIds.filter((id): id is string => typeof id === 'string' && SESSION_ID.test(id)).slice(0, 500)
        : [];
      if (!ids.length) {
        send(res, 400, { ok: false, message: 'No chat ids.' });
        return;
      }
      let read = 0;
      for (const id of ids) if (await markChatRead(id)) read++;
      send(res, 200, { ok: true, read, failed: ids.length - read });
      return;
    }

    // Rename a chat through OpenCode's session API.
    if (method === 'POST' && path === '/chat/rename') {
      const doc = json<{ sessionId?: unknown; title?: unknown }>(await readBody(req));
      const sessionId = typeof doc?.sessionId === 'string' ? doc.sessionId : '';
      const title = typeof doc?.title === 'string' ? doc.title.trim() : '';
      if (!SESSION_ID.test(sessionId)) {
        send(res, 400, { ok: false, message: 'Not a chat id.' });
        return;
      }
      if (!title) {
        send(res, 400, { ok: false, message: 'Type a title for the chat.' });
        return;
      }
      const reply = await opencodeRequest('PATCH', `/api/session/${encodeURIComponent(sessionId)}`, { title });
      if (!reply) {
        send(res, 503, { ok: false, message: 'OpenCode is not reachable. Check that it is running, then try again.' });
        return;
      }
      if (reply.status === 404) {
        send(res, 404, { ok: false, message: 'The chat is not in OpenCode anymore.' });
        return;
      }
      if (reply.status < 200 || reply.status >= 300) {
        send(res, 502, { ok: false, message: `OpenCode answered ${reply.status}.` });
        return;
      }
      send(res, 200, { ok: true, title });
      return;
    }

    // Archive or delete a chat like OpenChamber's sidebar does.
    if (method === 'POST' && (path === '/chat/archive' || path === '/chat/delete')) {
      const doc = json<{ sessionId?: unknown }>(await readBody(req));
      const sessionId = typeof doc?.sessionId === 'string' ? doc.sessionId : '';
      if (!SESSION_ID.test(sessionId)) {
        send(res, 400, { ok: false, message: 'Not a chat id.' });
        return;
      }
      const action = path === '/chat/delete' ? 'delete' : 'archive';
      const reply = await sessionAction(action, sessionId);
      if (!reply) {
        send(res, 503, { ok: false, message: 'OpenCode is not reachable. Check that it is running, then try again.' });
        return;
      }
      // A chat someone already deleted is off the board too.
      if (reply.status === 404) {
        send(res, 200, { ok: true, action, gone: true });
        return;
      }
      if (reply.status < 200 || reply.status >= 300) {
        send(res, 502, { ok: false, message: `OpenCode answered ${reply.status}.` });
        return;
      }
      send(res, 200, { ok: true, action });
      return;
    }

    send(res, 404, { ok: false, error: 'not found' });
  } catch (error) {
    try {
      send(res, 500, { ok: false, error: error instanceof Error ? error.message : 'failed' });
    } catch {
      /* socket gone */
    }
  }
});

server.listen(PORT, '127.0.0.1');
