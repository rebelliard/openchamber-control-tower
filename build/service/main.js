// service/main.ts
import { createServer } from "node:http";
import { spawn } from "node:child_process";
import { readFileSync, realpathSync, statSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { dirname, isAbsolute, join, resolve } from "node:path";
import { timingSafeEqual } from "node:crypto";
// node_modules/@openchamber/sdk/dist/scrollbar-style.js
var GUEST_SCROLLING_ATTRIBUTE = "data-oc-scrolling";
var GUEST_SCROLLBAR_CSS = `
:root {
  /* Quiet at rest like the app's own thumbs; hover gives a clear grab target. */
  --oc-scrollbar-thumb: color-mix(in srgb, var(--oc-muted, currentColor) 18%, transparent);
  --oc-scrollbar-thumb-hover: color-mix(in srgb, var(--oc-muted, currentColor) 36%, transparent);
  scrollbar-gutter: stable;
}
* {
  scrollbar-width: thin;
  scrollbar-color: transparent transparent;
}
:hover, [${GUEST_SCROLLING_ATTRIBUTE}] {
  scrollbar-color: var(--oc-scrollbar-thumb) transparent;
}
/* Chromium's standard scrollbar properties otherwise override its pseudo-elements. */
@supports selector(::-webkit-scrollbar) {
  *, :hover, [${GUEST_SCROLLING_ATTRIBUTE}] { scrollbar-width: auto; scrollbar-color: auto; }
  ::-webkit-scrollbar { width: 6px; height: 6px; background: transparent; }
  ::-webkit-scrollbar-track { background: transparent; }
  ::-webkit-scrollbar-thumb {
    background: transparent;
    border-radius: 999px;
    min-width: 24px;
    min-height: 24px;
  }
  :hover::-webkit-scrollbar-thumb, [${GUEST_SCROLLING_ATTRIBUTE}]::-webkit-scrollbar-thumb { background: var(--oc-scrollbar-thumb); }
  ::-webkit-scrollbar-thumb:hover { background: var(--oc-scrollbar-thumb-hover); }
  ::-webkit-scrollbar-corner { background: transparent; }
  ::-webkit-scrollbar-button { display: none; width: 0; height: 0; }
}
@media (forced-colors: active) {
  *, :hover, [${GUEST_SCROLLING_ATTRIBUTE}] { scrollbar-color: auto; }
  ::-webkit-scrollbar-thumb, ::-webkit-scrollbar-thumb:hover { background: CanvasText; }
}
`;
function installGuestScrollbarActivity(doc) {
  const root = doc.documentElement;
  if (root.hasAttribute("data-oc-scrollbar-activity"))
    return;
  root.setAttribute("data-oc-scrollbar-activity", "");
  const timers = new WeakMap;
  doc.addEventListener("scroll", (event) => {
    const target = event.target === doc ? root : event.target;
    if (!(target instanceof Element))
      return;
    if (!target.hasAttribute("data-oc-scrolling"))
      target.setAttribute("data-oc-scrolling", "");
    const pending = timers.get(target);
    if (pending !== undefined)
      clearTimeout(pending);
    timers.set(target, setTimeout(() => {
      timers.delete(target);
      target.removeAttribute("data-oc-scrolling");
    }, 1000));
  }, { capture: true, passive: true });
}
var GUEST_SCROLLBAR_SCRIPT = `(${installGuestScrollbarActivity.toString()})(document);`;
// node_modules/@openchamber/sdk/dist/manifest.js
var GUEST_PROVIDER_LOGO_BYTES_MAX = 1024 * 1024;
var TRACKER_URL_TOKENS = ["{id}", "{segment}", "{segments+}"];
var TRACKER_URL_TOKEN_SET = new Set(TRACKER_URL_TOKENS);
// node_modules/@openchamber/sdk/dist/session-events.js
var GUEST_SESSION_EVENT_TYPES = [
  "turn-finished",
  "turn-failed",
  "permission-asked",
  "question-asked",
  "turn-started",
  "session-created",
  "session-archived",
  "session-deleted"
];
var SESSION_EVENTS_IDLE_MS = 10 * 60000;
var EVENT_TYPES = new Set(GUEST_SESSION_EVENT_TYPES);
// node_modules/@openchamber/sdk/dist/service-host.js
var SERVICE_HOST_PATH = "/service/call";
var OPENCHAMBER_HOST_CALLBACK_URL_ENV = "OPENCHAMBER_HOST_CALLBACK_URL";
var SERVICE_HOST_TIMEOUT_MS = 30000;
var SERVICE_SCHEDULE_IDLE_MS = 10 * 60000;
var MENTIONS_IDLE_MS = 10 * 60000;
class ServiceHostError extends Error {
  code;
  status;
  constructor(message, code, status) {
    super(message);
    this.name = "ServiceHostError";
    this.code = code;
    this.status = status;
  }
}
var createServiceHost = ({ env }) => {
  const call = async (method, input) => {
    const base = env[OPENCHAMBER_HOST_CALLBACK_URL_ENV];
    const token = env.OPENCHAMBER_SERVICE_TOKEN;
    if (!base || !token)
      throw new ServiceHostError("This service was not started by OpenChamber.", "HOST_UNAVAILABLE", 0);
    let response;
    try {
      response = await fetch(`${base.replace(/\/+$/, "")}${SERVICE_HOST_PATH}`, {
        method: "POST",
        headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
        body: JSON.stringify({ method, input }),
        signal: AbortSignal.timeout(SERVICE_HOST_TIMEOUT_MS)
      });
    } catch {
      throw new ServiceHostError("OpenChamber did not answer.", "HOST_UNAVAILABLE", 0);
    }
    const body = await response.json().catch(() => null);
    if (response.ok && body?.result !== undefined)
      return body.result;
    throw new ServiceHostError(body?.error?.message ?? `OpenChamber answered HTTP ${response.status}.`, body?.error?.code ?? "HOST_UNAVAILABLE", response.status);
  };
  return {
    sessions: {
      start: (input) => call("sessions.start", input),
      send: (sessionId, prompt) => call("sessions.send", { sessionId, prompt }),
      retry: (sessionId) => call("sessions.retry", { sessionId }),
      status: (sessionId) => call("sessions.status", { sessionId }),
      lastReply: (sessionId) => call("sessions.lastReply", { sessionId }),
      stop: (sessionId) => call("sessions.stop", { sessionId }),
      answerPermission: (sessionId, requestId, answer) => call("sessions.answerPermission", { sessionId, requestId, ...answer }),
      answerForm: (sessionId, formId, values, message) => call("sessions.answerForm", { sessionId, formId, values, ...message === undefined ? {} : { message } })
    },
    setInstructions: (directory, text) => call("instructions.set", { directory, text }),
    emit: (topic, data) => call("panels.emit", { topic, data }),
    readSettings: () => call("settings.read", {}).then(({ settings }) => settings),
    readLocale: () => call("locale.read", {}).then(({ locale }) => locale),
    opencodePlugin: {
      getOptions: () => call("opencodePlugin.getOptions", {}),
      setOptions: (options, update) => {
        const input = { options };
        if (update?.unset !== undefined)
          input.unset = update.unset;
        if (update?.replace !== undefined)
          input.replace = update.replace;
        return call("opencodePlugin.setOptions", input);
      }
    },
    needsConfiguration: (message) => call("status.set", { needsConfiguration: message }),
    setMark: (target, mark) => call("marks.set", { target, mark }),
    notify: (input) => call("notifications.send", input),
    providerAccounts: {
      list: () => call("providerAccounts.list", {}).then(({ providers }) => providers),
      activate: (input) => call("providerAccounts.activate", input)
    }
  };
};
// node_modules/@openchamber/sdk/dist/file-editor.js
var patternExpressions = new Map;
// node_modules/@openchamber/sdk/dist/opencode-plugin.js
var RESERVED_OPTION_KEYS = new Set(["prototype", "constructor"]);
// node_modules/@openchamber/sdk/dist/contract.js
var GUEST_FILE_STAT_KINDS = ["file", "directory", "other", "missing"];
var GUEST_GENERATE_LATE_KEEP_MS = 60 * 60000;
var HOST_REQUEST_ERROR_CODES = [
  "HOST_UNAVAILABLE",
  "HOST_TIMEOUT",
  "HOST_REJECTED",
  "DISCONNECTED",
  "DISABLED",
  "BAD_PATH",
  "NO_INTEGRATION",
  "NO_SERVICE",
  "SERVICE_FAILED",
  "REQUEST_FAILED",
  "RESPONSE_TOO_LARGE",
  "NO_SESSION",
  "SESSION_BUSY",
  "NOT_GRANTED",
  "NO_DIRECTORY",
  "NOT_FOUND",
  "FILE_TOO_LARGE",
  "DENIED",
  "NO_MODEL",
  "MODEL_FAILED",
  "TOO_MANY_NOTIFICATIONS",
  "UNSUPPORTED"
];
var SERVICE_STATUS_VALUES = ["stopped", "starting", "ready", "failed"];
var hostRequestErrorCodeSet = new Set(HOST_REQUEST_ERROR_CODES);
var serviceStatusSet = new Set(SERVICE_STATUS_VALUES);
var fileStatKindSet = new Set(GUEST_FILE_STAT_KINDS);
var HOST_PUSH_TYPES = new Set([
  "workspace",
  "shells",
  "knowledge",
  "workflow-runs",
  "ready",
  "directory",
  "session",
  "connection",
  "settings",
  "opencode-plugin-options",
  "session-lifecycle",
  "item",
  "resolve",
  "action",
  "service-event",
  "status-control-event",
  "popover-closed",
  "file-open",
  "file-snapshot",
  "file-saved",
  "generate-late",
  "microphone-audio",
  "microphone-ended"
]);
// node_modules/@openchamber/sdk/dist/service-providers.js
var BROWSER_CONTROL_ACTIONS = [
  "browser.open",
  "browser.snapshot",
  "browser.click",
  "browser.type",
  "browser.select",
  "browser.scroll",
  "browser.back",
  "browser.forward",
  "browser.inspect",
  "browser.capture",
  "browser.resize",
  "browser.close"
];
var BROWSER_PROVIDER_IDLE_MS = 10 * 60000;
var CONTROL_ACTIONS = new Set(BROWSER_CONTROL_ACTIONS);
var SOURCE_CONTROL_PROVIDER_IDLE_MS = 10 * 60000;
var NOTIFICATIONS_PROVIDER_IDLE_MS = 10 * 60000;
var TRACKER_PROVIDER_IDLE_MS = 10 * 60000;
var QUOTA_PROVIDER_IDLE_MS = 10 * 60000;
// node_modules/@openchamber/sdk/dist/service-surface.js
var SURFACE_CONTROLLERS = ["none", "agent", "user"];
var CONTROLLERS = new Set(SURFACE_CONTROLLERS);
// service/main.ts
var PORT = Number(process.env.OPENCHAMBER_SERVICE_PORT ?? "0");
var TOKEN = process.env.OPENCHAMBER_SERVICE_TOKEN ?? "";
var host = createServiceHost({ env: process.env });
var SESSION_ID = /^ses_[A-Za-z0-9]+$/;
var EXPORT_LIMIT = 512 * 1024 * 1024;
function exportFolder() {
  const downloads = join(homedir(), "Downloads");
  try {
    if (statSync(downloads).isDirectory())
      return downloads;
  } catch {}
  return homedir();
}
function exportSession(sessionId) {
  return new Promise((done) => {
    const home = homedir();
    const extraPath = [join(home, ".opencode/bin"), "/opt/homebrew/bin", "/usr/local/bin", join(home, ".local/bin")].join(":");
    let child;
    try {
      child = spawn("opencode", ["session", "export", sessionId], {
        cwd: home,
        env: { ...process.env, PATH: `${process.env.PATH ?? ""}:${extraPath}` },
        stdio: ["ignore", "pipe", "pipe"]
      });
    } catch {
      done({ ok: false, error: "opencode was not found on PATH." });
      return;
    }
    const out = [];
    let size = 0;
    let err = "";
    child.stdout?.on("data", (chunk) => {
      size += chunk.length;
      if (size > EXPORT_LIMIT) {
        child.kill("SIGTERM");
        return;
      }
      out.push(chunk);
    });
    child.stderr?.on("data", (chunk) => {
      if (err.length < 4000)
        err += chunk.toString("utf8");
    });
    child.on("error", () => done({ ok: false, error: "opencode was not found on PATH." }));
    child.on("close", (code) => {
      if (size > EXPORT_LIMIT) {
        done({ ok: false, error: "The export is larger than 512 MB." });
        return;
      }
      if (code !== 0) {
        const line = err.trim().split(`
`).filter(Boolean).pop() ?? "";
        done({ ok: false, error: `opencode session export failed${line ? `: ${line}` : "."}` });
        return;
      }
      const stamp = new Date().toISOString().replace(/[:.]/g, "-").slice(0, 19);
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
function opencodeRegistrationFiles() {
  const files = [];
  const xdg = String(process.env.XDG_STATE_HOME ?? "").trim();
  if (xdg)
    files.push(join(xdg, "opencode", "service.json"));
  files.push(join(homedir(), ".local", "state", "opencode", "service.json"));
  return [...new Set(files)];
}
function loopbackOrigin(raw) {
  if (typeof raw !== "string")
    return null;
  try {
    const url = new URL(raw);
    if (url.protocol !== "http:")
      return null;
    const name = url.hostname;
    if (name !== "127.0.0.1" && name !== "localhost" && name !== "[::1]")
      return null;
    return url.origin;
  } catch {
    return null;
  }
}
async function opencodeRequest(method, path, body) {
  for (const file of opencodeRegistrationFiles()) {
    try {
      const saved = readIfThere(file);
      if (saved === null)
        continue;
      const registration = JSON.parse(saved);
      const origin = loopbackOrigin(registration.url);
      if (!origin)
        continue;
      const headers = { Accept: "application/json" };
      if (typeof registration.password === "string" && registration.password) {
        headers.Authorization = "Basic " + Buffer.from(`opencode:${registration.password}`).toString("base64");
      }
      if (body !== undefined)
        headers["Content-Type"] = "application/json";
      const res = await fetch(`${origin}${path}`, {
        method,
        headers,
        ...body !== undefined ? { body: JSON.stringify(body) } : {},
        signal: AbortSignal.timeout(8000)
      });
      const text = await res.text();
      let parsed = null;
      try {
        parsed = text ? JSON.parse(text) : null;
      } catch {
        parsed = null;
      }
      return { status: res.status, body: parsed };
    } catch {}
  }
  return null;
}
function sessionAction(action, sessionId) {
  const path = `/api/session/${encodeURIComponent(sessionId)}`;
  return action === "archive" ? opencodeRequest("PATCH", path, { archived: true }) : opencodeRequest("DELETE", path);
}
async function markChatRead(sessionId) {
  const path = `/api/session/${encodeURIComponent(sessionId)}`;
  const got = await opencodeRequest("GET", path);
  if (!got || got.status < 200 || got.status >= 300)
    return false;
  const time = (got.body?.data ?? got.body)?.time;
  const idle = typeof time?.idle === "number" ? time.idle : null;
  if (idle === null)
    return true;
  if (typeof time?.viewed === "number" && time.viewed >= idle)
    return true;
  const viewed = await opencodeRequest("POST", `${path}/view`, { idle });
  return !!viewed && viewed.status >= 200 && viewed.status < 300;
}
var SEARCH_LIMIT = 100;
function openchamberOrigin() {
  const port = (process.env.OPENCHAMBER_DESKTOP_PORT ?? "").trim() || (() => {
    try {
      const settings = JSON.parse(readFileSync(join(homedir(), ".config", "openchamber", "settings.json"), "utf8"));
      return String(settings.desktopLocalPort ?? "");
    } catch {
      return "";
    }
  })();
  return /^\d{2,5}$/.test(port) ? `http://127.0.0.1:${port}` : null;
}
async function searchTranscripts(query) {
  const origin = openchamberOrigin();
  if (!origin)
    return { available: false, hits: [] };
  try {
    const params = new URLSearchParams({ q: query, lifecycle: "active", limit: String(SEARCH_LIMIT) });
    const res = await fetch(`${origin}/api/openchamber/message-search/sessions?${params}`, { signal: AbortSignal.timeout(8000) });
    if (!res.ok)
      return { available: false, hits: [] };
    const body = await res.json();
    if (body.status === "query-too-short")
      return { available: true, hits: [] };
    if (body.status !== "ok" || !Array.isArray(body.hits))
      return { available: false, hits: [] };
    const hits = [];
    for (const raw of body.hits) {
      if (typeof raw.sessionId !== "string" || !SESSION_ID.test(raw.sessionId))
        continue;
      const snippet = typeof raw.snippet === "string" ? raw.snippet.replace(/[\uE000\uE001]/g, "").replace(/\s+/g, " ").trim().slice(0, 300) : "";
      hits.push({ sessionId: raw.sessionId, snippet, matchCount: typeof raw.matchCount === "number" ? raw.matchCount : 1 });
    }
    return { available: true, hits };
  } catch {
    return { available: false, hits: [] };
  }
}
var PROJECT_TTL_MS = 10 * 60 * 1000;
var projectCache = new Map;
function readIfThere(path) {
  try {
    return readFileSync(path, "utf8");
  } catch {
    return null;
  }
}
function readCommonDir(directory) {
  let top = resolve(directory);
  for (;; ) {
    const dotGit = join(top, ".git");
    let text = null;
    try {
      text = readFileSync(dotGit, "utf8");
    } catch (error) {
      const code = error.code;
      if (code === "EISDIR") {
        try {
          return realpathSync(dotGit);
        } catch {
          return null;
        }
      }
      if (code !== "ENOENT" && code !== "ENOTDIR")
        return null;
    }
    if (text !== null) {
      try {
        const line = /^gitdir:\s*(.+)$/m.exec(text)?.[1]?.trim() ?? "";
        const gitDir = isAbsolute(line) ? line : resolve(top, line);
        const common = readIfThere(join(gitDir, "commondir"));
        return realpathSync(common === null ? gitDir : resolve(gitDir, common.trim()));
      } catch {
        return null;
      }
    }
    const up = dirname(top);
    if (up === top)
      return null;
    top = up;
  }
}
function projectCommonDir(directory, now) {
  const hit = projectCache.get(directory);
  if (hit && now - hit.at < PROJECT_TTL_MS)
    return hit.commonDir;
  const commonDir = readCommonDir(directory);
  projectCache.set(directory, { at: now, commonDir });
  return commonDir;
}
function send(res, status, body) {
  const text = JSON.stringify(body);
  res.writeHead(status, { "content-type": "application/json; charset=utf-8", "content-length": Buffer.byteLength(text) });
  res.end(text);
}
function authorized(req) {
  const header = req.headers.authorization ?? "";
  if (!TOKEN)
    return false;
  const given = Buffer.from(header);
  const expected = Buffer.from(`Bearer ${TOKEN}`);
  return given.length === expected.length && timingSafeEqual(given, expected);
}
function readBody(req, limit = 1e6) {
  return new Promise((done, reject) => {
    let size = 0;
    const chunks = [];
    req.on("data", (chunk) => {
      size += chunk.length;
      if (size > limit) {
        reject(new Error("too large"));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on("end", () => done(Buffer.concat(chunks).toString("utf8")));
    req.on("error", reject);
  });
}
function json(text) {
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
}
function readMarks(raw) {
  const marks = {};
  if (raw && typeof raw === "object") {
    for (const [id, at] of Object.entries(raw).slice(0, 500)) {
      if (SESSION_ID.test(id) && typeof at === "number")
        marks[id] = at;
    }
  }
  return marks;
}
var server = createServer(async (req, res) => {
  try {
    if (!authorized(req)) {
      send(res, 401, { ok: false, error: "unauthorized" });
      return;
    }
    const url = new URL(req.url ?? "/", "http://127.0.0.1");
    const path = url.pathname;
    const method = req.method ?? "GET";
    if (method === "GET" && path === "/health") {
      send(res, 200, { ok: true });
      return;
    }
    if (method === "POST" && (path === "/archived-marks" || path === "/read-marks")) {
      const doc = json(await readBody(req));
      host.emit(path.slice(1), { marks: readMarks(doc?.marks) }).catch(() => {});
      send(res, 200, { ok: true });
      return;
    }
    if (method === "POST" && path === "/repo-filter") {
      const doc = json(await readBody(req));
      host.emit("repo-filter", { value: typeof doc?.value === "string" ? doc.value.slice(0, 500) : "" }).catch(() => {});
      send(res, 200, { ok: true });
      return;
    }
    if (method === "POST" && (path === "/older-chats" || path === "/unread-only")) {
      const doc = json(await readBody(req));
      host.emit(path.slice(1), { on: doc?.on === true }).catch(() => {});
      send(res, 200, { ok: true });
      return;
    }
    if (method === "GET" && path === "/search") {
      const query = (url.searchParams.get("q") ?? "").trim().slice(0, 200);
      send(res, 200, { ok: true, query, ...query ? await searchTranscripts(query) : { available: true, hits: [] } });
      return;
    }
    if (method === "POST" && path === "/export-session") {
      const doc = json(await readBody(req));
      const sessionId = typeof doc?.sessionId === "string" ? doc.sessionId : "";
      if (!SESSION_ID.test(sessionId)) {
        send(res, 400, { ok: false, error: "Not a session id." });
        return;
      }
      const result = await exportSession(sessionId);
      send(res, result.ok ? 200 : 502, result);
      return;
    }
    if (method === "POST" && path === "/project-repos") {
      const doc = json(await readBody(req));
      const directories = Array.isArray(doc?.directories) ? doc.directories.filter((d) => typeof d === "string" && isAbsolute(d)).slice(0, 200) : [];
      const now = Date.now();
      send(res, 200, { ok: true, projects: directories.map((directory) => ({ directory, commonDir: projectCommonDir(directory, now) })) });
      return;
    }
    if (method === "POST" && path === "/chat/read") {
      const doc = json(await readBody(req));
      const ids = Array.isArray(doc?.sessionIds) ? doc.sessionIds.filter((id) => typeof id === "string" && SESSION_ID.test(id)).slice(0, 500) : [];
      if (!ids.length) {
        send(res, 400, { ok: false, message: "No chat ids." });
        return;
      }
      let read = 0;
      for (const id of ids)
        if (await markChatRead(id))
          read++;
      send(res, 200, { ok: true, read, failed: ids.length - read });
      return;
    }
    if (method === "POST" && path === "/chat/rename") {
      const doc = json(await readBody(req));
      const sessionId = typeof doc?.sessionId === "string" ? doc.sessionId : "";
      const title = typeof doc?.title === "string" ? doc.title.trim() : "";
      if (!SESSION_ID.test(sessionId)) {
        send(res, 400, { ok: false, message: "Not a chat id." });
        return;
      }
      if (!title) {
        send(res, 400, { ok: false, message: "Type a title for the chat." });
        return;
      }
      const reply = await opencodeRequest("PATCH", `/api/session/${encodeURIComponent(sessionId)}`, { title });
      if (!reply) {
        send(res, 503, { ok: false, message: "OpenCode is not reachable. Check that it is running, then try again." });
        return;
      }
      if (reply.status === 404) {
        send(res, 404, { ok: false, message: "The chat is not in OpenCode anymore." });
        return;
      }
      if (reply.status < 200 || reply.status >= 300) {
        send(res, 502, { ok: false, message: `OpenCode answered ${reply.status}.` });
        return;
      }
      send(res, 200, { ok: true, title });
      return;
    }
    if (method === "POST" && (path === "/chat/archive" || path === "/chat/delete")) {
      const doc = json(await readBody(req));
      const sessionId = typeof doc?.sessionId === "string" ? doc.sessionId : "";
      if (!SESSION_ID.test(sessionId)) {
        send(res, 400, { ok: false, message: "Not a chat id." });
        return;
      }
      const action = path === "/chat/delete" ? "delete" : "archive";
      const reply = await sessionAction(action, sessionId);
      if (!reply) {
        send(res, 503, { ok: false, message: "OpenCode is not reachable. Check that it is running, then try again." });
        return;
      }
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
    send(res, 404, { ok: false, error: "not found" });
  } catch (error) {
    try {
      send(res, 500, { ok: false, error: error instanceof Error ? error.message : "failed" });
    } catch {}
  }
});
server.listen(PORT, "127.0.0.1");
