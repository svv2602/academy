import { describe, expect, it } from 'vitest';
import { execFileSync } from 'node:child_process';
import { NO_GIT, sameCommit, sourceCommit } from './commit.mjs';

const FULL = '7ff2855694355c967f7f8033817d2361fcc75be9';

describe('the commit a build shows and the commit of the sources', () => {
  it('seven and eight characters of one commit are that commit', () => {
    expect(sameCommit('7ff2855', FULL)).toBe(true);
    expect(sameCommit('7ff28556', FULL)).toBe(true);
    expect(sameCommit(FULL, FULL)).toBe(true);
  });

  it('another commit is not, even one that shares a beginning shorter than seven', () => {
    expect(sameCommit('7ff2856', FULL)).toBe(false);
    expect(sameCommit('7ff28557', FULL)).toBe(false);
    expect(sameCommit('7ff285', FULL)).toBe(false);
    expect(sameCommit('', FULL)).toBe(false);
    expect(sameCommit(null, FULL)).toBe(false);
    expect(sameCommit('7FF2855', FULL)).toBe(false);
  });

  it('"no-git" is the same only as "no-git"', () => {
    expect(sameCommit(NO_GIT, NO_GIT)).toBe(true);
    expect(sameCommit(NO_GIT, FULL)).toBe(false);
    expect(sameCommit('7ff2855', NO_GIT)).toBe(false);
  });

  it('reads the sources in full, and "no-git" outside a repository', () => {
    const head = execFileSync('git', ['rev-parse', 'HEAD'], { encoding: 'utf8' }).trim();
    expect(sourceCommit(process.cwd())).toBe(head);
    expect(sameCommit(head.slice(0, 7), sourceCommit(process.cwd()))).toBe(true);
    expect(sourceCommit('/')).toBe(NO_GIT);
  });
});
