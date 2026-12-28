// The release script's rules: which version is newer, what ships, and what the shipped manifest keeps.
import { describe, expect, test } from 'bun:test';
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { SHIPPED, compareVersions, shippedManifest } from '../scripts/release.ts';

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
});
