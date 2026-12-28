import { connectHost, type GuestSessionRecord, type HostClient, type HostReadyContext } from '@openchamber/sdk';
import { applyHostReady } from '@openchamber/sdk/ui';
import tokens from '../../kit/tokens.css' with { type: 'text' };
import { renderList, sectionCount, type Section } from '../../kit/columns.ts';
import { renderCard, toneClass } from '../../kit/card.ts';
import { esc, icon } from '../../kit/icon.ts';
import { statusLine } from '../../kit/status-line.ts';
import type { CardModel } from '../../kit/types.ts';
import { buildSections, chatModel, columnOf, defaultView, repoColorMap, sortBoardModels, treeActivity } from './model.ts';
import type { ColumnId } from './model.ts';
import { connectorPath, isInteractiveBoardTarget, planFlipMove, renderBoardColumns } from './board-view.ts';
import { LONG_PRESS_MS, buildCardMenu, cardMenuSession, menuIndexAfter, menuPlacement, touchMoved } from './card-menu.ts';
import type { CardMenuAct } from './card-menu.ts';
import { emptyTransitionState, extendGhost, expireGhosts, ghostFor, markColumnSeen, markSeen, updateTransitions, visibleTransitions } from './transitions.ts';
import type { BoardCardRef, TransitionState } from './transitions.ts';

export type Surface = 'page' | 'panel';

let host: HostClient;
let surface: Surface = 'page';
let root: HTMLElement;
let phone = false;
let devicePhone = false;
let userPickedView = false;
let booted = false;

let rawSettings: Record<string, string> = {};
let serviceOnline = true;

let view: 'board' | 'list' = 'board';
let selected: string | null = null;
let search = '';

let toastState: { message: string } | null = null;
let toastTimer: number | null = null;
let lastBadge: number | null | undefined = null;
let timers: number[] = [];
let shiftHeld = false;
const REPO_FILTER_KEY = 'repo-filter:v1';
const OLDER_CHATS_KEY = 'older-chats:v1';
// The board can show only the chats that OpenChamber marks unread.
const UNREAD_ONLY_KEY = 'unread-only:v1';
let unreadOnly = false;
// Chats this extension marked read, with the chat's last update at that moment. OpenCode records
// the view, but OpenChamber's own copy of the chat may keep it unread until it reloads, so the
// board trusts this until the chat changes again.
const READ_KEY = 'read-marks:v1';
const readMarks = new Map<string, number>();
// Chats this extension archived or deleted, with the chat's last update at that moment. OpenCode
// archives the chat, but OpenChamber's own list can keep it until OpenChamber reloads, so the board
// hides it until the chat changes again.
const ARCHIVED_KEY = 'archived-marks:v1';
const archivedMarks = new Map<string, number>();

function sessionArchived(session: GuestSessionRecord): boolean {
  if (session.archivedAt) return true;
  const mark = archivedMarks.get(session.id);
  return mark !== undefined && mark >= session.updatedAt;
}

function mergeArchivedMarks(marks: unknown): void {
  if (!marks || typeof marks !== 'object') return;
  for (const [id, at] of Object.entries(marks as Record<string, unknown>)) {
    if (typeof at === 'number' && at > (archivedMarks.get(id) ?? -1)) archivedMarks.set(id, at);
  }
}

/** Remember chats as archived here and in the other open frames, and save it for the next load. */
function markChatsArchived(ids: string[]): void {
  if (!ids.length) return;
  const now = Date.now();
  const marks: Record<string, number> = {};
  for (const id of ids) {
    if (now > (archivedMarks.get(id) ?? -1)) archivedMarks.set(id, now);
    marks[id] = archivedMarks.get(id)!;
  }
  const kept = [...archivedMarks].toSorted((a, b) => b[1] - a[1]).slice(0, 500);
  archivedMarks.clear();
  for (const [id, at] of kept) archivedMarks.set(id, at);
  void host.storage.set(ARCHIVED_KEY, Object.fromEntries(kept) as never).catch(() => {});
  void api('POST', '/archived-marks', { marks });
}

function sessionUnread(session: GuestSessionRecord): boolean {
  const mark = readMarks.get(session.id);
  return !!session.unread && !(mark !== undefined && mark >= session.updatedAt);
}

function mergeReadMarks(marks: unknown): void {
  if (!marks || typeof marks !== 'object') return;
  for (const [id, at] of Object.entries(marks as Record<string, unknown>)) {
    if (typeof at === 'number' && at > (readMarks.get(id) ?? -1)) readMarks.set(id, at);
  }
}

function saveReadMarks(): void {
  // Keep the newest 500; older marks belong to chats that changed or left long ago.
  const kept = [...readMarks].toSorted((a, b) => b[1] - a[1]).slice(0, 500);
  readMarks.clear();
  for (const [id, at] of kept) readMarks.set(id, at);
  void host.storage.set(READ_KEY, Object.fromEntries(kept) as never).catch(() => {});
}
// Whether the board also shows idle chats older than a week.
let olderChats = false;
// The repository that the board and the list show, by its git common folder; empty shows all.
let repoFilter = '';
let projectSignature = '';
// OpenChamber's projects, and the git common folder of each project folder when it has one.
let chatProjects: Array<{ id: string; name: string; directory: string }> = [];
const projectCommonDirs = new Map<string, string | null>();
// The sessions of each project, and the subscriptions that keep them live.
const chatSessions = new Map<string, GuestSessionRecord[]>();
const chatUnsubs = new Map<string, () => void>();
// Idle chats older than this stay off the board unless Older chats is on.
const CHAT_RECENT_MS = 7 * 24 * 60 * 60 * 1000;
let visibleIds: string[] = [];
// Client-side column transition tracking: Just arrived shelf, directional ghosts and hover spotlight.
let transitions: TransitionState = emptyTransitionState();
let boardHovered = false;
let hoverUpdateQueued = false;
let ghostHover: { id: string; started: number } | null = null;
let ghostTimer: number | null = null;
let spotlightId: string | null = null;
let connectorEl: SVGSVGElement | null = null;

export function boot(which: Surface): void {
  surface = which;
  const el = document.getElementById('root');
  if (!el) return;
  root = el;
  const style = document.createElement('style');
  style.textContent = tokens + APP_CSS;
  document.head.appendChild(style);
  host = connectHost();
  // Session actions run in a hidden frame; register before anything else.
  host.onAction(async (item) => {
    if (item.kind !== 'session' || item.action !== 'export-session-json') return;
    const path = await exportSessionJson(item.sessionId);
    await host.toast({ kind: 'success', message: `Exported to ${path}`, copy: { text: path } });
  });
  if (booted) return;
  booted = true;
  root.addEventListener('click', onClick);
  root.addEventListener('input', onInput);
  root.addEventListener('change', onChange);
  root.addEventListener('mouseover', onHoverOver);
  root.addEventListener('mouseout', onHoverOut);
  document.addEventListener('keydown', onKeydown);
  const modifier = (event: KeyboardEvent | PointerEvent): void => setShift(event.shiftKey);
  const capture = { capture: true, passive: true };
  window.addEventListener('keydown', modifier, capture);
  window.addEventListener('keyup', modifier, capture);
  window.addEventListener('pointermove', modifier, capture);
  window.addEventListener('pointerdown', modifier, capture);
  window.addEventListener('blur', () => setShift(false));
  const refreshConnector = (): void => updateConnector();
  window.addEventListener('scroll', refreshConnector, true);
  window.addEventListener('resize', refreshConnector);
  bindCardMenu();
  host.onReady(onReady);
}

/** Saves `opencode session export <id>` as a JSON file and returns its path. */
async function exportSessionJson(sessionId: string): Promise<string> {
  const res = await api('POST', '/export-session', { sessionId });
  if (res.status === 200 && res.body?.ok) return String(res.body.path ?? '');
  throw new Error(String(res.body?.error ?? 'The export did not answer.'));
}

// The open card menu. It lives outside the root, so a board redraw keeps it open.
let cardMenu: HTMLElement | null = null;
let cardMenuReturn: HTMLElement | null = null;
let longPress: { timer: number; x: number; y: number; cardId: string } | null = null;
// A long press ends with a click; that click must not also open the chat.
let swallowClickUntil = 0;
let renameDialog: { sessionId: string; value: string; saving: boolean; error: string | null } | null = null;

function bindCardMenu(): void {
  root.addEventListener('contextmenu', (event) => {
    const card = (event.target as HTMLElement | null)?.closest<HTMLElement>('.ct-card[data-card-id]');
    if (!card) return;
    event.preventDefault();
    cancelLongPress();
    // A keyboard menu key reports no pointer position; place the menu under the card.
    const fromKey = event.clientX === 0 && event.clientY === 0;
    openCardMenuFor(card, fromKey ? undefined : { x: event.clientX, y: event.clientY });
  });
  root.addEventListener('pointerdown', (event) => {
    if (event.pointerType !== 'touch') return;
    const target = event.target as HTMLElement | null;
    const card = target?.closest<HTMLElement>('.ct-card[data-card-id]');
    if (!card || target?.closest('[data-act]')) return;
    cancelLongPress();
    const { clientX: x, clientY: y } = event;
    const cardId = card.dataset.cardId as string;
    const timer = window.setTimeout(() => {
      longPress = null;
      const live = root.querySelector<HTMLElement>(`.ct-card[data-card-id="${CSS.escape(cardId)}"]`);
      if (!live) return;
      swallowClickUntil = Date.now() + 800;
      openCardMenuFor(live, { x, y });
    }, LONG_PRESS_MS);
    longPress = { timer, x, y, cardId };
  });
  root.addEventListener('pointermove', (event) => {
    if (longPress && touchMoved(event.clientX - longPress.x, event.clientY - longPress.y)) cancelLongPress();
  });
  root.addEventListener('pointerup', cancelLongPress);
  root.addEventListener('pointercancel', cancelLongPress);
  // A press outside the menu, a scroll, a resize or leaving the window closes it.
  document.addEventListener(
    'pointerdown',
    (event) => {
      if (cardMenu && !cardMenu.contains(event.target as Node)) closeCardMenu(false);
    },
    true,
  );
  window.addEventListener('scroll', () => closeCardMenu(false), true);
  window.addEventListener('resize', () => closeCardMenu(false));
  window.addEventListener('blur', () => closeCardMenu(false));
}

