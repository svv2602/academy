import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterEach, describe, expect, it } from 'vitest';
import { LANES_MIN_AVAILABLE, LANE_MEMORY, availableMemory, gameWaits, lanesFor, limitOf } from './game-wait.mjs';

/** A page stand-in: its scripts run here, against a made-up __game whose time the test moves (or holds). */
function fakePage({ frames = true } = {}) {
  globalThis.window = globalThis;
  globalThis.__game = { time: 0, busy: false };
  return {
    evaluate: async (fn, arg) => fn(arg),
    // `frames: false` - a page that draws no frames: a wait polled by frames is never read (only one by the clock is)
    limits: [],
    waitForFunction(expr, _arg, { timeout, polling }) { this.limits.push(timeout); return this.watch(expr, timeout, polling); },
    watch: (expr, timeout, polling) => new Promise((resolve, reject) => {
      if (!frames && polling === undefined) { setTimeout(() => reject(new Error('the wall-clock ceiling')), timeout); return; }
      const t0 = Date.now();
      const tick = () => {
        let v;
        try { v = (0, eval)(expr); } catch (e) { reject(e); return; }
        if (v) { resolve({ jsonValue: async () => v }); return; }
        if (Date.now() - t0 > timeout) { reject(new Error('the wall-clock ceiling')); return; }
        setTimeout(tick, 2);
      };
      tick();
    }),
  };
}

afterEach(() => { delete globalThis.__game; });

describe('waits by the game\'s clock (tools/game-wait.mjs)', () => {
  it('a condition that comes true while the game plays: true', async () => {
    const page = fakePage();
    const { gameUntil } = gameWaits(page, { ceiling: 2000, stall: 1000 });
    const timer = setInterval(() => { __game.time += 0.05; if (__game.time > 0.5) __game.busy = true; }, 2);
    try { expect(await gameUntil(() => __game.busy, null, 5)).toBe(true); } finally { clearInterval(timer); }
  });

  it('its seconds of game time pass without the condition: false, and gameFor fails', async () => {
    const page = fakePage();
    const { gameUntil, gameFor } = gameWaits(page, { ceiling: 2000, stall: 1000 });
    const timer = setInterval(() => { __game.time += 0.05; }, 2);
    try {
      expect(await gameUntil(() => __game.busy, null, 1)).toBe(false);
      await expect(gameFor(() => __game.busy, null, 1)).rejects.toThrow(/not within 1 s of game time/);
    } finally { clearInterval(timer); }
  });

  it('a game whose time stands still fails at once, saying so - not at the wall-clock ceiling', async () => {
    const page = fakePage();
    const { gameUntil } = gameWaits(page, { ceiling: 3000, stall: 60 });
    const t0 = Date.now();
    await expect(gameUntil(() => __game.busy, null, 5)).rejects.toThrow(/the game stands still/);
    expect(Date.now() - t0).toBeLessThan(1500);
  });

  it('a page that draws no frames fails as standing still too, by the clock - not at the ceiling (2026-12-04: killed after 600 s)', async () => {
    const page = fakePage({ frames: false });
    const { gameUntil } = gameWaits(page, { ceiling: 5000, stall: 60 });
    const timer = setInterval(() => { __game.time += 0.05; }, 2);   // even with the game's time said to move: no frame reads it
    const t0 = Date.now();
    try { await expect(gameUntil(() => __game.busy, null, 5)).rejects.toThrow(/the game stands still.*the last frame read/); } finally { clearInterval(timer); }
    expect(Date.now() - t0).toBeLessThan(2500);
  });

  it('the ceiling names what was waited for and how far the game got (CI 49930868537: only "Timeout 600000ms exceeded")', async () => {
    const page = fakePage();
    const { gameUntil } = gameWaits(page, { ceiling: 300, stall: 250 });
    const timer = setInterval(() => { __game.time += 0.001; }, 2);   // moves, far too slowly for 5 s of game time
    try {
      await expect(gameUntil(() => __game.busy, null, 5)).rejects.toThrow(/a wait of 5 s of game time ended at the ceiling.*s of game time passed over \d+ frames.*the condition: \(\) => __game\.busy/);
    } finally { clearInterval(timer); }
  });

  it('a long wait is given more of the clock, a tenth of the ceiling for each second, twice the ceiling at most', async () => {
    expect(limitOf(600000, 3)).toBe(600000);
    expect(limitOf(600000, 20)).toBe(1200000);
    expect(limitOf(600000, 60)).toBe(1200000);
    expect(limitOf(600000, 8)).toBe(600000);
    const page = fakePage();
    const { gameUntil } = gameWaits(page, { ceiling: 1000, stall: 900 });
    const timer = setInterval(() => { __game.time += 0.05; __game.busy = true; }, 2);
    try { await gameUntil(() => __game.busy, null, 15); } finally { clearInterval(timer); }
    expect(page.limits).toEqual([1500, 1500]);
  });

  it('a page that draws: the watch by the clock does not cut a long wait short', async () => {
    const page = fakePage();
    const { gameUntil } = gameWaits(page, { ceiling: 3000, stall: 200 });
    const timer = setInterval(() => { __game.time += 0.01; if (__game.time > 1) __game.busy = true; }, 2);
    try { expect(await gameUntil(() => __game.busy, null, 5)).toBe(true); } finally { clearInterval(timer); }
  });
});


