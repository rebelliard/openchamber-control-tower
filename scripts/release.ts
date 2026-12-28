// Releases Control Tower. People install the `release` branch:
//   https://github.com/<owner>/openchamber-control-tower.git#release
// That branch holds only what OpenChamber runs, one commit per version. OpenChamber offers an update
// when `version` on it goes up, so every step refuses a version that is not newer.
//
//   bun run release                        Checks the tree, then tags HEAD as v<version>. Push the tag;
//                                          the release workflow publishes it.
//   bun run scripts/release.ts verify <tag> [<branch ref>]
//                                          The tag names package.json's version, and that version is
//                                          newer than the one the release branch holds.
//   bun run scripts/release.ts stage <dir> Writes the shipped files to <dir>.
//   bun run scripts/release.ts commit <dir> [<parent ref>]
//                                          Commits <dir> as the next release commit, without touching the
//                                          working tree or the index, and prints its id.
import { spawnSync } from 'node:child_process';
import { cpSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';

/** The files a git install needs: the manifest, the pages, the bundles, the docs, the license and the icon license. */
export const SHIPPED = [
  'README.md',
  'LICENSE',
  'ui/page/index.html',
  'ui/page/main.js',
  'ui/panel/index.html',
  'ui/panel/main.js',
  'build/service/main.js',
  'kit/icons/NOTICE.md',
  'kit/icons/LICENSE',
];

function parseVersion(v: string): { nums: number[]; pre: string | null } {
  const match = /^(\d+)\.(\d+)\.(\d+)(?:-(.+))?$/.exec(v.trim());
  if (!match) throw new Error(`"${v}" is not a version like 1.2.3. Fix version in package.json.`);
  return { nums: [Number(match[1]), Number(match[2]), Number(match[3])], pre: match[4] ?? null };
}

/** Compares two `major.minor.patch` versions; a pre-release (`-beta.1`) is older than its release. */
export function compareVersions(a: string, b: string): number {
  const x = parseVersion(a);
  const y = parseVersion(b);
  for (let i = 0; i < 3; i++) if (x.nums[i] !== y.nums[i]) return x.nums[i]! - y.nums[i]!;
  if (x.pre === y.pre) return 0;
  if (x.pre === null) return 1;
  if (y.pre === null) return -1;
  return x.pre.localeCompare(y.pre, undefined, { numeric: true });
}

/** The newest version among `v*` tags, or null when there is none. Tags that are not versions are skipped. */
export function newestTaggedVersion(tags: string[]): string | null {
  let newest: string | null = null;
  for (const tag of tags) {
    const version = tag.startsWith('v') ? tag.slice(1) : '';
    try {
      parseVersion(version);
    } catch {
      continue;
    }
    if (newest === null || compareVersions(version, newest) > 0) newest = version;
  }
  return newest;
}

/** Why a release of `version` from `tag` must not go out, or null when it may. */
export function releaseProblem(tag: string, version: string, published: string | null): string | null {
  if (tag !== `v${version}`) return `Tag ${tag} does not match version ${version} in package.json. Tag v${version} instead.`;
  if (published !== null && compareVersions(version, published) <= 0) {
    return `version ${version} is not newer than ${published} on the release branch. OpenChamber offers no update for it. Raise version in package.json.`;
  }
  return null;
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

function readPackage(): Record<string, unknown> {
  return JSON.parse(readFileSync('package.json', 'utf8')) as Record<string, unknown>;
}

/** The version the release branch holds, or null before the first release. */
function publishedVersion(ref: string): string | null {
  if (!gitOk(['rev-parse', '--verify', '--quiet', `${ref}^{commit}`])) return null;
  return String((JSON.parse(git(['show', `${ref}:package.json`])) as { version?: unknown }).version ?? '0.0.0');
}

function prepare(): void {
  if (git(['status', '--porcelain'])) throw new Error('The working tree has changes. Commit or stash them, then run the release again.');
  const version = String(readPackage().version ?? '');
  const tagged = newestTaggedVersion(git(['tag', '--list', 'v*']).split('\n').filter(Boolean));
  const problem = releaseProblem(`v${version}`, version, tagged);
  if (problem) throw new Error(problem.replace('on the release branch', 'in the newest tag'));
  // The check rebuilds the bundles; a clean tree after it proves the committed bundles are current.
  run('bun', ['run', 'check']);
  if (git(['status', '--porcelain'])) throw new Error('The build changed committed files. Commit the rebuilt bundles, then run the release again.');
  git(['tag', '-a', `v${version}`, '-m', `Control Tower ${version}`]);
  console.log(`\nTagged v${version}. Push it, and the release workflow publishes it:\n  git push origin HEAD v${version}`);
}

function verify(tag: string, branchRef: string): void {
  const problem = releaseProblem(tag, String(readPackage().version ?? ''), publishedVersion(branchRef));
  if (problem) throw new Error(problem);
}

function stage(dir: string): void {
  for (const file of SHIPPED) {
    mkdirSync(dirname(join(dir, file)), { recursive: true });
    cpSync(file, join(dir, file));
  }
  writeFileSync(join(dir, 'package.json'), `${JSON.stringify(shippedManifest(readPackage()), null, 2)}\n`);
}

function commit(dir: string, parentRef: string): void {
  // A private index keeps the working tree and the real index as they are.
  const env = { GIT_INDEX_FILE: join(dir, '..', `.release-index-${process.pid}`) };
  try {
    for (const file of [...SHIPPED, 'package.json']) {
      const blob = git(['hash-object', '-w', join(dir, file)]);
      git(['update-index', '--add', '--cacheinfo', `100644,${blob},${file}`], { env });
    }
    const tree = git(['write-tree'], { env });
    const version = String((JSON.parse(readFileSync(join(dir, 'package.json'), 'utf8')) as { version?: unknown }).version);
    const parent = parentRef && gitOk(['rev-parse', '--verify', '--quiet', `${parentRef}^{commit}`]) ? ['-p', git(['rev-parse', `${parentRef}^{commit}`])] : [];
    const source = git(['rev-parse', '--short', 'HEAD']);
    console.log(git(['commit-tree', tree, ...parent], { input: `Control Tower ${version}\n\nBuilt from ${source}.\n` }));
  } finally {
    spawnSync('rm', ['-f', env.GIT_INDEX_FILE]);
  }
}

if (import.meta.main) {
  const [command, ...args] = process.argv.slice(2);
  try {
    if (!command) prepare();
    else if (command === 'verify' && args[0]) verify(args[0], args[1] ?? 'refs/remotes/origin/release');
    else if (command === 'stage' && args[0]) stage(args[0]);
    else if (command === 'commit' && args[0]) commit(args[0], args[1] ?? '');
    else throw new Error('Usage: release.ts [verify <tag> [<branch ref>] | stage <dir> | commit <dir> [<parent ref>]]');
  } catch (error) {
    console.error(`release: ${error instanceof Error ? error.message : String(error)}`);
    process.exit(1);
  }
}