function cancelLongPress(): void {
  if (!longPress) return;
  clearTimeout(longPress.timer);
  longPress = null;
}

function openCardMenuFor(card: HTMLElement, at?: { x: number; y: number }): void {
  closeCardMenu(false);
  const cardId = card.dataset.cardId as string;
  const sessionId = cardMenuSession(cardId);
  const menu = buildCardMenu(document, cardId, sessionId);
  menu.style.visibility = 'hidden';
  document.body.appendChild(menu);
  const rect = card.getBoundingClientRect();
  const point = at ?? { x: rect.left, y: rect.bottom + 4 };
  const place = menuPlacement(
    point.x,
    point.y,
    { width: menu.offsetWidth, height: menu.offsetHeight },
    { width: window.innerWidth, height: window.innerHeight },
  );
  menu.style.left = `${place.left}px`;
  menu.style.top = `${place.top}px`;
  menu.style.visibility = '';
  menu.addEventListener('click', (event) => {
    const item = (event.target as HTMLElement | null)?.closest<HTMLElement>('[data-menu-act]');
    if (item) void runCardMenuItem(item);
  });
  cardMenu = menu;
  cardMenuReturn = card;
  // Focus goes to the first item so the arrow keys work at once. It shows as chosen only when the
  // keyboard opened the menu (no pointer position).
  menu.querySelector<HTMLElement>('[data-menu-act]')?.focus({ focusVisible: !at } as FocusOptions);
}

function closeCardMenu(returnFocus: boolean): void {
  if (!cardMenu) return;
  cardMenu.remove();
  cardMenu = null;
  const back = cardMenuReturn;
  cardMenuReturn = null;
  if (!returnFocus || !back) return;
  // A redraw may have replaced the card; focus the one that shows now.
  const id = back.dataset.cardId ?? '';
  const live = back.isConnected ? back : root.querySelector<HTMLElement>(`.ct-card[data-card-id="${CSS.escape(id)}"]`);
  live?.focus();
}

async function runCardMenuItem(item: HTMLElement): Promise<void> {
  const sessionId = cardMenu?.dataset.session ?? '';
  const act = item.dataset.menuAct as CardMenuAct;
  closeCardMenu(true);
  if (!sessionId) {
    toast('This card has no chat in OpenChamber.');
    render();
    return;
  }
  if (act === 'rename') {
    openRenameDialog(sessionId, chatTitleFor(sessionId));
    return;
  }
  if (act === 'archive' || act === 'delete') {
    await archiveChat(sessionId, act === 'delete');
    return;
  }
  if (act === 'copy-session-id') {
    try {
      await host.writeClipboard(sessionId);
      toast(`Copied ${sessionId}`);
    } catch {
      toast(`Could not copy. Session ID: ${sessionId}`);
    }
    render();
    return;
  }
  try {
    const path = await exportSessionJson(sessionId);
    try {
      await host.toast({ kind: 'success', message: `Exported to ${path}`, copy: { text: path } });
    } catch {
      toast(`Exported to ${path}`);
      render();
    }
  } catch (error) {
    toast(error instanceof Error && error.message ? error.message : 'Could not export the chat.');
    render();
  }
}

/** The chat title for the rename dialog, from the loaded chat list. */
function chatTitleFor(sessionId: string): string {
  for (const list of chatSessions.values()) {
    const found = list.find((session) => session.id === sessionId);
    if (found) return found.title || '';
  }
  return '';
}

function applyLocalRename(sessionId: string, title: string): void {
  for (const [projectId, list] of chatSessions) {
    if (!list.some((session) => session.id === sessionId && session.title !== title)) continue;
    chatSessions.set(
      projectId,
      list.map((session) => (session.id === sessionId ? { ...session, title } : session)),
    );
  }
}

function openRenameDialog(sessionId: string, title: string): void {
  renameDialog = { sessionId, value: title, saving: false, error: null };
  render();
  const input = root.querySelector<HTMLInputElement>('input[data-input="rename-title"]');
  input?.focus();
  input?.select();
}

function closeRenameDialog(): void {
  renameDialog = null;
  render();
}

function sheetFrame(inner: string): string {
  return `<div class="ct-scrim" data-act="scrim"><div class="ct-sheet" role="dialog" aria-modal="true" tabindex="-1">${inner}</div></div>`;
}

function renderRename(): string {
  const dialog = renameDialog;
  if (!dialog) return '';
  return sheetFrame(`<h2>${icon('pencil')}Rename chat</h2><div class="ct-sheet-sub">The new title shows in OpenChamber.</div>
<label class="ct-field-title" for="tower-rename-title">Chat title</label>
<input class="ct-input tower-rename-input" id="tower-rename-title" data-input="rename-title" type="text" value="${esc(dialog.value)}" spellcheck="false" autocomplete="off">
${dialog.error ? `<div class="ct-note ct-note-err tower-rename-err" role="alert" style="margin:0.571429rem 0">${esc(dialog.error)}</div>` : ''}
<div class="ct-row"><button type="button" class="ct-btn" data-act="rename-cancel">Cancel</button><button type="button" class="ct-btn ct-primary" data-act="rename-save" ${dialog.saving || !dialog.value.trim() ? 'disabled' : ''}>${dialog.saving ? 'Saving…' : 'Save'}</button></div>`);
}

async function saveRename(): Promise<void> {
  const dialog = renameDialog;
  if (!dialog || dialog.saving) return;
  const title = dialog.value.trim();
  if (!title) {
    dialog.error = 'Type a title for the chat.';
    render();
    return;
  }
  dialog.saving = true;
  dialog.error = null;
  render();
  const res = await api('POST', '/chat/rename', { sessionId: dialog.sessionId, title });
  if (renameDialog !== dialog) return;
  if (res.status === 200 && res.body?.ok) {
    applyLocalRename(dialog.sessionId, title);
    renameDialog = null;
    toast('✓ Chat renamed.');
    render();
    return;
  }
  dialog.saving = false;
  dialog.error = String(res.body?.message ?? 'OpenChamber could not rename this chat.');
  render();
}

async function archiveChat(sessionId: string, remove: boolean): Promise<void> {
  if (!sessionId) return;
  const res = await api('POST', remove ? '/chat/delete' : '/chat/archive', { sessionId });
  if (res.status === 200 && res.body?.ok) {
    markChatsArchived([sessionId]);
    for (const [id, list] of chatSessions)
      chatSessions.set(
        id,
        list.filter((s) => s.id !== sessionId),
      );
    if (selected === `chat:${sessionId}`) selected = null;
    toast(res.body.gone ? '✓ Removed from the board.' : remove ? '✓ Chat deleted in OpenChamber.' : '✓ Chat archived in OpenChamber.');
  } else {
    toast(String(res.body?.message ?? `OpenChamber could not ${remove ? 'delete' : 'archive'} this chat.`));
  }
  render();
}

/** Keys while the card menu is open. Returns true when the menu took the key. */
function cardMenuKey(event: KeyboardEvent): boolean {
  if (!cardMenu) return false;
  const items = [...cardMenu.querySelectorAll<HTMLElement>('[data-menu-act]')];
  if (event.key === 'Escape' || event.key === 'Tab') {
    event.preventDefault();
    closeCardMenu(true);
    return true;
  }
  if (event.key === 'Enter' || event.key === ' ') {
    const item = items.find((el) => el === document.activeElement);
    if (!item) return false;
    event.preventDefault();
    void runCardMenuItem(item);
    return true;
  }
  const next = menuIndexAfter(event.key, items.indexOf(document.activeElement as HTMLElement), items.length);
  if (next === null) return false;
  event.preventDefault();
  items[next]?.focus();
  return true;
}

function setShift(next: boolean): void {
  if (next === shiftHeld) return;
  shiftHeld = next;
  syncArchiveButtons();
}

function syncArchiveButtons(): void {
  if (!root) return;
  for (const btn of root.querySelectorAll<HTMLButtonElement>('.ct-archivebtn')) {
    const label = shiftHeld ? 'Delete chat' : 'Archive chat';
    btn.classList.toggle('ct-delete-armed', shiftHeld);
    btn.title = label;
    btn.setAttribute('aria-label', label);
    btn.innerHTML = icon(shiftHeld ? 'delete-bin-line' : 'archive-line');
  }
  for (const btn of root.querySelectorAll<HTMLButtonElement>('.ct-col-bulk[data-act="bulk-archive"]')) {
    const head = btn.closest('.ct-col-title');
    const title = head?.querySelector('.ct-col-name')?.textContent ?? '';
    const count = Number(head?.querySelector('.ct-col-count')?.textContent ?? 0);
    const text = bulkText(title, count, shiftHeld);
    btn.classList.toggle('ct-delete-armed', shiftHeld);
    btn.dataset.confirm = text.confirm;
    if (!btn.classList.contains('ct-armed')) {
      btn.title = text.label;
      btn.setAttribute('aria-label', text.label);
    }
    btn.innerHTML = icon(shiftHeld ? 'delete-bin-line' : 'archive-line');
  }
}

