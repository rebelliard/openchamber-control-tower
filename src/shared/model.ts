// Pure mapping from OpenChamber chats to the kit's card models and sections. No DOM, no host.
import type { Section } from '../../kit/columns.ts';
import type { CardModel, StateId, Tone } from '../../kit/types.ts';

/** Twelve distinguishable colours for repository folder icons and card accents. */
export const REPO_COLORS = [
  '#e5484d', '#f76b15', '#d6a312', '#8bbf2f', '#30a46c', '#12a594',
  '#0ea5e9', '#3e63dd', '#6e56cf', '#8e4ec6', '#d6409f', '#ad7f58',
] as const;

/** A deterministic palette colour for a repository key: the same key always gets the same colour. */
export function repoColorFor(key: string): string {
  let hash = 2166136261;
  for (let index = 0; index < key.length; index++) {
    hash ^= key.charCodeAt(index);
    hash = Math.imul(hash, 16777619);
  }
  return REPO_COLORS[(hash >>> 0) % REPO_COLORS.length]!;
}

/** One stable colour per repository key. Other repositories entering or leaving never change it. */
export function repoColorMap(repos: ReadonlyArray<{ key: string; name: string }>): Map<string, string> {
  return new Map(
    [...repos]
      .sort((a, b) => a.key.localeCompare(b.key) || a.name.localeCompare(b.name))
      .map((repo) => [repo.key, repoColorFor(repo.key)]),
  );
}

