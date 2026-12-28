// Pure mapping from OpenChamber chats to kit cards and columns.
import { describe, expect, test } from 'bun:test';
import {
  buildSections,
  chatModel,
  columnOf,
  defaultView,
  REPO_COLORS,
  repoColorFor,
  repoColorMap,
  sortBoardModels,
  treeActivity,
} from '../src/shared/model.ts';
import type { CardModel } from '../kit/types.ts';

const NOW = 1_800_000_000_000;

describe('repository colours', () => {
  test('repoColorMap hashes each repository key deterministically into the palette', () => {
    const key = '/repos/billing-api/.git';
    const color = repoColorFor(key);
    expect(REPO_COLORS).toContain(color as (typeof REPO_COLORS)[number]);
    expect(repoColorFor(key)).toBe(color);
    const map = repoColorMap([
      { key, name: 'billing-api' },
      { key: '/repos/other/.git', name: 'other' },
    ]);
    expect(map.get(key)).toBe(color);
    expect(map.get('/repos/other/.git')).toBe(repoColorFor('/repos/other/.git'));
  });
  test('a repository keeps its colour when other repositories enter or leave the board', () => {
    const alpha = { key: '/repos/zeta/.git', name: 'zeta' };
    const beta = { key: '/repos/alpha/.git', name: 'alpha' };
    const gamma = { key: '/repos/gamma/.git', name: 'gamma' };
    const alone = repoColorMap([alpha]);
    const together = repoColorMap([gamma, alpha, beta]);
    const reversed = repoColorMap([beta, gamma, alpha]);
    expect(together.get(alpha.key)!).toBe(alone.get(alpha.key)!);
    expect([...together]).toEqual([...reversed]);
    for (const entry of together) expect(REPO_COLORS).toContain(entry[1] as (typeof REPO_COLORS)[number]);
  });
});

describe('stable board ordering', () => {
  const card = (id: string, state: string) => ({
    ...chatModel({ id, title: id, activity: 'idle', outcome: null, updatedAt: NOW }, 'web-app', NOW),
    id,
    state: state as CardModel['state'],
  });
  test('Working sorts by started time with an id tiebreaker and ignores progress-tick updates', () => {
    const models = [card('old', 'working'), card('b', 'working'), card('a', 'working')];
    const times: Record<string, { started: number; updated: number }> = {
      old: { started: 100, updated: 900 },
      b: { started: 300, updated: 100 },
      a: { started: 300, updated: 200 },
    };
    const order = (nextTimes: typeof times) => sortBoardModels(models, (m) => nextTimes[m.id]!).map((m) => m.id);
    expect(order(times)).toEqual(['a', 'b', 'old']);
    // A progress tick raises only updated: the column order must not jump.
    const ticked = { ...times, old: { started: 100, updated: 9999 }, a: { started: 300, updated: 9999 } };
    expect(order(ticked)).toEqual(['a', 'b', 'old']);
  });
  test('other columns show the most recently updated card first, with an id tiebreaker', () => {
    const models = [card('old', 'done'), card('new', 'done'), card('b', 'failed'), card('a', 'failed')];
    const times: Record<string, { started: number; updated: number }> = {
      old: { started: 500, updated: 100 },
      new: { started: 100, updated: 400 },
      b: { started: 100, updated: 300 },
      a: { started: 100, updated: 300 },
    };
    const sorted = sortBoardModels(models, (m) => times[m.id]!).map((m) => m.id);
    expect(sorted.filter((id) => id === 'new' || id === 'old')).toEqual(['new', 'old']);
    expect(sorted.filter((id) => id === 'a' || id === 'b')).toEqual(['a', 'b']);
  });
});

describe('columns', () => {
  const chat = { id: 'ses_1', title: 'A chat', activity: 'idle' as const, outcome: null, updatedAt: NOW };
  test.each([
    ['no chats', []],
    ['one waiting chat', [chatModel({ ...chat, activity: 'waiting-question' }, 'web-app', NOW)]],
  ] as const)('the board always has the four columns, without snooze, with %s', (_name, models) => {
    const sections = buildSections([...models]);
    expect(sections.map((s) => s.title)).toEqual(['Needs you', 'Failed', 'Working', 'Done']);
    expect(sections.every((s) => s.snooze === false)).toBe(true);
  });
});