const APP_CSS = `
.tower-cmenu { position: fixed; z-index: 70; min-width: 13rem; padding: 0.285714rem; display: flex; flex-direction: column; background: var(--ct-panel); color: var(--ct-fg); border: 0.071429rem solid var(--ct-border); border-radius: 0.857143rem; box-shadow: 0 0.571429rem 1.714286rem rgba(0, 0, 0, .5); font-family: var(--ct-font); }
.tower-cmenu-item { all: unset; box-sizing: border-box; display: flex; align-items: center; gap: 0.714286rem; width: 100%; padding: 0.5rem 0.714286rem; border-radius: 0.5rem; cursor: pointer; font-size: 0.928571rem; white-space: nowrap; }
.tower-cmenu-item .ct-i { width: 1.142857rem; height: 1.142857rem; color: var(--ct-muted); flex: none; }
/* Only a keyboard shows which item has focus; after a right-click or long press no item looks chosen. */
.tower-cmenu-item:focus { outline: none; }
.tower-cmenu-item:hover, .tower-cmenu-item:focus-visible { background: var(--ct-card2); }
.tower-cmenu-item.tower-cmenu-danger { color: var(--ct-err); }
.tower-cmenu-item.tower-cmenu-danger .ct-i { color: var(--ct-err); }
.tower-cmenu-item.tower-cmenu-danger:hover, .tower-cmenu-item.tower-cmenu-danger:focus-visible { background: color-mix(in srgb, var(--ct-err) 14%, transparent); }
.tower-cmenu-item[aria-disabled="true"] { color: var(--ct-muted); cursor: default; }
.tower-cmenu-item[aria-disabled="true"]:hover { background: transparent; }
.tower-rename-input { width: 100%; box-sizing: border-box; margin-top: 0.428571rem; }
.ct-card { -webkit-touch-callout: none; }
.tower-select { position:relative; display:inline-flex; align-items:center; }
.ct-bar .ct-input, .tower-select .ct-sel { height:2.285714rem; box-sizing:border-box; }
.tower-select .ct-sel { appearance:none; -webkit-appearance:none; padding:0 1.857143rem 0 0.642857rem; font-size:0.928571rem; }
.tower-select::after { content:""; position:absolute; right:0.642857rem; top:50%; width:0.428571rem; height:0.428571rem; border-right:0.071429rem solid var(--ct-muted); border-bottom:0.071429rem solid var(--ct-muted); transform:translateY(-65%) rotate(45deg); pointer-events:none; }
.tower-panel-top.tower-toprow { display:flex; }
/* The search spinner takes the place of the browser's clear button at the input's end, so
   showing it moves nothing. */
.tower-searchbox { position:relative; display:inline-flex; flex:1; min-width:10rem; }
.tower-searchbox .ct-search { flex:1; min-width:0; width:100%; }
.tower-search-spin { position:absolute; right:0.642857rem; top:50%; transform:translateY(-50%); display:inline-flex; color:var(--ct-muted); pointer-events:none; opacity:0; transition:opacity .12s ease; }
.tower-search-spin .ct-i { width:0.928571rem; height:0.928571rem; }
.tower-searching .tower-search-spin { opacity:1; }
/* The spinner stands in for the browser's clear button while it shows. */
.tower-searching .ct-search::-webkit-search-cancel-button { visibility:hidden; }
/* The board switch sets the height; the Unread chip matches it. */
.tower-toprow { display:inline-flex; align-items:stretch; gap:0.428571rem; }
.tower-unread { display:inline-flex; gap:0.214286rem; }
/* Nothing unread and the filter off: the chip takes the plain control colours. While the filter is
   on it stays yellow, so the filter is visible even at zero. */
button.ct-chip.ct-chip-unread.tower-unread-none { background:var(--ct-panel); border-color:var(--ct-border); color:var(--ct-muted); }
button.ct-chip.ct-chip-unread.tower-unread-none:hover { border-color:var(--ct-muted); color:var(--ct-fg); }
/* The Unread chip matches the height of the project picker and search beside it. */
.tower-unread > * { height:2.285714rem !important; min-height:0 !important; box-sizing:border-box; }
.tower-panel-empty { flex:1; display:flex; flex-direction:column; align-items:center; justify-content:center; text-align:center; gap:0.428571rem; padding:4.857143rem 0.857143rem 1.428571rem; color:var(--ct-muted); font-size:0.928571rem; line-height:1.45; }
/* Narrow frames give buttons a taller touch size; this one keeps the page's size. */
.tower-panel-empty .ct-btn { min-height:0; }
/* The extra top room puts the side panel's empty state level with the page's, which sits below the column headers. */
.tower-panel-empty b { color:var(--ct-fg); font-size:1.071429rem; font-weight:600; }
.ct-panel .ct-nextup { flex:1; display:flex; flex-direction:column; }
.tower-empty { display:flex; flex-direction:column; align-items:center; text-align:center; gap:0.428571rem; margin:2.857143rem auto 1.428571rem; max-width:32rem; padding:0 1rem; color:var(--ct-muted); font-size:0.928571rem; line-height:1.45; }
.tower-empty b { color:var(--ct-fg); font-size:1.071429rem; font-weight:600; }
.tower-empty-ico { display:inline-flex; width:2.285714rem; height:2.285714rem; align-items:center; justify-content:center; border-radius:50%; background:var(--ct-card2); color:var(--ct-accent); margin-bottom:0.142857rem; }
.tower-empty-ico .ct-i { width:1.142857rem; height:1.142857rem; }
.tower-empty-acts { display:flex; gap:0.428571rem; flex-wrap:wrap; justify-content:center; margin-top:0.285714rem; }
/* Updates wait while the pointer rests on the board, so cards never dodge a click. */
.tower-queue-ind { position:fixed; right:0.857143rem; bottom:0.857143rem; z-index:55; padding:0.285714rem 0.642857rem; border:0.071429rem solid var(--ct-border); border-radius:71.357143rem; background:var(--ct-panel); color:var(--ct-muted); font-size:0.785714rem; box-shadow:0 0.285714rem 0.857143rem rgba(0,0,0,.35); pointer-events:none; }
/* Just arrived shelf + tinted zone + arrival glow */
.tower-shelf { display:flex; flex-direction:column; gap:0.428571rem; padding:0.428571rem; border:0.071429rem dashed color-mix(in srgb, var(--ct-accent) 40%, var(--ct-border)); border-radius:0.785714rem; background:color-mix(in srgb, var(--ct-accent) 6%, transparent); }
.tower-shelf-head { display:flex; align-items:center; gap:0.428571rem; padding:0.071429rem 0.142857rem; }
.tower-shelf-title { display:inline-flex; align-items:center; gap:0.285714rem; color:var(--ct-accent); font-size:0.785714rem; font-weight:600; letter-spacing:.02em; }
.tower-shelf-title .ct-i { width:0.857143rem; height:0.857143rem; }
.tower-shelf-seen { all:unset; cursor:pointer; margin-left:auto; padding:0.142857rem 0.5rem; border:0.071429rem solid var(--ct-border); border-radius:71.357143rem; color:var(--ct-muted); font-size:0.785714rem; }
.tower-shelf-seen:hover { color:var(--ct-fg); border-color:var(--ct-muted); }
.tower-shelf-cards { display:flex; flex-direction:column; gap:0.5rem; }
.tower-arrived { display:flex; flex-direction:column; gap:0.214286rem; }
.tower-arrived > .ct-card { border-color:color-mix(in srgb, var(--ct-accent) 42%, var(--ct-border)); box-shadow:0 0 0 0.071429rem color-mix(in srgb, var(--ct-accent) 12%, transparent), 0 0 1.142857rem color-mix(in srgb, var(--ct-accent) 14%, transparent); }
.tower-arrived > .ct-card.tower-landed { animation:tower-land-pulse 700ms ease-out 1; }
.tower-arrival-pill { display:flex; align-items:center; gap:0.357143rem; padding:0 0.142857rem; font-size:0.785714rem; color:var(--ct-muted); min-height:1.285714rem; }
.tower-arrival-pill-text { overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.tower-arrival-age { margin-left:auto; opacity:.75; font-variant-numeric:tabular-nums; white-space:nowrap; }
.tower-earlier { display:flex; align-items:center; gap:0.428571rem; color:var(--ct-muted); font-size:0.785714rem; margin:0.142857rem 0 0; }
.tower-earlier::before, .tower-earlier::after { content:""; flex:1; height:0.071429rem; background:var(--ct-border); }
@keyframes tower-land-pulse { 0% { box-shadow:0 0 0 0.214286rem color-mix(in srgb, var(--ct-accent) 42%, transparent); } 100% { box-shadow:0 0 0 0.071429rem color-mix(in srgb, var(--ct-accent) 12%, transparent); } }
/* Departure ghost stubs: one dashed line, destination icon on the edge it moved toward. */
.tower-ghost { --tower-ghost-color:var(--ct-muted); position:relative; display:flex; align-items:center; gap:0.357143rem; min-height:1.5rem; padding:0.142857rem 0.428571rem; border:0.071429rem dashed var(--ct-border); border-radius:0.5rem; color:var(--ct-muted); font-size:0.75rem; cursor:default; overflow:hidden; transition:border-color .15s ease, opacity .15s ease; }
.tower-ghost-to-needs { --tower-ghost-color:var(--ct-warn); }
.tower-ghost-to-failed { --tower-ghost-color:var(--ct-err); }
.tower-ghost-to-working { --tower-ghost-color:var(--ct-info); }
.tower-ghost-to-done { --tower-ghost-color:var(--ct-ok); }
.tower-ghost-left { border-left:0.071429rem solid color-mix(in srgb, var(--tower-ghost-color) 45%, var(--ct-border)); padding-left:0.428571rem; }
.tower-ghost-right { border-right:0.071429rem solid color-mix(in srgb, var(--tower-ghost-color) 45%, var(--ct-border)); padding-right:0.428571rem; }
.tower-ghost-left:hover { border-left-color:color-mix(in srgb, var(--tower-ghost-color) 70%, var(--ct-border)); }
.tower-ghost-right:hover { border-right-color:color-mix(in srgb, var(--tower-ghost-color) 70%, var(--ct-border)); }
.tower-ghost-cue { display:inline-flex; align-items:center; gap:0.142857rem; flex:none; font-size:0.821429rem; line-height:1; }
.tower-ghost-cue .ct-i { width:0.857143rem; height:0.857143rem; }
.tower-ghost-arrow { font-weight:500; line-height:1; }
.tower-ghost-title { flex:1; min-width:0; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.tower-ghost-decay { position:absolute; left:0; bottom:0; height:0.071429rem; width:100%; background:color-mix(in srgb, var(--tower-ghost-color) 30%, transparent); transform-origin:left center; animation-name:tower-ghost-decay; animation-timing-function:linear; animation-fill-mode:forwards; }
.tower-ghost:hover .tower-ghost-decay { animation-play-state:paused; }
@keyframes tower-ghost-decay { from { transform:scaleX(1); } to { transform:scaleX(0); } }
/* Hover-linked ghost and arrived card pair */
.ct-cols.tower-spotlighting .ct-card:not(.tower-spot), .ct-cols.tower-spotlighting .tower-ghost:not(.tower-spot) { opacity:.55; }
.ct-card.tower-spot { box-shadow:0 0 0 0.142857rem color-mix(in srgb, var(--ct-accent) 65%, transparent); }
.tower-ghost.tower-spot { box-shadow:0 0 0 0.142857rem color-mix(in srgb, var(--ct-accent) 45%, transparent); border-color:color-mix(in srgb, var(--ct-accent) 55%, var(--ct-border)); }
.tower-connector { position:fixed; inset:0; width:100vw; height:100vh; pointer-events:none; z-index:35; }
.tower-connector path { fill:none; stroke:var(--ct-accent); stroke-width:1.4; stroke-dasharray:4 4; stroke-linecap:round; opacity:.65; }
@media (prefers-reduced-motion: reduce) {
  .tower-arrived > .ct-card.tower-landed, .tower-ghost-decay { animation:none; }
  .tower-arrived > .ct-card { animation:none; }
}
`;