export function formatAge(ms: number): string {
  if (!Number.isFinite(ms) || ms < 0) return 'now';
  const minutes = Math.floor(ms / 60000);
  if (minutes < 1) return 'now';
  if (minutes < 60) return `${minutes}m`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h`;
  return `${Math.floor(hours / 24)}d`;
}

/** An OpenChamber chat, as the session list gives it. */
export type ChatSession = {
  id: string;
  title: string;
  activity: 'unknown' | 'idle' | 'running' | 'retrying' | 'waiting-permission' | 'waiting-question';
  outcome: 'completed' | 'failed' | null;
  updatedAt: number;
  unread?: boolean;
  tool?: { name: string; target: string | null } | null;
};

type ChatActivity = ChatSession['activity'];
const ACTIVITY_RANK: Record<ChatActivity, number> = { 'waiting-permission': 3, 'waiting-question': 3, running: 2, retrying: 2, idle: 0, unknown: 0 };

/**
 * A chat's live activity with the sessions under it at any depth: a subagent that still works or
 * waits keeps the chat out of Done.
 */
export function treeActivity(rootId: string, sessions: ReadonlyArray<{ id: string; parentId: string | null; activity: ChatActivity }>): ChatActivity {
  const children = new Map<string, Array<(typeof sessions)[number]>>();
  let root: (typeof sessions)[number] | undefined;
  for (const session of sessions) {
    if (session.id === rootId) root = session;
    if (session.parentId) children.set(session.parentId, [...(children.get(session.parentId) ?? []), session]);
  }
  let best: ChatActivity = root?.activity ?? 'unknown';
  const seen = new Set([rootId]);
  const queue = [...(children.get(rootId) ?? [])];
  while (queue.length) {
    const session = queue.shift()!;
    if (seen.has(session.id)) continue;
    seen.add(session.id);
    if (ACTIVITY_RANK[session.activity] > ACTIVITY_RANK[best]) best = session.activity;
    queue.push(...(children.get(session.id) ?? []));
  }
  return best;
}

export type ColumnId = 'needs' | 'failed' | 'working' | 'done';

/** The fixed icon, tone and title of each column, shared by columns, cards, ghosts and pills. */
export const COLUMN_META: Record<ColumnId, { title: string; icon: string; tone: Tone }> = {
  needs: { title: 'Needs you', icon: 'question-line', tone: 'warning' },
  failed: { title: 'Failed', icon: 'error-warning-line', tone: 'error' },
  working: { title: 'Working', icon: 'loader-4-line', tone: 'info' },
  done: { title: 'Done', icon: 'checkbox-circle-line', tone: 'success' },
};

export const COLUMN_ORDER: ColumnId[] = ['needs', 'failed', 'working', 'done'];

/** A chat's card in plain words: its column from its live state, and what it does now. */
export function chatModel(session: ChatSession, projectName: string, now = Date.now()): CardModel {
  const waiting = session.activity === 'waiting-question' || session.activity === 'waiting-permission';
  const running = session.activity === 'running' || session.activity === 'retrying';
  const key: ColumnId = waiting ? 'needs' : running ? 'working' : session.outcome === 'failed' ? 'failed' : 'done';
  const info = COLUMN_META[key];
  const reason = waiting
    ? session.activity === 'waiting-permission'
      ? 'Waiting for your permission.'
      : 'Waiting for your answer.'
    : running
      ? 'Working…'
      : key === 'failed'
        ? 'The last turn failed. Open the chat to see why.'
        : '';
  const age = session.updatedAt ? formatAge(now - session.updatedAt) : null;
  return {
    id: `chat:${session.id}`,
    targetId: session.id,
    state: key as StateId,
    stateLabel: info.title,
    tone: info.tone,
    icon: info.icon,
    title: session.title || 'Untitled chat',
    meta: [projectName, age].filter(Boolean).join(' · '),
    ...(projectName ? { metaIcon: 'folder-line' } : {}),
    reason,
    reasonTone: key === 'failed' ? 'error' : waiting ? 'warning' : 'muted',
    ...(session.unread ? { chips: [{ kind: 'unread', label: 'Unread' }] } : {}),
    // Every chat offers archive, or delete while Shift is held, like the sidebar.
    archive: { label: 'Archive chat', deleteLabel: 'Delete chat', act: 'archive-chat' },
  };
}

/** The column a card belongs to. */
export function columnOf(model: Pick<CardModel, 'state'>): ColumnId {
  const s = model.state as string;
  if (s === 'needs') return 'needs';
  if (s === 'failed') return 'failed';
  if (s === 'working') return 'working';
  return 'done';
}

export type BoardSortTimes = { started?: number | null; updated?: number | null };

/** Stable order inside every column: Working uses the chat's start time (id tiebreak), so updates
 *  never move cards. Other columns show the most recent update first. */
export function sortBoardModels<T extends Pick<CardModel, 'id' | 'state'>>(models: readonly T[], times: (model: T) => BoardSortTimes): T[] {
  const rank = new Map<ColumnId, number>(COLUMN_ORDER.map((id, index) => [id, index]));
  const numeric = (value: number | null | undefined) => (typeof value === 'number' && Number.isFinite(value) ? value : 0);
  return [...models].sort((a, b) => {
    const ca = columnOf(a);
    const cb = columnOf(b);
    if (ca !== cb) return (rank.get(ca) ?? 0) - (rank.get(cb) ?? 0);
    const ta = times(a);
    const tb = times(b);
    if (ca === 'working') {
      const started = numeric(tb.started) - numeric(ta.started);
      if (started) return started;
    } else {
      const updated = numeric(tb.updated) - numeric(ta.updated);
      if (updated) return updated;
    }
    return a.id.localeCompare(b.id);
  });
}

/** The four columns, in order, each with its cards. */
export function buildSections(models: CardModel[], options: { selected?: string | null } = {}): Section[] {
  const groups = COLUMN_ORDER.map((id) => ({ id, ...COLUMN_META[id], models: [] as CardModel[] }));
  for (const model of models) groups.find((g) => g.id === columnOf(model))?.models.push(model);
  return groups.map((g) => ({ id: g.id, title: g.title, tone: g.tone, icon: g.icon, models: g.models, selected: options.selected ?? null, snooze: false }));
}

/** The view a freshly opened page shows: the desktop default (Board or List), and Board on a phone. */
export function defaultView(phone: boolean, preferred: string | null | undefined): 'board' | 'list' {
  if (phone) return 'board';
  return preferred === 'list' ? 'list' : 'board';
}
