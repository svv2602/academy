/**
 * The narrowed plan (tools/ci-pieces.mjs, tools/shot-blocks.mjs): a change made only inside blocks of the walkthrough
 * plays the pieces that hold them; a change of unit tests alone plays none. Anything not proven plays everything.
 */
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { SCENARIO, SCENARIO_FILE, TESTS, ownerOf, pick, scenarioOf } from './ci-pieces.mjs';
import { BLOCKS, GROUPS, PIECES, piecesOf as piecesOfSize } from './e2e-saves.mjs';
import { SIZES } from './world-pieces.mjs';
import { WORLD_BRANCH, changedBlocks, hunksOf, matchBrace, shotBlocks } from './shot-blocks.mjs';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const SHOT = readFileSync(join(root, SCENARIO_FILE), 'utf8');

/** A made-up walkthrough: a block before the branch of the first world, two in it (one with an else), one after it. */
const FAKE = [
  "const has = () => true;",                      // 1
  "if (has('early')) {",                          // 2
  "  run('early');",                              // 3
  "}",                                            // 4
  `${WORLD_BRANCH}x);`,                           // 5
  "else {",                                       // 6
  "  if (has('one')) {",                          // 7
  "    const s = '}' + \"{\" + `${'}'}`;",        // 8
  "    const re = /[}{]/g; // }",                 // 9
  "  }",                                          // 10
  "  if (has('two')) {",                          // 11
  "    /* { */ two();",                           // 12
  "  } else skip();",                             // 13
  "  between();",                                 // 14
  "}",                                            // 15
  "if (has('late')) {",                           // 16
  "  late();",                                    // 17
  "}",                                            // 18
  "end();",                                       // 19
].join('\n');
const edit = (src, line, text) => src.split('\n').map((l, i) => (i === line - 1 ? text : l)).join('\n');
/** The diff of one changed line, as git diff -U0 writes it. */
const oneLine = (line) => `@@ -${line} +${line} @@\n-a\n+b\n`;

describe('tools/shot-blocks.mjs: the blocks of the walkthrough', () => {
  it('a brace in a string, a template literal, a comment or a regular expression is no brace', () => {
    const src = "{ a('}'); b(\"{\"); c(`}${ {x: 1}.x }{`); /* } */ // }\n d(/[{}]/.test(x) ? 1 / 2 : 3); }";
    expect(matchBrace(src, 0)).toBe(src.length - 1);
    expect(matchBrace('{ a(); ', 0)).toBe(-1);
    expect(matchBrace("{ 'not closed }", 0)).toBe(-1);
  });

  it('reads the made-up file: the blocks, where they end, and which may run with a world of the registry', () => {
    expect(shotBlocks(FAKE)).toEqual([
      { name: 'early', from: 2, to: 4, world: true },
      { name: 'one', from: 7, to: 10, world: false },
      { name: 'two', from: 11, to: 13, world: false },
      { name: 'late', from: 16, to: 18, world: true },
    ]);
    // the braces and the layout disagree: nothing is known
    expect(shotBlocks(edit(FAKE, 10, '    }'))).toBeNull();
    // no branch of the first world: nothing is known
    expect(shotBlocks(FAKE.replace(WORLD_BRANCH, 'if (x) y('))).toBeNull();
  });

  it('reads the real tools/shot.mjs: every block of it, each a block the pieces know; only a few may run with a world', () => {
    const blocks = shotBlocks(SHOT);
    expect(blocks).not.toBeNull();
    expect(blocks.length).toBeGreaterThan(40);
    for (const b of blocks) expect(BLOCKS, b.name).toContain(b.name);
    for (const b of blocks) expect(b.to, b.name).toBeGreaterThan(b.from);
    // the first world's blocks are in its branch: a world of the registry (the probe world of the job "worlds") never runs them
    expect(blocks.filter((b) => b.world).length).toBeLessThan(5);
  });

  it('the hunks of git diff -U0: a count left out is 1, a count of 0 is a place between lines', () => {
    expect(hunksOf('@@ -5 +5 @@\n-a\n+b\n@@ -10,0 +11,2 @@\n+c\n+d\n@@ -20,3 +22,0 @@\n')).toEqual([
      { oldFrom: 5, oldCount: 1, newFrom: 5, newCount: 1 }, { oldFrom: 10, oldCount: 0, newFrom: 11, newCount: 2 }, { oldFrom: 20, oldCount: 3, newFrom: 22, newCount: 0 },
    ]);
  });

  it('a change inside one body names its block; a nested one names both; an added line inside counts', () => {
    expect(changedBlocks(FAKE, edit(FAKE, 8, "    const s = 1;"), oneLine(8))).toMatchObject({ names: ['one'], world: false });
    expect(changedBlocks(FAKE, edit(FAKE, 3, '  run(2);'), oneLine(3))).toMatchObject({ names: ['early'], world: true });
    const added = FAKE.split('\n'); added.splice(8, 0, '    more();');
    expect(changedBlocks(FAKE, added.join('\n'), '@@ -8,0 +9 @@\n+    more();\n')).toMatchObject({ names: ['one'], world: false });
  });

  it('a change of an opening or a closing line, of an else, between blocks or of anything outside them is not narrowed', () => {
    for (const line of [7, 10, 13, 14, 19, 1, 5]) {
      const r = changedBlocks(FAKE, edit(FAKE, line, 'x();'), oneLine(line));
      expect(r.names, `line ${line}`).toBeNull();
    }
    expect(changedBlocks(FAKE, FAKE, '').names).toBeNull();
    expect(changedBlocks('no blocks', FAKE, oneLine(3)).names).toBeNull();
  });
});