async function api(method: 'GET' | 'POST', path: string, body?: unknown): Promise<{ status: number; body: any }> {
  try {
    const res = await host.serviceRequest({ method, path, ...(body !== undefined ? { body: JSON.stringify(body) } : {}) });
    let parsed: unknown = res.body;
    if (typeof res.body === 'string') {
      try {
        parsed = JSON.parse(res.body);
      } catch {
        parsed = null;
      }
    }
    serviceOnline = true;
    return { status: res.status, body: parsed };
  } catch {
    serviceOnline = false;
    return { status: 0, body: null };
  }
}

function rawSetting(id: string, fallback: string): string {
  const v = rawSettings[id];
  return v === undefined || v === null || v === '' ? fallback : String(v);
}

function toast(message: string): void {
  toastState = { message };
  if (toastTimer != null) clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => {
    toastState = null;
    render();
  }, 3600);
}

function detectPhone(): boolean {
  // A hidden page frame can report a zero width while it mounts. Only a real narrow
  // viewport counts as a phone; the host's device form factor is the other source.
  const narrow = typeof window !== 'undefined' && window.innerWidth > 0 && window.innerWidth <= 600;
  return devicePhone || narrow;
}

function preferredView(): 'board' | 'list' {
  return defaultView(phone, rawSetting('default-view', 'board'));
}

function syncPhone(): void {
  const next = detectPhone();
  if (next === phone) return;
  phone = next;
  if (!userPickedView) view = preferredView();
  render();
}

async function onReady(ctx: HostReadyContext): Promise<void> {
  applyHostReady({ theme: ctx.theme, surface: ctx.surface }, document.documentElement);
  devicePhone = ctx.device?.formFactor === 'phone';
  phone = detectPhone();
  if (!rawSettings || Object.keys(rawSettings).length === 0) rawSettings = ctx.settings ?? {};
  if (!startedOnce) {
    startedOnce = true;
    userPickedView = false;
    view = preferredView();
    window.addEventListener('resize', syncPhone);
    // The frame may mount hidden, before its real width exists; check again after layout.
    window.setTimeout(syncPhone, 0);
    host.onSettings((s) => {
      rawSettings = s ?? {};
      if (!userPickedView) view = preferredView();
      backgroundRender();
    });
    host.onServiceEvent((event) => {
      if (event.topic === 'read-marks') {
        mergeReadMarks((event.data as { marks?: unknown } | null)?.marks);
        backgroundRender();
      }
      if (event.topic === 'archived-marks') {
        mergeArchivedMarks((event.data as { marks?: unknown } | null)?.marks);
        backgroundRender();
      }
      if (event.topic === 'repo-filter') {
        const value = (event.data as { value?: unknown } | null)?.value;
        if (typeof value === 'string' && value !== repoFilter) {
          repoFilter = value;
          backgroundRender();
        }
      }
      if (event.topic === 'older-chats') {
        const on = (event.data as { on?: unknown } | null)?.on;
        if (typeof on === 'boolean' && on !== olderChats) void setOlderChats(on, false);
      }
      if (event.topic === 'unread-only') {
        const on = (event.data as { on?: unknown } | null)?.on;
        if (typeof on === 'boolean' && on !== unreadOnly) {
          unreadOnly = on;
          backgroundRender();
        }
      }
    });
    root.addEventListener('focusout', (event) => {
      if (event.target instanceof HTMLSelectElement && selectRenderPending) {
        window.setTimeout(() => {
          if (selectRenderPending && !selectFocused()) render();
        }, 0);
      }
    });
    void host.storage
      .get(ARCHIVED_KEY)
      .then((stored) => {
        mergeArchivedMarks(stored);
        render();
      })
      .catch(() => {});
    void host.storage
      .get(READ_KEY)
      .then((stored) => {
        mergeReadMarks(stored);
        render();
      })
      .catch(() => {});
    void host.storage
      .get(UNREAD_ONLY_KEY)
      .then((stored) => {
        if (stored === true) void setUnreadOnly(true, false);
      })
      .catch(() => {});
    void host.storage
      .get(OLDER_CHATS_KEY)
      .then((stored) => {
        if (stored === true) void setOlderChats(true, false);
      })
      .catch(() => {});
    void host.storage
      .get(REPO_FILTER_KEY)
      .then((stored) => {
        if (typeof stored === 'string' && stored) {
          repoFilter = stored;
          render();
        }
      })
      .catch(() => {});
    watchProjects();
    timers.push(window.setInterval(() => void checkService(), 15000));
    timers.push(window.setInterval(() => backgroundRender(), 30000));
    await checkService();
  }
  render();
}
let startedOnce = false;

// OpenChamber pushes its project list; the service maps each folder to its git repository once and
// caches it, so a list that does not change costs nothing.
function watchProjects(): void {
  if (typeof host.onProjects !== 'function') return;
  host
    .onProjects((snapshot) => {
      if (snapshot.state !== 'ready') return;
      chatProjects = snapshot.projects.map((p) => ({ id: p.id, name: p.name, directory: p.directory }));
      syncChatSubscriptions();
      const directories = snapshot.projects.map((p) => p.directory);
      const signature = JSON.stringify(directories);
      if (signature === projectSignature) return;
      projectSignature = signature;
      void api('POST', '/project-repos', { directories }).then((res) => {
        if (signature !== projectSignature || res.status !== 200 || !Array.isArray(res.body?.projects)) return;
        for (const entry of res.body.projects as Array<{ directory?: string; commonDir?: string | null }>) {
          if (entry.directory) projectCommonDirs.set(entry.directory, entry.commonDir ?? null);
        }
        backgroundRender();
      });
    })
    .catch(() => {});
}

/** Keep one live session subscription per project. */
function syncChatSubscriptions(): void {
  const wanted = typeof host.onSessions === 'function' ? new Set(chatProjects.map((p) => p.id)) : new Set<string>();
  for (const [id, stop] of chatUnsubs) {
    if (wanted.has(id)) continue;
    try {
      stop();
    } catch {
      /* already released */
    }
    chatUnsubs.delete(id);
    chatSessions.delete(id);
  }
  for (const id of wanted) {
    if (chatUnsubs.has(id)) continue;
    // A placeholder keeps a second sync from subscribing again while the first registers.
    chatUnsubs.set(id, () => {});
    host
      .onSessions(id, (snapshot) => {
        chatSessions.set(id, snapshot.sessions);
        syncTransitions();
        backgroundRender();
      })
      .then((stop) => {
        if (chatUnsubs.has(id)) chatUnsubs.set(id, stop);
        else stop();
      })
      .catch(() => chatUnsubs.delete(id));
  }
}

/** The repository key of a project folder: its git common folder, else the folder itself. */
function projectRepoKey(directory: string): string {
  return projectCommonDirs.get(directory) || directory;
}

/** The chats on the board: top-level and not archived. Idle chats older than a week stay off
 *  unless Older chats is on, or their transcript matches the search (`also`). */
function listedChats(
  also: ReadonlyMap<string, TranscriptHit> = new Map(),
): Array<{ session: GuestSessionRecord; project: { id: string; name: string; directory: string } }> {
  const now = Date.now();
  const everySession = [...chatSessions.values()].flat().filter((session) => !sessionArchived(session));
  const out: Array<{ session: GuestSessionRecord; project: { id: string; name: string; directory: string } }> = [];
  for (const project of chatProjects) {
    for (const listed of chatSessions.get(project.id) ?? []) {
      if (listed.parentId || sessionArchived(listed)) continue;
      // The card follows the chat's subagents too, so it stays out of Done while they work.
      const session = { ...listed, activity: treeActivity(listed.id, everySession) };
      const idle = session.activity === 'idle' || session.activity === 'unknown';
      if (idle && !olderChats && !also.has(session.id) && !sessionUnread(session) && now - session.updatedAt > CHAT_RECENT_MS) continue;
      out.push({ session, project });
    }
  }
  return out;
}

function chatModels(repo = '', searchText = shownQuery()): CardModel[] {
  const query = searchText.trim().toLowerCase();
  const hits = query ? transcriptHitsFor(searchText) : new Map<string, TranscriptHit>();
  const colors = repoColorMap(chatRepos());
  const out: CardModel[] = [];
  for (const { session, project } of listedChats(hits)) {
    if (repo && projectRepoKey(project.directory) !== repo) continue;
    const model = chatModel({ ...session, unread: sessionUnread(session) }, project.name);
    const color = colors.get(projectRepoKey(project.directory));
    let card: CardModel = color ? { ...model, metaIconColor: color } : model;
    if (card.archive) card = { ...card, archive: { ...card.archive, armed: shiftHeld } };
    if (query && !`${card.title} ${card.meta} ${card.reason}`.toLowerCase().includes(query)) {
      // Only the transcript matches: the reason line shows where.
      const hit = hits.get(session.id);
      if (!hit) continue;
      card = { ...card, reason: hit.snippet || `${hit.matchCount} ${hit.matchCount === 1 ? 'match' : 'matches'} in the chat`, reasonTone: 'muted' };
    }
    out.push(card);
  }
  return out;
}

// ------------------------------------------------------------------ transcript search

type TranscriptHit = { snippet: string; matchCount: number };

