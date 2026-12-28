// Publishes the built extension to the `release` branch, the one people install from:
//   https://github.com/<owner>/openchamber-control-tower.git#release
// The branch holds only what OpenChamber runs, one commit per version, and a `v<version>` tag
// pins each one. OpenChamber offers an update when `version` on the branch goes up, so the script
// refuses a version that is not newer. It writes the commit with git plumbing and never touches the
// working tree. It does not push.
//   bun run release
import { spawnSync } from 'node:child_process';
import { cpSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';

const BRANCH = 'release';

/** The files a git install needs: the manifest, the pages, the bundles, the docs and the icon license. */
export const SHIPPED = [
  'README.md',
  'ui/page/index.html',
  'ui/page/main.js',
  'ui/panel/index.html',
  'ui/panel/main.js',
  'build/service/main.js',
  'kit/icons/NOTICE.md',
  'kit/icons/LICENSE',
];

/** Compares two `major.minor.patch` versions; a pre-release (`-beta.1`) is older than its release. */
export function compareVersions(a: string, b: string): number {
  const parse = (v: string) => {
    const match = /^(\d+)\.(\d+)\.(\d+)(?:-(.+))?$/.exec(v.trim());
    if (!match) throw new Error(`"${v}" is not a version like 1.2.3. Fix version in package.json.`);
    return { nums: [Number(match[1]), Number(match[2]), Number(match[3])], pre: match[4] ?? null };
  };
  const x = parse(a);
  const y = parse(b);
  for (let i = 0; i < 3; i++) if (x.nums[i] !== y.nums[i]) return x.nums[i]! - y.nums[i]!;
  if (x.pre === y.pre) return 0;
  if (x.pre === null) return 1;
  if (y.pre === null) return -1;
  return x.pre.localeCompare(y.pre, undefined, { numeric: true });
}

/** The manifest as shipped: the same package without the development scripts and tools. */
export function shippedManifest(pkg: Record<string, unknown>): Record<string, unknown> {
  const { scripts: _scripts, devDependencies: _dev, ...rest } = pkg;
  return rest;
}

function git(args: string[], options: { env?: Record<string, string>; input?: string } = {}): string {
  const res = spawnSync('git', args, { encoding: 'utf8', env: { ...process.env, ...options.env }, input: options.input });
  if (res.status !== 0) throw new Error(`git ${args.join(' ')} failed: ${res.stderr.trim()}`);
  return res.stdout.trim();
}

function gitOk(args: string[]): boolean {
  return spawnSync('git', args, { encoding: 'utf8' }).status === 0;
}

function run(command: string, args: string[]): void {
  const res = spawnSync(command, args, { stdio: 'inherit' });
  if (res.status !== 0) throw new Error(`${command} ${args.join(' ')} failed.`);
}

function main(): void {
  if (git(['status', '--porcelain'])) throw new Error('The working tree has changes. Commit or stash them, then run the release again.');
  const pkg = JSON.parse(readFileSync('package.json', 'utf8')) as Record<string, unknown>;
  const version = String(pkg.version ?? '');
  const previous = gitOk(['rev-parse', '--verify', '--quiet', `refs/heads/${BRANCH}`])
    ? String((JSON.parse(git(['show', `${BRANCH}:package.json`])) as { version?: unknown }).version ?? '0.0.0')
    : null;
  if (previous !== null && compareVersions(version, previous) <= 0) {
    throw new Error(`version ${version} is not newer than ${previous} on ${BRANCH}. OpenChamber offers no update for it. Bump version in package.json first.`);
  }
  if (gitOk(['rev-parse', '--verify', '--quiet', `refs/tags/v${version}`]))
    throw new Error(`Tag v${version} already exists. Bump version in package.json first.`);

  // The check rebuilds the bundles; a clean tree after it proves the committed bundles are current.
  run('bun', ['run', 'check']);
  if (git(['status', '--porcelain'])) throw new Error('The build changed committed files. Commit the rebuilt bundles, then run the release again.');

  // Check the exact folder people will install.
  const stage = mkdtempSync(join(tmpdir(), 'control-tower-release-'));
  try {
    for (const file of SHIPPED) {
      mkdirSync(dirname(join(stage, file)), { recursive: true });
      cpSync(file, join(stage, file));
    }
    writeFileSync(join(stage, 'package.json'), `${JSON.stringify(shippedManifest(pkg), null, 2)}\n`);
    run('bun', ['x', 'openchamber-guest-check', stage]);

    // Write the tree through a private index, so the working tree and the real index stay as they are.
    const env = { GIT_INDEX_FILE: join(stage, '.release-index') };
    for (const file of [...SHIPPED, 'package.json']) {
      const blob = git(['hash-object', '-w', join(stage, file)]);
      git(['update-index', '--add', '--cacheinfo', `100644,${blob},${file}`], { env });
    }
    const tree = git(['write-tree'], { env });
    const source = git(['rev-parse', '--short', 'HEAD']);
    const parent = previous !== null ? ['-p', `refs/heads/${BRANCH}`] : [];
    const commit = git(['commit-tree', tree, ...parent], { input: `Control Tower ${version}\n\nBuilt from ${source}.\n` });
    git(['update-ref', `refs/heads/${BRANCH}`, commit]);
    git(['tag', `v${version}`, commit]);
    console.log(`\nPublished ${version} to ${BRANCH} (${commit.slice(0, 7)}), tagged v${version}.`);
    console.log(`Push it with: git push origin ${BRANCH} v${version}`);
  } finally {
    rmSync(stage, { recursive: true, force: true });
  }
}

if (import.meta.main) {
  try {
    main();
  } catch (error) {
    console.error(`release: ${error instanceof Error ? error.message : String(error)}`);
    process.exit(1);
  }
}