describe('default view', () => {
  test.each([
    [false, 'list', 'list'],
    [false, 'board', 'board'],
    [false, null, 'board'],
    [true, 'list', 'board'],
  ] as const)('phone %p with setting %p opens %p', (phone, preferred, want) => {
    expect(defaultView(phone, preferred)).toBe(want);
  });
});

describe('chat cards', () => {
  const chat = { id: 'ses_1', title: 'Fix the login page', activity: 'idle' as const, outcome: 'completed' as const, updatedAt: NOW - 5 * 60000 };
  test('each chat state maps to a column and a plain reason', () => {
    for (const [patch, column, reason] of [
      [{ activity: 'waiting-question' }, 'needs', 'Waiting for your answer.'],
      [{ activity: 'waiting-permission' }, 'needs', 'Waiting for your permission.'],
      [{ activity: 'running', tool: { name: 'edit', target: 'src/login.ts' } }, 'working', 'Working…'],
      [{ activity: 'retrying', tool: null }, 'working', 'Working…'],
      [{ activity: 'idle', outcome: 'failed' }, 'failed', 'The last turn failed. Open the chat to see why.'],
      [{ activity: 'idle', outcome: 'completed' }, 'done', ''],
    ] as const) {
      const m = chatModel({ ...chat, ...patch }, 'web-app', NOW);
      expect([columnOf(m), m.reason]).toEqual([column, reason]);
    }
    const m = chatModel({ ...chat, unread: true }, 'web-app', NOW);
    expect(m.id).toBe('chat:ses_1');
    expect(m.targetId).toBe('ses_1');
    expect(m.meta).toBe('web-app · 5m');
    expect(m.chips).toEqual([{ kind: 'unread', label: 'Unread' }]);
    expect(m.actions).toBeUndefined();
    // Every chat offers archive or delete, whatever its state.
    const archive = { label: 'Archive chat', deleteLabel: 'Delete chat', act: 'archive-chat' };
    for (const [patch, expected] of [
      [{ activity: 'idle', outcome: 'completed' }, archive],
      [{ activity: 'idle', outcome: 'failed' }, archive],
      [{ activity: 'running' }, archive],
      [{ activity: 'waiting-question' }, archive],
    ] as const) {
      expect(chatModel({ ...chat, ...patch }, 'web-app', NOW).archive as unknown).toEqual(expected);
    }
  });
  test('a chat takes the strongest activity of the sessions under it, at any depth', () => {
    const tree = (child: string, grandchild: string, root = 'idle') =>
      [
        { id: 'ses_root', parentId: null, activity: root },
        { id: 'ses_run', parentId: 'ses_root', activity: child },
        { id: 'ses_builder', parentId: 'ses_run', activity: grandchild },
        { id: 'ses_other', parentId: null, activity: 'running' },
      ] as Parameters<typeof treeActivity>[1];
    for (const [sessions, expected] of [
      [tree('idle', 'idle'), 'idle'],
      [tree('idle', 'running'), 'running'],
      [tree('retrying', 'idle'), 'retrying'],
      [tree('running', 'waiting-permission'), 'waiting-permission'],
      [tree('running', 'idle', 'waiting-question'), 'waiting-question'],
      [
        [
          { id: 'ses_root', parentId: null, activity: 'idle' },
          { id: 'ses_loop', parentId: 'ses_loop', activity: 'running' },
        ],
        'idle',
      ],
    ] as const) {
      expect(treeActivity('ses_root', sessions)).toBe(expected);
    }
    expect(columnOf(chatModel({ ...chat, activity: treeActivity('ses_root', tree('idle', 'running')) }, 'web-app', NOW))).toBe('working');
  });
});