// The last answer from OpenChamber's message index, for one query. `available` is false when the
// index cannot be reached; search then matches titles only.
let transcript: { query: string; hits: Map<string, TranscriptHit>; available: boolean } = { query: '', hits: new Map(), available: true };
let transcriptTimer: number | null = null;
let transcriptAsked = '';

/** OpenChamber searches only a query with a word of three or more characters. */
function searchableQuery(text: string): boolean {
  return text
    .trim()
    .split(/\s+/)
    .some((word) => Array.from(word).length >= 3);
}

/** The transcript hits for the query on screen, keyed by top-level chat. */
function transcriptHitsFor(text: string): Map<string, TranscriptHit> {
  return transcript.query === text.trim() ? transcript.hits : new Map();
}

/** A hit in a subagent's session counts for the chat that started it. */
function topLevelChat(sessionId: string): string {
  const parents = new Map<string, string | null>();
  for (const list of chatSessions.values()) for (const s of list) parents.set(s.id, s.parentId ?? null);
  let id = sessionId;
  for (let depth = 0; depth < 20; depth++) {
    const parent = parents.get(id);
    if (!parent) return id;
    id = parent;
  }
  return id;
}

// The query the cards follow. While a message search runs, the board keeps the last finished
// results, so cards do not jump on every keystroke; the search box shows a spinner instead.
let lastShownQuery = '';

function shownQuery(): string {
  // Like OpenChamber's own search, a query filters once a word has three characters, so the first
  // letters typed never empty the board.
  if (!searchableQuery(search)) {
    lastShownQuery = '';
    return '';
  }
  if (transcriptPending()) return lastShownQuery;
  lastShownQuery = search;
  return search;
}

/** Whether the message search for the query on screen has not answered yet. */
function transcriptPending(): boolean {
  const query = search.trim();
  return serviceOnline && searchableQuery(query) && transcript.query !== query;
}

/** Ask the service for transcript matches once typing pauses. */
function scheduleTranscriptSearch(): void {
  if (transcriptTimer != null) clearTimeout(transcriptTimer);
  const query = search.trim();
  if (!searchableQuery(query)) {
    transcriptAsked = '';
    transcript = { query: '', hits: new Map(), available: transcript.available };
    return;
  }
  transcriptTimer = window.setTimeout(() => {
    transcriptTimer = null;
    void runTranscriptSearch(query);
  }, 250);
}

async function runTranscriptSearch(query: string): Promise<void> {
  transcriptAsked = query;
  const res = await api('GET', `/search?q=${encodeURIComponent(query)}`);
  // A newer query was typed meanwhile: drop this answer.
  if (transcriptAsked !== query || search.trim() !== query) return;
  const hits = new Map<string, TranscriptHit>();
  const available = res.status === 200 && res.body?.available === true;
  if (available && Array.isArray(res.body.hits)) {
    for (const hit of res.body.hits as Array<{ sessionId?: unknown; snippet?: unknown; matchCount?: unknown }>) {
      if (typeof hit.sessionId !== 'string') continue;
      const id = topLevelChat(hit.sessionId);
      const prior = hits.get(id);
      const matchCount = (typeof hit.matchCount === 'number' ? hit.matchCount : 1) + (prior?.matchCount ?? 0);
      hits.set(id, { snippet: prior?.snippet || (typeof hit.snippet === 'string' ? hit.snippet : ''), matchCount });
    }
  }
  transcript = { query, hits, available };
  render();
}

/** Whether the extension's service answers. The board itself comes from OpenChamber. */
async function checkService(): Promise<void> {
  const was = serviceOnline;
  await api('GET', '/health');
  if (was !== serviceOnline) render();
  if (!transitions.initialized) syncTransitions();
}

// ------------------------------------------------------------------ models

/** The repositories of the chats on the board, for the repository filter, by name. */
function chatRepos(): Array<{ key: string; name: string }> {
  const names = new Map<string, string>();
  for (const { project } of listedChats()) {
    const key = projectRepoKey(project.directory);
    if (!names.has(key)) names.set(key, project.name);
  }
  return [...names].map(([key, name]) => ({ key, name })).toSorted((a, b) => a.name.localeCompare(b.name));
}

/** The filter that applies: a repository with no chat left on the board shows all again. */
function activeRepoFilter(): string {
  return repoFilter && chatRepos().some((r) => r.key === repoFilter) ? repoFilter : '';
}

// Every column can archive all its cards at once, or delete them with Shift.

function bulkText(title: string, count: number, remove: boolean): { label: string; confirm: string } {
  const what = `${count} ${count === 1 ? 'chat' : 'chats'} in ${title}`;
  return remove
    ? { label: `Delete all ${count} in ${title}`, confirm: `Delete all ${what}?` }
    : { label: `Archive all ${count} in ${title}`, confirm: `Archive all ${what}?` };
}

function sections(models: CardModel[]): Section[] {
  return buildSections(models, { selected }).map((section) => {
    const count = section.models.filter((m) => m.archive).length;
    if (!count) return section;
    const unread = section.models.filter(isUnread).length;
    const read = unread ? [{ act: 'column-read', icon: 'check-line', label: `Mark ${unread} in ${section.title} as read` }] : [];
    return {
      ...section,
      bulk: [
        ...read,
        { act: 'bulk-archive', icon: shiftHeld ? 'delete-bin-line' : 'archive-line', armed: shiftHeld, ...bulkText(section.title, count, shiftHeld) },
      ],
    };
  });
}

/** The cards of the current view, as the page and the side panel both show them. */
function panelModels(): CardModel[] {
  return boardModels(activeRepoFilter());
}

/** Archive, or delete, every chat in one column of the view the person sees. */
async function bulkArchive(column: string, remove: boolean): Promise<void> {
  const section = sections(panelModels()).find((s) => s.id === column);
  const targets = (section?.models ?? []).filter((m) => m.archive);
  if (!targets.length) return;
  let done = 0;
  let failed = 0;
  for (const model of targets) {
    const sessionId = model.id.replace(/^chat:/, '');
    const res = await api('POST', remove ? '/chat/delete' : '/chat/archive', { sessionId });
    if (res.status === 200 && res.body?.ok) {
      markChatsArchived([sessionId]);
      for (const [id, list] of chatSessions)
        chatSessions.set(
          id,
          list.filter((s) => s.id !== sessionId),
        );
      done++;
    } else failed++;
  }
  if (selected && targets.some((m) => m.id === selected)) selected = null;
  const verb = remove ? 'Deleted' : 'Archived';
  toast(
    failed
      ? `${verb} ${done}; ${failed} could not be ${remove ? 'deleted' : 'archived'}.`
      : `✓ ${verb} ${done} ${done === 1 ? 'chat' : 'chats'} in ${section?.title ?? column}.`,
  );
  render();
}

/** The unread chats behind the unread cards of one column of the view the person sees. */
function columnUnreadIds(column: string): string[] {
  const section = sections(panelModels()).find((s) => s.id === column);
  return (section?.models ?? []).filter(isUnread).map((model) => model.id.replace(/^chat:/, ''));
}

function counts() {
  const s = sections(chatModels('', ''));
  const count = (id: string) => s.find((x) => x.id === id)?.models.length ?? 0;
  return { needs: count('needs'), failed: count('failed'), working: count('working') };
}

// ------------------------------------------------------------------ render

type FocusSnapshot = { selector: string; text: boolean; value?: string; start?: number | null; end?: number | null };

function fieldSelector(el: Element): string | null {
  if (el.id) return `#${CSS.escape(el.id)}`;
  for (const attr of ['data-setting-text', 'data-repo-text', 'data-repo-number', 'data-input', 'data-field', 'data-custom', 'data-repoint-text']) {
    const value = el.getAttribute(attr);
    if (value !== null) return `[${attr}="${CSS.escape(value)}"]`;
  }
  const name = el.getAttribute('name');
  return name ? `[name="${CSS.escape(name)}"]` : null;
}

/** Remember the focused field and its caret before a full redraw replaces the DOM. */
function captureFocus(): FocusSnapshot | null {
  const active = document.activeElement as HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement | null;
  if (!active || !root.contains(active) || !active.matches('input, textarea, select')) return null;
  const selector = fieldSelector(active);
  if (!selector) return null;
  const tag = active.tagName;
  const input = active as HTMLInputElement;
  const text = tag !== 'SELECT' && !['checkbox', 'radio', 'button', 'submit'].includes(input.type);
  return {
    selector,
    text,
    value: text ? active.value : undefined,
    start: text ? input.selectionStart : null,
    end: text ? input.selectionEnd : null,
  };
}

function restoreFocus(snapshot: FocusSnapshot | null): void {
  if (!snapshot || !root) return;
  const el = root.querySelector<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>(snapshot.selector);
  if (!el) return;
  if (snapshot.text && snapshot.value !== undefined && el.value !== snapshot.value) el.value = snapshot.value;
  try {
    el.focus({ preventScroll: true });
  } catch {
    el.focus();
  }
  if (snapshot.text && snapshot.start != null && typeof (el as HTMLInputElement).setSelectionRange === 'function') {
    try {
      (el as HTMLInputElement).setSelectionRange(snapshot.start, snapshot.end ?? snapshot.start);
    } catch {
      /* not every input supports selection ranges */
    }
  }
}

type ScrollSnapshot = {
  windowX: number;
  windowY: number;
  elements: Array<{ selector: string; index: number; top: number; left: number }>;
};

function scrollSelector(el: Element): string {
  if (el.id) return `#${CSS.escape(el.id)}`;
  const tag = el.tagName.toLowerCase();
  const classes = [...el.classList].map((name) => `.${CSS.escape(name)}`).join('');
  return tag + classes;
}

/** Keep a scrolled board, list, sheet or panel in place when fresh data redraws the DOM. */
function captureScroll(): ScrollSnapshot {
  const snapshot: ScrollSnapshot = { windowX: window.scrollX, windowY: window.scrollY, elements: [] };
  if (!root) return snapshot;
  for (const el of root.querySelectorAll<HTMLElement>('*')) {
    if (!el.scrollTop && !el.scrollLeft) continue;
    const selector = scrollSelector(el);
    const index = [...root.querySelectorAll(selector)].indexOf(el);
    snapshot.elements.push({ selector, index, top: el.scrollTop, left: el.scrollLeft });
  }
  return snapshot;
}

