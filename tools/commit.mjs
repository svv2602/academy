// The commit of the sources and the one a build shows in the parents' section (TECH-10), told the same or not.
// The build stamps `git rev-parse --short HEAD` (vite.config.ts), and that number is not of a fixed length: git makes it
// a character longer as soon as its seven characters name more than one object of the store. A copy that has fetched
// more objects since the build ("7ff2855" in the build, "7ff28556" now) is still at the same commit, so the sources are
// read in full and the shown number must be its beginning.
import { execFileSync } from 'node:child_process';

export const NO_GIT = 'no-git';
const FULL = /^(?:[0-9a-f]{40}|[0-9a-f]{64})$/;
const SHORT = /^[0-9a-f]{7,64}$/;

/** The full commit number of the sources in `cwd`, or "no-git" where git gives none. */
export function sourceCommit(cwd) {
  try {
    const out = execFileSync('git', ['rev-parse', 'HEAD'], { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim();
    return FULL.test(out) ? out : NO_GIT;
  } catch { return NO_GIT; }
}

/**
 * Whether the number a build shows is of the commit `sources` (a full number, or "no-git"): the beginning of it, at least
 * seven characters long. "no-git" is the same only as "no-git".
 */
export function sameCommit(shown, sources) {
  if (shown === NO_GIT || sources === NO_GIT) return shown === sources;
  return typeof shown === 'string' && typeof sources === 'string' && SHORT.test(shown) && SHORT.test(sources) && sources.startsWith(shown);
}
