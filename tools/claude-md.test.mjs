// The rules of the project are split (the customer's word of 2026-12-09: «Сокращение CLAUDE.md - делаем»): the root
// CLAUDE.md, which every session and agent reads whole, keeps the rules of work only; what describes a mechanic, a world
// or a block of the walkthrough lies in the CLAUDE.md of the folder it describes (Claude Code reads such a file when a
// session reads the files of its folder). Here: the root stays small, and its pointer names exactly the CLAUDE.md files
// there are.
import { describe, expect, it } from 'vitest';
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
/** The size of the root CLAUDE.md, in bytes. */
export const ROOT_MAX = 30 * 1024;
/** Folders not searched for CLAUDE.md files: not ours, or made by the tools. */
const SKIP = new Set(['node_modules', '.git', '.claude', 'development-checklists', 'shots-e2e']);

/** Every CLAUDE.md below the root (not the root's own), as paths from the root. */
function nested(dir = root) {
  const out = [];
  for (const name of readdirSync(dir)) {
    if (SKIP.has(name) || name.startsWith('dist')) continue;
    const path = join(dir, name);
    let st;
    try { st = statSync(path); } catch { continue; }
    if (st.isDirectory()) out.push(...nested(path));
    else if (name === 'CLAUDE.md' && dir !== root) out.push(relative(root, path));
  }
  return out.sort();
}

describe('the rules of the project: CLAUDE.md', () => {
  const text = readFileSync(join(root, 'CLAUDE.md'), 'utf8');
  const named = [...new Set([...text.matchAll(/`([\w./-]+\/CLAUDE\.md)`/g)].map((m) => m[1]))].sort();

  it(`the root file is ${ROOT_MAX / 1024} KB at most: a description goes to the CLAUDE.md of its folder`, () => {
    expect(Buffer.byteLength(text, 'utf8')).toBeLessThanOrEqual(ROOT_MAX);
  });

  it('every CLAUDE.md its pointer names is there', () => {
    expect(named.length).toBeGreaterThan(0);
    expect(named.filter((p) => !existsSync(join(root, p)))).toEqual([]);
  });

  it('every CLAUDE.md of the folders is named by the pointer of the root', () => {
    expect(nested().filter((p) => !named.includes(p))).toEqual([]);
  });
});