function restoreScroll(snapshot: ScrollSnapshot): void {
  if (!root) return;
  for (const item of snapshot.elements) {
    const el = root.querySelectorAll<HTMLElement>(item.selector)[item.index];
    if (!el) continue;
    el.scrollTop = item.top;
    el.scrollLeft = item.left;
  }
  if (snapshot.windowX || snapshot.windowY) window.scrollTo(snapshot.windowX, snapshot.windowY);
}

// A redraw replaces a dropdown that the person holds open, which closes it. While a dropdown has
// focus, a background redraw waits until it loses focus.
let selectRenderPending = false;

function selectFocused(): boolean {
  const active = document.activeElement;
  return !!root && active instanceof HTMLSelectElement && root.contains(active);
}

type CardPlacement = { rect: DOMRect; column: string; inShelf: boolean };

function captureCardPlacements(): Map<string, CardPlacement> {
  const placements = new Map<string, CardPlacement>();
  if (!root) return placements;
  for (const el of root.querySelectorAll<HTMLElement>('[data-card-id]')) {
    const id = el.dataset.cardId;
    if (!id) continue;
    placements.set(id, {
      rect: el.getBoundingClientRect(),
      column: el.closest<HTMLElement>('[data-col]')?.dataset.col ?? '',
      inShelf: !!el.closest('.tower-shelf'),
    });
  }
  return placements;
}

