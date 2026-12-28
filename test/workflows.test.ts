// Checks that the workflows stay safe to run on a public repository: anyone can open a pull request
// from a fork. Each workflow is read with a YAML parser, so anchors and aliases count as GitHub
// reads them. Every rule also runs against a synthetic bad workflow, to prove it refuses it.
import { describe, expect, test } from 'bun:test';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

type Tree = Record<string, unknown>;

const dir = join(import.meta.dir, '..', '.github', 'workflows');
const workflows = readdirSync(dir)
  .filter((name) => /\.ya?ml$/.test(name))
  .map((name) => [name, Bun.YAML.parse(readFileSync(join(dir, name), 'utf8')) as Tree] as const);

// Events that run with the base branch's secrets and a write token while an outsider can start them.
const PRIVILEGED = ['pull_request_target', 'workflow_run', 'issue_comment', 'issues', 'discussion', 'discussion_comment', 'watch', 'fork'];
const PINNED = /^[^@\s]+@[0-9a-f]{40}$/;

function events(wf: Tree): string[] {
  const on = wf.on ?? wf.true; // YAML 1.1 parsers read a bare `on` key as true.
  if (typeof on === 'string') return [on];
  if (Array.isArray(on)) return on.map(String);
  return on && typeof on === 'object' ? Object.keys(on) : [];
}

function jobs(wf: Tree): Array<[string, Tree]> {
  return Object.entries((wf.jobs ?? {}) as Record<string, Tree>);
}

function steps(job: Tree): Tree[] {
  return Array.isArray(job.steps) ? (job.steps as Tree[]) : [];
}

/** Why a workflow is unsafe, one line per problem. An empty list passes. */
function workflowProblems(wf: Tree): string[] {
  const problems: string[] = [];
  const on = events(wf);
  if (!on.length) problems.push('it names no event');
  for (const event of on) if (PRIVILEGED.includes(event)) problems.push(`it runs on ${event}, which gives outsiders a write token and secrets`);
  if (!('permissions' in wf)) problems.push('it does not declare top-level permissions');
  const forPullRequests = on.includes('pull_request');
  for (const [name, job] of jobs(wf)) {
    if (typeof job['timeout-minutes'] !== 'number') problems.push(`job ${name} has no timeout-minutes`);
    const uses = [job.uses, ...steps(job).map((step) => step.uses)].filter((u): u is string => typeof u === 'string');
    for (const u of uses) if (!u.startsWith('./') && !PINNED.test(u)) problems.push(`job ${name} uses ${u}, which is not pinned to a full commit SHA`);
    for (const step of steps(job)) {
      if (typeof step.uses === 'string' && step.uses.startsWith('actions/checkout@')) {
        const withs = (step.with ?? {}) as Tree;
        if (withs['persist-credentials'] !== false) problems.push(`job ${name} checks out without persist-credentials: false`);
      }
    }
    if (forPullRequests && (job.secrets === 'inherit' || /\bsecrets\s*[.[]/.test(JSON.stringify(job)))) {
      problems.push(`job ${name} reads a secret in a workflow that pull requests run`);
    }
  }
  return problems;
}

const SHA = 'a'.repeat(40);
const goodJob = { 'runs-on': 'ubuntu-latest', 'timeout-minutes': 5, steps: [{ uses: `actions/checkout@${SHA}`, with: { 'persist-credentials': false } }] };
const good = { on: { pull_request: null }, permissions: { contents: 'read' }, jobs: { check: goodJob } };

describe('workflows', () => {
  test.each(workflows)('%s is safe for a public repository', (_name, wf) => {
    expect(workflowProblems(wf)).toEqual([]);
  });

  test.each([
    ['a safe workflow', good, null],
    ['pull_request_target', { ...good, on: { pull_request_target: null } }, 'runs on pull_request_target'],
    ['workflow_run', { ...good, on: ['workflow_run'] }, 'runs on workflow_run'],
    ['no top-level permissions', { on: good.on, jobs: good.jobs }, 'top-level permissions'],
    ['no timeout', { ...good, jobs: { check: { ...goodJob, 'timeout-minutes': undefined } } }, 'no timeout-minutes'],
    [
      'an action pinned to a tag',
      { ...good, jobs: { check: { ...goodJob, steps: [{ uses: 'actions/checkout@v4', with: { 'persist-credentials': false } }] } } },
      'not pinned',
    ],
    [
      'a reusable workflow pinned to a branch',
      { ...good, jobs: { check: { 'timeout-minutes': 5, uses: 'owner/repo/.github/workflows/x.yml@main' } } },
      'not pinned',
    ],
    ['a checkout that keeps the token', { ...good, jobs: { check: { ...goodJob, steps: [{ uses: `actions/checkout@${SHA}` }] } } }, 'persist-credentials'],
    ['a secret in a pull request job', { ...good, jobs: { check: { ...goodJob, env: { KEY: '${{ secrets.KEY }}' } } } }, 'reads a secret'],
    [
      'inherited secrets in a pull request job',
      { ...good, jobs: { check: { 'timeout-minutes': 5, uses: `o/r/.github/workflows/x.yml@${SHA}`, secrets: 'inherit' } } },
      'reads a secret',
    ],
  ] as const)('refuses: %s', (_name, wf, problem) => {
    const problems = workflowProblems(wf as unknown as Tree);
    if (problem === null) expect(problems).toEqual([]);
    else expect(problems.join('\n')).toContain(problem);
  });
});
