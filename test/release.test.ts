// The release script's rules: which version is newer, what ships, and what the shipped manifest keeps.
import { describe, expect, test } from 'bun:test';
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { SHIPPED, compareVersions, newestTaggedVersion, releaseProblem, shippedManifest } from '../scripts/release.ts';

describe('release', () => {
  test.each([
    ['0.1.1', '0.1.0', 1],
    ['0.2.0', '0.1.9', 1],
    ['1.0.0', '0.9.9', 1],
    ['0.10.0', '0.9.0', 1],
    ['0.1.0', '0.1.0', 0],
    ['0.1.0', '0.1.1', -1],
    ['1.0.0', '1.0.0-beta.2', 1],
    ['1.0.0-beta.10', '1.0.0-beta.2', 1],
  ] as const)('%s against %s', (a, b, sign) => {
    expect(Math.sign(compareVersions(a, b))).toBe(sign);
  });

  test.each([['1.0'], ['v1.0.0'], ['']])('refuses %p as a version', (bad) => {
    expect(() => compareVersions(bad, '0.1.0')).toThrow('Fix version in package.json');
  });

  test('every shipped file exists', () => {
    for (const file of SHIPPED) expect(existsSync(join(import.meta.dir, '..', file))).toBe(true);
  });

  test('the shipped manifest drops the development scripts and tools, and keeps the rest', () => {
    const pkg = { name: 'x', version: '1.0.0', openchamber: { id: 'x' }, scripts: { build: 'b' }, devDependencies: { t: '1' } };
    expect(shippedManifest(pkg)).toEqual({ name: 'x', version: '1.0.0', openchamber: { id: 'x' } });
  });

  test.each([
    ['no tags', [], null],
    ['the newest version wins, not the last tag', ['v0.2.0', 'v0.10.0', 'v0.9.1'], '0.10.0'],
    ['a release beats its pre-release', ['v1.0.0-beta.3', 'v1.0.0'], '1.0.0'],
    ['tags that are not versions are skipped', ['latest', 'v1', 'vnext', 'v0.1.0'], '0.1.0'],
  ] as const)('newest tag: %s', (_name, tags, want) => {
    expect(newestTaggedVersion([...tags])).toBe(want);
  });

  test.each([
    ['the first release', 'v0.1.0', '0.1.0', null, null],
    ['a newer version', 'v0.2.0', '0.2.0', '0.1.0', null],
    ['a tag that does not match package.json', 'v0.2.0', '0.1.0', null, 'does not match version 0.1.0'],
    ['the version already published', 'v0.1.0', '0.1.0', '0.1.0', 'not newer than 0.1.0'],
    ['an older version', 'v0.1.0', '0.1.0', '0.2.0', 'not newer than 0.2.0'],
  ] as const)('release check: %s', (_name, tag, version, published, problem) => {
    const got = releaseProblem(tag, version, published);
    if (problem === null) expect(got).toBeNull();
    else expect(got).toContain(problem);
  });
});
