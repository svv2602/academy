import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterAll, describe, expect, it, vi } from 'vitest';
import { WORLDS_SHARE } from './ci-pieces.mjs';
import { LOCAL_RUN_TIMEOUT_MS, LOCAL_SESSION_SECONDS, WARN_LEFT, blockTimes, blocksOf, limitReport, readBlocks, reportToGitHub } from './run-limit.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');

const dir = mkdtempSync(join(tmpdir(), 'run-limit-'));
afterAll(() => rmSync(dir, { recursive: true, force: true }));

describe('the blocks of a walkthrough (E2E_BLOCKS_OUT)', () => {
  it('reads "<block> <seconds since the start>" per line, skipping what is not one', () => {
    expect(readBlocks('story 103\nflyover 121\n\nbad line\nworld-sort 996.5\n')).toEqual([
      { block: 'story', at: 103 }, { block: 'flyover', at: 121 }, { block: 'world-sort', at: 996.5 },
    ]);
    expect(readBlocks(undefined)).toEqual([]);
  });
  it('the time of a block runs from its start to the start of the next, the last one to the end; before the first is the launch', () => {
    // `has(block)` prints when the block begins: the 875 s between "heroine" and "world-sort" are the heroine and the friends
    expect(blockTimes(readBlocks('a 10\nb 25\nc 25\n'), 40)).toEqual([
      { block: 'before the blocks', s: 10 }, { block: 'a', s: 15 }, { block: 'b', s: 0 }, { block: 'c', s: 15 },
    ]);
    expect(blockTimes(readBlocks('a 0\nb 5\n'))).toEqual([{ block: 'a', s: 5 }, { block: 'b', s: 0 }]);
  });
  it('a file that is not there has no blocks', () => {
    expect(blocksOf(join(dir, 'none.txt'))).toEqual([]);
  });
});

describe('the report against the limit', () => {
  const blocks = readBlocks('story 100\nheroine 120\nworld-sort 995\nhelpers 1140\n');
  it('says the time, the share of the limit, the sum of the blocks and the longest of them', () => {
    const r = limitReport({ name: 'walkthrough mobile', ms: 2_281_000, limitMs: 3_000_000, blocks, top: 2 });
    expect(r.warn).toBe(false);
    expect(r.line).toBe('walkthrough mobile: 2281 s of 3000 s (76 %); 4 blocks, 2281 s; the longest: helpers 1141 s, heroine 875 s');
  });
  it('warns with less than 15 % of the limit left, and when killed by it', () => {
    expect(WARN_LEFT).toBe(0.15);
    expect(limitReport({ name: 'w', ms: 2_550_000, limitMs: 3_000_000 }).warn).toBe(false);   // 85 % used: 15 % left
    const near = limitReport({ name: 'w', ms: 2_551_000, limitMs: 3_000_000 });
    expect(near.warn).toBe(true);
    expect(near.line).toMatch(/^warning: less than 15 % of the limit left - w: 2551 s of 3000 s \(85 %\)$/);
    expect(limitReport({ name: 'w', ms: 3_000_100, limitMs: 3_000_000 }).warn).toBe(true);
  });
  it('the numbers of 2026-11-20: the whole walkthrough at 2350 s warned under the old limit of 2400 s, not under 3000 s', () => {
    expect(limitReport({ name: 'w', ms: 2_350_000, limitMs: 2_400_000 }).warn).toBe(true);
    expect(limitReport({ name: 'w', ms: 2_350_000, limitMs: 3_000_000 }).warn).toBe(false);
    expect(limitReport({ name: 'w', ms: 1_080_000, limitMs: 1_350_000 }).warn).toBe(false);   // the slow desktop world2
  });
});

describe('on GitHub Actions', () => {
  it('writes the line to the summary of the job, and a warning annotation when it warns', () => {
    const summary = join(dir, 'summary.md');
    const log = vi.spyOn(console, 'log').mockImplementation(() => {});
    reportToGitHub({ warn: false, line: 'w: 10 s of 100 s (10 %)' }, { GITHUB_ACTIONS: 'true', GITHUB_STEP_SUMMARY: summary });
    reportToGitHub({ warn: true, line: 'warning: near' }, { GITHUB_ACTIONS: 'true', GITHUB_STEP_SUMMARY: summary });
    expect(readFileSync(summary, 'utf8')).toBe('- w: 10 s of 100 s (10 %)\n- ⚠️ warning: near\n');
    expect(log.mock.calls.map((c) => c[0])).toEqual(['::warning title=A walkthrough near its limit::warning: near']);
    log.mockRestore();
  });
  it('does nothing elsewhere', () => {
    const log = vi.spyOn(console, 'log').mockImplementation(() => {});
    reportToGitHub({ warn: true, line: 'x' }, {});
    expect(log).not.toHaveBeenCalled();
    log.mockRestore();
  });
});

// 2026-12-06: the whole session of the phone came to 92-94 % of the local limit of the first e2e (1200 s) on the Mac
describe('the limit of a walkthrough of tools/e2e.mjs without E2E_RUN_TIMEOUT_MS', () => {
  it('is a piece\'s limit in CI (ci.yml), and the longest whole session seen here is within 80 % of it', () => {
    const ci = [...readFileSync(join(root, '.github/workflows/ci.yml'), 'utf8').matchAll(/E2E_RUN_TIMEOUT_MS: '(\d+)'/g)].map((m) => Number(m[1]));
    expect(ci).toEqual([LOCAL_RUN_TIMEOUT_MS]);
    expect(LOCAL_SESSION_SECONDS * 1000).toBeLessThanOrEqual(LOCAL_RUN_TIMEOUT_MS * WORLDS_SHARE);
  });

  it('is the one tools/e2e.mjs takes and names in its help', () => {
    const help = spawnSync(process.execPath, [join(root, 'tools/e2e.mjs'), '--help'], { encoding: 'utf8' });
    expect(help.status).toBe(0);
    expect(help.stdout).toContain(`E2E_RUN_TIMEOUT_MS=<ms> hard limit for one walkthrough process (default ${LOCAL_RUN_TIMEOUT_MS}, as a piece's in CI)`);
    expect(readFileSync(join(root, 'tools/e2e.mjs'), 'utf8')).toContain('Number(process.env.E2E_RUN_TIMEOUT_MS || LOCAL_RUN_TIMEOUT_MS)');
  });
});