function prefersReducedMotion(): boolean {
  return typeof window !== 'undefined' && typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

/** FLIP with getBoundingClientRect: 420ms cross-column glides and shelf folds, never progress ticks. */
function animateCardMoves(placements: Map<string, CardPlacement>): void {
  if (!root || !placements.size) return;
  const reduce = prefersReducedMotion();
  const moves: Array<{ el: HTMLElement; plan: NonNullable<ReturnType<typeof planFlipMove>> }> = [];
  for (const el of root.querySelectorAll<HTMLElement>('[data-card-id]')) {
    const id = el.dataset.cardId;
    const before = id ? placements.get(id) : null;
    if (!id || !before) continue;
    const after = el.getBoundingClientRect();
    const plan = planFlipMove(
      { left: before.rect.left, top: before.rect.top, column: before.column, inShelf: before.inShelf },
      { left: after.left, top: after.top, column: el.closest<HTMLElement>('[data-col]')?.dataset.col ?? '', inShelf: !!el.closest('.tower-shelf') },
      reduce,
    );
    if (plan) moves.push({ el, plan });
  }
  for (const { el, plan } of moves) {
    if (plan.landed) el.classList.add('tower-landed');
    if (typeof el.animate !== 'function') continue;
    if (plan.fade) {
      el.animate([{ opacity: 0.35 }, { opacity: 1 }], { duration: 140, easing: 'ease-out' });
      continue;
    }
    if (!plan.translate) continue;
    const previousZ = el.style.zIndex;
    if (plan.raise) el.style.zIndex = '20';
    const animation = el.animate([{ transform: `translate(${plan.dx}px, ${plan.dy}px)` }, { transform: 'translate(0, 0)' }], {
      duration: 420,
      easing: 'cubic-bezier(0.22, 1, 0.36, 1)',
    });
    if (plan.raise) {
      const clear = (): void => {
        if (el.style.zIndex === '20') el.style.zIndex = previousZ;
      };
      animation.addEventListener('finish', clear);
      animation.addEventListener('cancel', clear);
    }
  }
}

function render(): void {
  if (!root) return;
  if (selectFocused()) {
    selectRenderPending = true;
    return;
  }
  selectRenderPending = false;
  // A redraw replaces the DOM; let go of hover-only spotlight state first.
  if (ghostHover) {
    const elapsed = Date.now() - ghostHover.started;
    transitions = extendGhost(transitions, ghostHover.id, elapsed);
    ghostHover = null;
  }
  setSpotlight(null);
  const html = surface === 'panel' ? renderPanel() : renderPage();
  const focus = captureFocus();
  const scroll = captureScroll();
  const placements = captureCardPlacements();
  root.innerHTML = html + overlays();
  restoreFocus(focus);
  restoreScroll(scroll);
  animateCardMoves(placements);
  syncArchiveButtons();
  syncArmedButtons();
  visibleIds = [...root.querySelectorAll<HTMLElement>('[data-card-id]')].map((el) => el.dataset.cardId as string);
  hoverUpdateQueued = false;
  syncQueueIndicator();
  scheduleGhostExpiry();
  const badge = counts().needs;
  if (surface === 'page' && badge !== lastBadge) {
    lastBadge = badge;
    void host.setBadge(badge > 0 ? badge : null).catch(() => {});
  }
}

/** True while the pointer rests over the live board columns. */
function boardHoverActive(): boolean {
  return boardHovered && surface === 'page' && view === 'board';
}

function queueHoverUpdate(): void {
  hoverUpdateQueued = true;
  syncQueueIndicator();
}

function syncQueueIndicator(): void {
  if (!root) return;
  let el = root.querySelector<HTMLElement>('.tower-queue-ind');
  if (hoverUpdateQueued && boardHoverActive()) {
    if (!el) {
      el = document.createElement('div');
      el.className = 'tower-queue-ind';
      el.setAttribute('role', 'status');
      el.setAttribute('aria-live', 'polite');
      el.textContent = 'Updates waiting · move pointer away to refresh';
      root.appendChild(el);
    }
  } else {
    el?.remove();
  }
}

/** A background redraw that waits while the pointer is on the board, then flushes on leave. */
function backgroundRender(): void {
  if (boardHoverActive()) {
    queueHoverUpdate();
    return;
  }
  render();
}

function setBoardHovered(next: boolean): void {
  if (next === boardHovered) return;
  boardHovered = next;
  if (!next && hoverUpdateQueued) {
    hoverUpdateQueued = false;
    syncQueueIndicator();
    syncTransitions();
    render();
  } else {
    syncQueueIndicator();
  }
}

function closestSpot(target: EventTarget | null): HTMLElement | null {
  if (!(target instanceof Element)) return null;
  return target.closest<HTMLElement>('[data-ghost-id], .ct-card[data-card-id]');
}

function spotIdOf(el: HTMLElement): { id: string; kind: 'ghost' | 'card' } | null {
  if (el.dataset.ghostId) return { id: el.dataset.ghostId, kind: 'ghost' };
  const id = el.dataset.cardId;
  if (!id || !ghostFor(transitions, id)) return null;
  return { id, kind: 'card' };
}

function clearConnector(): void {
  connectorEl?.remove();
  connectorEl = null;
}

function updateConnector(): void {
  if (!spotlightId || !root) {
    clearConnector();
    return;
  }
  const ghost = root.querySelector<HTMLElement>(`[data-ghost-id="${CSS.escape(spotlightId)}"]`);
  const card = root.querySelector<HTMLElement>(`.ct-card[data-card-id="${CSS.escape(spotlightId)}"]`);
  if (!ghost || !card) {
    clearConnector();
    return;
  }
  const direction = ghost.dataset.ghostDirection === 'left' ? 'left' : 'right';
  const path = connectorPath(ghost.getBoundingClientRect(), card.getBoundingClientRect(), direction);
  if (!connectorEl) {
    connectorEl = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    connectorEl.setAttribute('class', 'tower-connector');
    connectorEl.setAttribute('aria-hidden', 'true');
    const pathEl = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    connectorEl.appendChild(pathEl);
    document.body.appendChild(connectorEl);
  }
  const pathEl = connectorEl.querySelector('path');
  if (pathEl) pathEl.setAttribute('d', path);
}

function setSpotlight(id: string | null): void {
  if (spotlightId === id) {
    if (id) updateConnector();
    return;
  }
  if (spotlightId) {
    for (const el of root?.querySelectorAll<HTMLElement>('.tower-spot') ?? []) el.classList.remove('tower-spot');
    root?.querySelector('.ct-cols')?.classList.remove('tower-spotlighting');
  }
  clearConnector();
  spotlightId = null;
  if (!id || !root) return;
  const ghost = root.querySelector<HTMLElement>(`[data-ghost-id="${CSS.escape(id)}"]`);
  const card = root.querySelector<HTMLElement>(`.ct-card[data-card-id="${CSS.escape(id)}"]`);
  if (!ghost || !card) return;
  spotlightId = id;
  root.querySelector('.ct-cols')?.classList.add('tower-spotlighting');
  ghost.classList.add('tower-spot');
  card.classList.add('tower-spot');
  updateConnector();
}

function startGhostHover(id: string): void {
  if (ghostHover?.id === id) return;
  endGhostHover();
  ghostHover = { id, started: Date.now() };
  if (ghostTimer != null) {
    clearTimeout(ghostTimer);
    ghostTimer = null;
  }
}

function endGhostHover(): void {
  if (!ghostHover) return;
  const { id, started: hoverStarted } = ghostHover;
  ghostHover = null;
  transitions = extendGhost(transitions, id, Date.now() - hoverStarted);
  scheduleGhostExpiry();
}

function scheduleGhostExpiry(): void {
  if (ghostTimer != null) {
    clearTimeout(ghostTimer);
    ghostTimer = null;
  }
  const now = Date.now();
  const active = transitions.ghosts.filter((ghost) => ghost.id !== ghostHover?.id);
  if (!active.length) return;
  const next = Math.min(...active.map((ghost) => ghost.expiresAt));
  const delay = Math.max(0, Math.min(next - now, 2_000_000_000));
  ghostTimer = window.setTimeout(() => {
    ghostTimer = null;
    const nextState = expireGhosts(transitions, Date.now());
    if (nextState !== transitions) {
      transitions = nextState;
      if (spotlightId && !ghostFor(transitions, spotlightId)) setSpotlight(null);
      backgroundRender();
    }
    scheduleGhostExpiry();
  }, delay);
}

function onHoverOver(event: MouseEvent): void {
  const target = event.target as Element | null;
  if (!target) return;
  if (isInteractiveBoardTarget(target)) setBoardHovered(true);
  const ghost = target.closest<HTMLElement>('[data-ghost-id]');
  if (ghost?.dataset.ghostId) startGhostHover(ghost.dataset.ghostId);
  else endGhostHover();
  const spotEl = closestSpot(target);
  const spot = spotEl ? spotIdOf(spotEl) : null;
  setSpotlight(spot?.id ?? null);
}

function onHoverOut(event: MouseEvent): void {
  const target = event.target as Element | null;
  if (!target) return;
  const next = event.relatedTarget instanceof Element ? event.relatedTarget : null;
  if (isInteractiveBoardTarget(target) && !isInteractiveBoardTarget(next)) setBoardHovered(false);
  const ghost = target.closest<HTMLElement>('[data-ghost-id]');
  if (ghost && !(next && next.closest('[data-ghost-id]') === ghost)) endGhostHover();
  const spotEl = closestSpot(target);
  if (spotEl) {
    const nextEl = next ? closestSpot(next) : null;
    const nextSpot = nextEl ? spotIdOf(nextEl) : null;
    if (nextSpot?.id !== spotlightId) setSpotlight(nextSpot?.id ?? null);
  }
}

function offlineNote(): string {
  if (serviceOnline && !transcript.available && searchableQuery(search))
    return `<div class="ct-note ct-note-warn">OpenChamber's message search does not answer, so search matches chat titles only.</div>`;
  if (!serviceOnline)
    return `<div class="ct-note ct-note-warn">The extension's service is not running, so archive, delete, mark read and export do not work. <button type="button" class="ct-btn ct-btn-sm ct-ghost" data-act="retry">Retry</button></div>`;
  return '';
}

function viewSwitch(): string {
  const items = [
    { view: 'board', label: 'Board', iconName: 'layout-column-line' },
    { view: 'list', label: 'List', iconName: 'list-unordered' },
  ] as const;
  return `<div class="ct-seg" role="group" aria-label="View">${items
    .map(
      (item) =>
        `<button type="button" data-act="view" data-view="${item.view}" aria-pressed="${view === item.view}">${icon(item.iconName)}${item.label}</button>`,
    )
    .join('')}</div>`;
}

async function setOlderChats(on: boolean, save = true): Promise<void> {
  olderChats = on;
  if (save) {
    void host.storage.set(OLDER_CHATS_KEY, on as never).catch(() => {});
    // The other open frame (page or side panel) shows the same cards.
    void api('POST', '/older-chats', { on });
  }
  syncTransitions();
  render();
}

/** What the board shows when it has no card: why, and what to do next. */
function emptyBoard(): string {
  const query = shownQuery().trim();
  const filtered = !!query || !!activeRepoFilter();
  const older = olderChats ? '' : `<button type="button" class="ct-btn ct-btn-sm ct-ghost" data-act="older-chats">Show older chats</button>`;
  if (unreadActive() && !filtered) {
    return `<div class="tower-empty"><span class="tower-empty-ico">${icon('sparkles')}</span><b>All caught up</b><span>Nothing unread.</span><div class="tower-empty-acts"><button type="button" class="ct-btn ct-btn-sm" data-act="unread-only">Show everything</button></div></div>`;
  }
  if (filtered) {
    return `<div class="tower-empty"><b>No chat matches</b><span>${query ? `Nothing matches “${esc(query)}”` : 'Nothing in this repository'}${olderChats ? '' : ' among the recent chats'}.</span><div class="tower-empty-acts"><button type="button" class="ct-btn ct-btn-sm" data-act="clear-filters">Clear filters</button>${older}</div></div>`;
  }
  return `<div class="tower-empty"><span class="tower-empty-ico">${icon('chat-1-line')}</span><b>No chats yet</b><span>Start a chat in any project and it shows here.</span><div class="tower-empty-acts">${older}</div></div>`;
}

function repoFilterPicker(): string {
  const repos = chatRepos();
  const active = activeRepoFilter();
  return `<span class="tower-select"><select class="ct-sel" data-input="repo-filter" aria-label="Repository">${[{ key: '', name: 'All projects' }, ...repos]
    .map((r) => `<option value="${esc(r.key)}"${r.key === active ? ' selected' : ''}>${esc(r.name)}</option>`)
    .join('')}</select></span>`;
}

function renderPage(): string {
  const repo = activeRepoFilter();
  const models = boardModels(repo);
  const body =
    view === 'board'
      ? renderBoardColumns(sections(models), { transitions: visibleTransitions(transitions, new Set(models.map((m) => m.id))), now: Date.now(), selected }) +
        (models.length ? '' : emptyBoard())
      : renderList(sections(models)) + (models.length ? '' : emptyBoard());
  return `<div class="ct-app ct-surface-page" data-surface="page">
  <header class="ct-top">
    <h1 class="ct-brand">${icon('eye-line')}<span>Control Tower</span></h1>
    <span class="ct-sp"></span>
    ${viewSwitch()}
  </header>
  <div class="ct-bar">
    <span class="tower-toprow">${unreadChip(repo)}</span>
    ${repoFilterPicker()}
    <span class="tower-searchbox${transcriptPending() ? ' tower-searching' : ''}"><input class="ct-input ct-search" type="search" data-input="search" placeholder="Search chats, projects and messages…" aria-label="Search chats and messages" aria-busy="${transcriptPending()}" value="${esc(search)}"><span class="tower-search-spin" aria-hidden="true">${icon('loader-4-line', 'ct-spin')}</span></span>
    <label class="ct-lbl" title="Also show idle chats older than a week"><input type="checkbox" data-input="older-chats" ${olderChats ? 'checked' : ''}>Older chats</label>
  </div>
  ${offlineNote()}
  <main>${body}</main>
</div>`;
}

/** The cards of the board. Working keeps a stable order by start time so updates never move
 *  cards; other columns show the most recent update first. */
function boardModels(repo = '', unreadFilter = true): CardModel[] {
  const started = new Map<string, number>();
  const updated = new Map<string, number>();
  for (const { session } of listedChats()) {
    const createdAt = (session as { createdAt?: number }).createdAt;
    started.set(`chat:${session.id}`, typeof createdAt === 'number' ? createdAt : 0);
    updated.set(`chat:${session.id}`, session.updatedAt ?? 0);
  }
  const models = sortBoardModels(chatModels(repo), (model) => ({
    started: started.get(model.id) ?? 0,
    updated: updated.get(model.id) ?? 0,
  }));
  return unreadFilter && unreadActive() ? models.filter(isUnread) : models;
}

/** The cards used by transition tracking: every card on the board, without filters. */
function transitionModels(): BoardCardRef[] {
  return chatModels('', '').map((model) => ({
    id: model.id,
    title: model.title,
    column: columnOf(model),
  }));
}

/** Compare the latest columns with the previous ones. First load only seeds the tracker. */
function syncTransitions(): void {
  if (boardHoverActive()) {
    queueHoverUpdate();
    return;
  }
  const now = Date.now();
  const next = updateTransitions(transitions, transitionModels(), now);
  if (next === transitions) return;
  transitions = next;
  if (spotlightId && !ghostFor(transitions, spotlightId)) setSpotlight(null);
  scheduleGhostExpiry();
}

function isUnread(model: CardModel): boolean {
  return !!model.chips?.some((chip) => chip.kind === 'unread');
}

/** Whether the board and the side panel show only unread cards. */
function unreadActive(): boolean {
  return unreadOnly;
}

/** The toolbar chip that shows only unread chats, with how many there are. */
function unreadChip(repo: string): string {
  const count = boardModels(repo, false).filter(isUnread).length;
  const label = unreadOnly ? 'Show everything' : 'Show only unread';
  return `<span class="tower-unread"><button type="button" class="ct-chip ct-chip-unread${count || unreadOnly ? '' : ' tower-unread-none'}" data-act="unread-only" aria-pressed="${unreadOnly}" title="${label}" aria-label="${label}">${icon('sparkles')}<span>Unread</span><span class="ct-col-count">${count}</span></button></span>`;
}

async function setUnreadOnly(on: boolean, save = true): Promise<void> {
  unreadOnly = on;
  if (save) {
    void host.storage.set(UNREAD_ONLY_KEY, on as never).catch(() => {});
    void api('POST', '/unread-only', { on });
  }
  render();
}

function renderPanel(): string {
  // The panel shows the same cards as the page: same repository filter, Unread filter and search.
  const models = panelModels();
  const all = sections(models);
  const count = (id: string) => all.find((x) => x.id === id)?.models.length ?? 0;
  const nums = { needs: count('needs'), failed: count('failed'), working: count('working') };
  const line = statusLine(nums);
  const list = all.filter((s) => s.models.length > 0);
  const body = list.length
    ? list
        .map((section) => {
          const spin = section.id === 'working' && section.models.length > 0 ? ' ct-spin' : '';
          return `<section class="ct-next-sec" data-col="${esc(section.id)}"><h3 class="ct-col-title"><span class="ct-col-ico ${toneClass(section.tone ?? 'muted')}">${icon(section.icon ?? '', spin)}</span><span class="ct-col-name">${esc(section.title)}</span>${sectionCount(section, section.models.length)}</h3>${section.models.map((m) => renderCompact(m)).join('')}</section>`;
        })
        .join('')
    : unreadActive()
      ? `<div class="tower-panel-empty"><span class="tower-empty-ico">${icon('sparkles')}</span><b>All caught up</b><span>Nothing unread.</span><button type="button" class="ct-btn ct-btn-sm" data-act="unread-only">Show everything</button></div>`
      : `<div class="tower-panel-empty"><span class="tower-empty-ico">${icon('chat-1-line')}</span><b>No chats yet</b><span>Start a chat in any project and it shows here.</span></div>`;
  return `<div class="ct-app ct-surface-panel" data-surface="panel">
  <div class="ct-panel">
    <div class="tower-panel-top tower-toprow">${unreadChip('')}</div>
    <div class="ct-panel-line">${esc(line)}</div>
    <div class="ct-nextup">${body}</div>
    <div class="ct-panel-line">${nums.working} working · ${nums.needs} needs you</div>
  </div>
</div>`;
}

function renderCompact(m: CardModel): string {
  return renderCard(m, { compact: true, selected: selected === m.id, snooze: false });
}

function overlays(): string {
  let html = '';
  if (renameDialog) html += renderRename();
  if (toastState) html += `<div class="ct-toast" role="status">${esc(toastState.message)}</div>`;
  return html;
}

// ------------------------------------------------------------------ events

function onInput(event: Event): void {
  const el = event.target as HTMLInputElement | null;
  if (el?.dataset?.input === 'rename-title') {
    if (renameDialog) {
      renameDialog.value = el.value;
      if (renameDialog.error) renameDialog.error = null;
      const save = root.querySelector<HTMLButtonElement>('[data-act="rename-save"]');
      if (save) save.disabled = renameDialog.saving || !el.value.trim();
      root.querySelector<HTMLElement>('.tower-rename-err')?.remove();
    }
    return;
  }
  if (el?.dataset?.input === 'search') {
    search = el.value;
    scheduleTranscriptSearch();
    render();
  }
}

function onChange(event: Event): void {
  const el = event.target as HTMLInputElement | HTMLSelectElement | null;
  if (!el?.dataset) return;
  // A choice is made: the dropdown lets go of focus so the page can redraw with it.
  if (el instanceof HTMLSelectElement) el.blur();
  if (el.dataset.input === 'older-chats') {
    void setOlderChats((el as HTMLInputElement).checked);
    return;
  }
  if (el.dataset.input === 'repo-filter') {
    repoFilter = el.value;
    void host.storage.set(REPO_FILTER_KEY, repoFilter as never).catch(() => {});
    void api('POST', '/repo-filter', { value: repoFilter });
    render();
  }
}

let confirmArmed: { key: string; until: number } | null = null;
let confirmTimer: number | null = null;

function confirmKey(el: HTMLElement): string {
  return `${el.dataset.act ?? ''}:${el.dataset.id ?? ''}`;
}

function isConfirmArmed(act: string | undefined, id: string | undefined): boolean {
  if (!confirmArmed) return false;
  if (Date.now() > confirmArmed.until) {
    confirmArmed = null;
    return false;
  }
  return confirmArmed.key === `${act ?? ''}:${id ?? ''}`;
}

function needsConfirm(el: HTMLElement): boolean {
  const message = el.dataset.confirm;
  if (!message) return false;
  const now = Date.now();
  const key = confirmKey(el);
  if (confirmArmed && confirmArmed.key === key && confirmArmed.until > now) {
    confirmArmed = null;
    if (confirmTimer != null) {
      clearTimeout(confirmTimer);
      confirmTimer = null;
    }
    return false;
  }
  confirmArmed = { key, until: now + 5000 };
  if (confirmTimer != null) clearTimeout(confirmTimer);
  confirmTimer = window.setTimeout(() => {
    confirmTimer = null;
    if (confirmArmed?.key === key && Date.now() >= confirmArmed.until) {
      confirmArmed = null;
      render();
    }
  }, 5000);
  toast(message + ' Click the button again to confirm.');
  render();
  return true;
}

function syncArmedButtons(): void {
  if (!root) return;
  for (const el of root.querySelectorAll<HTMLElement>('[data-confirm]')) {
    const armed = isConfirmArmed(el.dataset.act, el.dataset.id);
    el.classList.toggle('ct-armed', armed);
    if (armed) {
      const message = el.dataset.confirm ?? '';
      el.title = message;
      el.setAttribute('aria-label', `${message} Click again to confirm.`);
    }
  }
}

function onClick(event: MouseEvent): void {
  const target = event.target as HTMLElement | null;
  if (!target) return;
  if (Date.now() < swallowClickUntil) {
    swallowClickUntil = 0;
    event.preventDefault();
    return;
  }
  const actEl = target.closest<HTMLElement>('[data-act]');
  const card = target.closest<HTMLElement>('[data-card-id]');
  if (actEl) {
    void handleAction(actEl, event);
    return;
  }
  if (card) void cardClick(card.dataset.cardId as string);
}

async function cardClick(cardId: string): Promise<void> {
  selected = cardId;
  const seen = markSeen(transitions, cardId);
  if (seen !== transitions) {
    transitions = seen;
    if (spotlightId === cardId) setSpotlight(null);
    if (!ghostFor(transitions, cardId)) setSpotlight(null);
    render();
  }
  if (cardId.startsWith('chat:')) await openSession(cardId.slice(5));
}

/** Hosts with the chat side-panel surface open a session beside the page. */
type SidePanelChat = (surfaceId: 'chat', options: { sessionId: string }) => Promise<void>;

async function openSession(sessionId: string): Promise<boolean> {
  if (!sessionId) {
    toast('This card has no chat to open in OpenChamber.');
    render();
    return false;
  }
  try {
    if (surface === 'page') {
      try {
        await (host.openSurface as unknown as SidePanelChat)('chat', { sessionId });
        return true;
      } catch {
        // Hosts before the chat surface do not accept a session there. Fall back to the main chat.
      }
    }
    await host.openSession(sessionId);
    return true;
  } catch (error) {
    const message = error instanceof Error ? error.message : '';
    const unavailable = /not available|NO_SESSION|not found/i.test(message);
    toast(unavailable ? 'This chat is not available in OpenChamber.' : 'Could not open the chat.' + (message ? ' ' + message : ''));
    render();
    return false;
  }
}

async function handleAction(el: HTMLElement, event?: MouseEvent): Promise<void> {
  const act = el.dataset.act as string;
  switch (act) {
    case 'view': {
      userPickedView = true;
      view = el.dataset.view === 'list' ? 'list' : 'board';
      render();
      return;
    }
    case 'retry': {
      await checkService();
      render();
      return;
    }
    case 'scrim': {
      if (event?.target === el) closeRenameDialog();
      return;
    }
    case 'rename-save': {
      await saveRename();
      return;
    }
    case 'rename-cancel': {
      closeRenameDialog();
      return;
    }
    case 'archive-chat': {
      const sessionId = String(el.dataset.id ?? '').replace(/^chat:/, '');
      if (!sessionId) return;
      await archiveChat(sessionId, shiftHeld || !!event?.shiftKey);
      return;
    }
    case 'bulk-archive': {
      if (needsConfirm(el)) return;
      await bulkArchive(String(el.dataset.id ?? ''), shiftHeld || !!event?.shiftKey);
      return;
    }
    case 'mark-seen': {
      const column = String(el.dataset.id ?? '') as ColumnId;
      const next = markColumnSeen(transitions, column);
      if (next !== transitions) {
        transitions = next;
        setSpotlight(null);
        render();
      }
      return;
    }
    case 'column-read': {
      const ids = columnUnreadIds(String(el.dataset.id ?? ''));
      if (!ids.length) return;
      const res = await api('POST', '/chat/read', { sessionIds: ids });
      if (res.status === 200 && res.body?.ok) {
        // Remember each chat as read at its current update, here and in the other open frames.
        const read = new Set(ids);
        const marks: Record<string, number> = {};
        for (const list of chatSessions.values()) for (const s of list) if (read.has(s.id)) marks[s.id] = s.updatedAt;
        mergeReadMarks(marks);
        saveReadMarks();
        void api('POST', '/read-marks', { marks });
        toast(res.body.failed ? `Marked ${res.body.read} read; ${res.body.failed} could not be marked.` : `✓ Marked ${res.body.read} as read.`);
      } else {
        toast(String(res.body?.message ?? 'Could not mark the chats read. Check that OpenCode is running, then try again.'));
      }
      render();
      return;
    }
    case 'open-url': {
      const url = el.dataset.url;
      if (url) void host.openUrl(url).catch(() => {});
      return;
    }
    case 'older-chats': {
      await setOlderChats(true);
      return;
    }
    case 'unread-only': {
      await setUnreadOnly(!unreadOnly);
      return;
    }
    case 'clear-filters': {
      search = '';
      scheduleTranscriptSearch();
      repoFilter = '';
      if (unreadOnly) void setUnreadOnly(false);
      void host.storage.set(REPO_FILTER_KEY, '' as never).catch(() => {});
      void api('POST', '/repo-filter', { value: '' });
      render();
      return;
    }
    default:
      return;
  }
}

// ------------------------------------------------------------------ keyboard

function onKeydown(event: KeyboardEvent): void {
  const target = event.target as HTMLElement | null;
  const typing = !!target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT' || target.isContentEditable);
  if (cardMenuKey(event)) return;
  if (event.key === 'Enter' && target instanceof HTMLInputElement && target.dataset.input === 'rename-title') {
    event.preventDefault();
    void saveRename();
    return;
  }
  // The menu key or Shift+F10 on a focused card opens its menu.
  if (event.key === 'ContextMenu' || (event.shiftKey && event.key === 'F10')) {
    const card = target?.closest<HTMLElement>('.ct-card[data-card-id]');
    if (card) {
      event.preventDefault();
      openCardMenuFor(card);
      return;
    }
  }
  if (event.key === 'Escape') {
    if (renameDialog) {
      event.preventDefault();
      closeRenameDialog();
      return;
    }
    if (typing && target) {
      target.blur();
      return;
    }
    if (search) {
      search = '';
      scheduleTranscriptSearch();
      render();
    }
    return;
  }
  if (typing || event.metaKey || event.ctrlKey || event.altKey) return;
  if (renameDialog) return;
  const key = event.key;
  if (key === '/') {
    event.preventDefault();
    root.querySelector<HTMLInputElement>('.ct-search')?.focus();
    return;
  }
  if (key === 'j' || key === 'ArrowDown' || key === 'k' || key === 'ArrowUp') {
    if (!visibleIds.length) return;
    event.preventDefault();
    const at = selected ? visibleIds.indexOf(selected) : -1;
    const next = key === 'j' || key === 'ArrowDown' ? Math.min(visibleIds.length - 1, at + 1) : Math.max(0, at < 0 ? 0 : at - 1);
    selected = visibleIds[next] ?? null;
    render();
    return;
  }
  if (key === 'Enter' && selected) {
    event.preventDefault();
    void cardClick(selected);
    return;
  }
  if (/^[1-4]$/.test(key)) {
    // Same order as the columns: Needs you, Failed, Working, Done.
    const order = ['needs', 'failed', 'working', 'done'];
    const id = order[Number(key) - 1] as string;
    const first = sections(panelModels()).find((s) => s.id === id)?.models[0]?.id ?? null;
    if (first) {
      selected = first;
      render();
    }
  }
}