describe('tools/ci-pieces.mjs: the narrowed plan', () => {
  const ids = (plan) => plan.walk.map((j) => `${j.size}:${j.group}`).sort();
  const piecesOf = (block) => PIECES.filter((p) => GROUPS[p].blocks.includes(block));
  // every size that plays the piece (a phone held upright plays only its own: tools/e2e-saves.mjs piecesOf)
  const every = (pieces) => SIZES.flatMap((size) => pieces.filter((g) => piecesOfSize(size).includes(g)).map((group) => `${size}:${group}`)).sort();

  it('the walkthrough and the unit tests have owners of their own; a test inside a world is a test', () => {
    expect(ownerOf('tools/shot.mjs')).toBe(SCENARIO);
    for (const f of ['src/game/trade.test.ts', 'tools/ci-pieces.test.mjs', 'src/worlds/forest/trade.test.ts', 'x/y.test.js']) expect(ownerOf(f), f).toBe(TESTS);
    for (const f of ['tools/shot-blocks.mjs', 'tools/e2e-saves.mjs', 'src/game/test.ts', 'src/game/a.test.tsx']) expect(ownerOf(f), f).not.toBe(TESTS);
  });

  it('unit tests alone (and documents) play no walkthrough and not the probe world; with a shared file, everything', () => {
    const plan = pick(['src/game/trade.test.ts', 'tools/ci-pieces.test.mjs', 'docs/a.md']);
    expect(plan).toMatchObject({ walk: [], worlds: false, all: false });
    expect(plan.reason).toContain('only unit tests and documents changed');
    expect(pick(['src/game/trade.test.ts', 'src/game/trade.ts'])).toMatchObject({ all: true, worlds: true });
  });

  it('inside one block: the pieces that hold it, in every size; the probe world only for a block that may run with it', () => {
    const trade = pick(['tools/shot.mjs'], undefined, { names: ['trade'], world: false, why: 'only inside the blocks trade of tools/shot.mjs' });
    expect(piecesOf('trade')).toEqual(['tasks3']);
    expect(ids(trade)).toEqual(every(['tasks3']));
    expect(trade).toMatchObject({ worlds: false, all: false });
    expect(trade.reason).toContain('the pieces tasks3 in every size');
    const ach = pick(['tools/shot.mjs'], undefined, { names: ['achievements'], world: false, why: '' });
    expect(ids(ach)).toEqual(every(piecesOf('achievements')));
    // the phone held upright plays no piece of the world: three sizes
    expect(ids(ach)).toHaveLength((SIZES.length - 1) * piecesOf('achievements').length);
    expect(pick(['tools/shot.mjs'], undefined, { names: ['no-debug'], world: true, why: '' }).worlds).toBe(true);
    // with a file of the probe world and a unit test: both
    const both = pick(['tools/shot.mjs', 'src/worlds/probe/index.ts', 'tools/x.test.mjs'], undefined, { names: ['code'], world: false, why: '' });
    expect(ids(both)).toEqual(every(piecesOf('code')));
    expect(both.worlds).toBe(true);
  });

  it('not proven - lines outside the blocks, not known, a block no piece plays, or a shared file beside - plays everything', () => {
    for (const scenario of [null, { names: null, why: 'a change outside its blocks' }, { names: ['nowhere'], world: false, why: '' }]) {
      expect(pick(['tools/shot.mjs'], undefined, scenario), JSON.stringify(scenario)).toMatchObject({ all: true, worlds: true });
    }
    expect(pick(['tools/shot.mjs', 'tools/e2e.mjs'], undefined, { names: ['trade'], world: false, why: '' })).toMatchObject({ all: true });
  });

  it('with a real git: a line changed inside the block "trade" plays tasks3; a line outside every block plays everything', () => {
    const dir = mkdtempSync(join(tmpdir(), 'shot-blocks-'));
    // the buffer of the plan's own git (tools/ci-pieces.mjs): tools/shot.mjs is past the 1 MiB of execFileSync's default
    const git = (args) => execFileSync('git', args, { cwd: dir, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], maxBuffer: 64 * 1024 * 1024 });
    try {
      git(['init', '-q']); git(['config', 'user.email', 'test@example.invalid']); git(['config', 'user.name', 'test']);
      execFileSync('mkdir', ['-p', join(dir, 'tools')]);
      writeFileSync(join(dir, SCENARIO_FILE), SHOT);
      git(['add', '.']); git(['commit', '-qm', 'base']);
      const base = git(['rev-parse', 'HEAD']).trim();
      const trade = shotBlocks(SHOT).find((b) => b.name === 'trade');
      const lines = SHOT.split('\n');
      lines[trade.from] = `${lines[trade.from]} // changed`;
      writeFileSync(join(dir, SCENARIO_FILE), lines.join('\n'));
      git(['commit', '-qam', 'inside']);
      const inside = scenarioOf(base, git);
      expect(inside).toMatchObject({ names: ['trade'], world: false });
      expect(ids(pick([SCENARIO_FILE], undefined, inside))).toEqual(every(['tasks3']));
      writeFileSync(join(dir, SCENARIO_FILE), `// a line outside\n${lines.join('\n')}`);
      git(['commit', '-qam', 'outside']);
      expect(scenarioOf(base, git).names).toBeNull();
      expect(scenarioOf('f'.repeat(40), git).names).toBeNull();   // a commit that is not there
    } finally { rmSync(dir, { recursive: true, force: true }); }
  });

  it('the proof for the unit tests: no file of the game, the build or the walkthroughs loads a file of the unit tests', () => {
    const files = [];
    const walk = (d) => { for (const e of readdirSync(d)) { const p = join(d, e); if (statSync(p).isDirectory()) { if (!['node_modules', 'dist', 'dist-probe', 'dist-grey'].includes(e)) walk(p); } else files.push(p); } };
    for (const d of ['src', 'tools']) walk(join(root, d));
    walk(join(root, '.github'));
    const sources = [...files.filter((f) => /\.(?:ts|mjs|js|yml|html)$/.test(f) && !/\.test\.(?:ts|mjs|js)$/.test(f)), join(root, 'vite.config.ts'), join(root, 'index.html')];
    const loads = [];
    for (const f of sources) {
      const text = readFileSync(f, 'utf8');
      for (const m of text.matchAll(/(?:from|import\(|require\(|spawn\w*\(|node)\s*['"`]?[^'"`\s)]*\.test\.(?:ts|mjs|js)/g)) loads.push(`${relative(root, f)}: ${m[0]}`);
    }
    expect(loads).toEqual([]);
  });
});