const GB = 1024 ** 3;
// 2026-12-06: os.freemem() said 2-4 GB of 64 on a Mac whose 13 parts of 15 passed beside 7 lanes - the system had most to give
describe('the memory the system can give, and the lanes of worlds side by side (tools/e2e.mjs --parallel)', () => {
  it('a Mac: its own percent available of the whole, not the free pages', () => {
    const run = (cmd, args) => { expect([cmd, ...args]).toEqual(['sysctl', '-n', 'kern.memorystatus_level']); return '73\n'; };
    expect(availableMemory({ platform: 'darwin', total: 64 * GB, free: 3 * GB, run })).toBe(Math.round(64 * GB * 0.73));
  });

  it('Linux: MemAvailable of /proc/meminfo', () => {
    const read = (path) => { expect(path).toBe('/proc/meminfo'); return 'MemTotal:       16303428 kB\nMemFree:          812340 kB\nMemAvailable:   11534336 kB\n'; };
    expect(availableMemory({ platform: 'linux', total: 16 * GB, free: 0.8 * GB, read })).toBe(11534336 * 1024);
  });

  it('no answer from the system, or another system: the free pages', () => {
    const broken = () => { throw new Error('no sysctl'); };
    expect(availableMemory({ platform: 'darwin', total: 64 * GB, free: 3 * GB, run: broken })).toBe(3 * GB);
    expect(availableMemory({ platform: 'darwin', total: 64 * GB, free: 3 * GB, run: () => 'nonsense' })).toBe(3 * GB);
    expect(availableMemory({ platform: 'linux', total: 16 * GB, free: 2 * GB, read: () => 'MemTotal: 1 kB\n' })).toBe(2 * GB);
    expect(availableMemory({ platform: 'win32', total: 16 * GB, free: 5 * GB })).toBe(5 * GB);
  });

  it('as many lanes as asked with 8 GB available; with less, as many as it holds, one at least', () => {
    expect(LANES_MIN_AVAILABLE).toBe(8 * GB);
    expect(lanesFor(7, 47 * GB)).toBe(7);
    expect(lanesFor(7, 8 * GB)).toBe(7);
    expect(lanesFor(7, 7.9 * GB)).toBe(Math.floor(7.9 * GB / LANE_MEMORY));
    expect(lanesFor(7, 5 * GB)).toBe(2);
    expect(lanesFor(7, 1 * GB)).toBe(1);
    expect(lanesFor(2, 7.5 * GB)).toBe(2);
    expect(lanesFor(1, 0)).toBe(1);
  });

  it('tools/e2e.mjs plays its lanes by it, and the line of the machine tells the memory available', () => {
    const here = dirname(fileURLToPath(import.meta.url));
    const e2e = readFileSync(join(here, 'e2e.mjs'), 'utf8');
    expect(e2e).toContain('atOnce = lanesFor(opts.parallel, available);');
    expect(e2e).toContain('Array.from({ length: Math.min(atOnce, lanes.length) }, runner)');
    expect(readFileSync(join(here, 'game-wait.mjs'), 'utf8')).toMatch(/MB free, \$\{mb\(availableMemory\(\)\)\} MB available/);
  });
});
