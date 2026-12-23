import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { CROSSES, PRESS_MS, SLOW_PRESS_MS, limitOfPress, pressCame, pressSeen, pressWith } from './press.mjs';

const here = dirname(fileURLToPath(import.meta.url));

/** A page stand-in: records the press and its limit; `fails` makes it time out; `seen` is what the page answers to the look. */
function fakePage({ fails = false, seen = '- in 5 s after it: 3 frames drawn, the button at 1 2 3 4', silent = false } = {}) {
  const calls = [];
  return {
    calls,
    click: async (sel, o) => { calls.push(['click', sel, o.timeout]); if (fails) throw new Error('page.click: Timeout 1ms exceeded.\nCall log:\n  - waiting for element to be visible, enabled and stable'); },
    tap: async (sel, o) => { calls.push(['tap', sel, o.timeout]); if (fails) throw new Error('page.tap: Timeout 1ms exceeded.'); },
    evaluate: () => (silent ? new Promise(() => {}) : Promise.resolve(seen)),
    waitForTimeout: (ms) => new Promise((r) => setTimeout(r, ms)),
  };
}

describe('the real press of the walkthroughs (tools/press.mjs)', () => {
  it('a task\'s cross has 60 s, any other button 15 s, both scaled by T', () => {
    expect(CROSSES).toEqual(['#taskClose', '#answersClose']);
    expect(limitOfPress('#taskClose')).toBe(SLOW_PRESS_MS);
    expect(limitOfPress('#answersClose')).toBe(SLOW_PRESS_MS);
    expect(limitOfPress('#btnBook')).toBe(PRESS_MS);
    expect(SLOW_PRESS_MS).toBeGreaterThan(PRESS_MS);
  });

  it('a click on a computer and a tap on a phone, with the limit through T and a limit given', async () => {
    const page = fakePage();
    await pressWith((ms) => ms * 2)(page, '#btnBook');
    await pressWith((ms) => ms * 2)(page, '#taskClose');
    await pressWith((ms) => ms, { touch: true })(page, '#pUpdDo', { limit: SLOW_PRESS_MS });
    expect(page.calls).toEqual([['click', '#btnBook', 30000], ['click', '#taskClose', 120000], ['tap', '#pUpdDo', 60000]]);
  });

  it('a press that does not come keeps Playwright\'s words and says how many frames the page drew and where the button stood', async () => {
    const e = await pressWith((ms) => ms)(fakePage({ fails: true }), '#btnBook').catch((x) => x);
    expect(e.message).toMatch(/waiting for element to be visible, enabled and stable/);
    expect(e.message).toMatch(/\n- in 5 s after it: 3 frames drawn, the button at 1 2 3 4$/);
  });

  it('a press the page took is no failure, though the wait for navigations after it ran out', async () => {
    const page = fakePage();
    page.click = async () => { throw new Error('page.click: Timeout 15000ms exceeded.\nCall log:\n  - performing click action\n  - click action done\n  - waiting for scheduled navigations to finish'); };
    await expect(pressWith((ms) => ms)(page, '#play')).resolves.toBeUndefined();
    expect(pressCame(new Error('page.tap: Timeout\n  - tap action done'))).toBe(true);
    expect(pressCame(new Error('page.click: Timeout\n  - performing click action'))).toBe(false);
  });

  it('a page that answers nothing does not hold the failure back', async () => {
    const t0 = Date.now();
    const seen = await pressSeen(fakePage({ silent: true }), '#btnBook', (ms) => ms / 400);
    expect(seen).toBe('- the page did not answer');
    expect(Date.now() - t0).toBeLessThan(2000);
  });

  it('the steps that press by themselves go through it: update.mjs and failures.mjs have no click of their own', () => {
    for (const f of ['update.mjs', 'failures.mjs']) {
      const src = readFileSync(join(here, f), 'utf8');
      expect(src, f).toContain("from './press.mjs'");
      expect(src.match(/\.click\(/g) ?? [], f).toEqual([]);
    }
    const shot = readFileSync(join(here, 'shot.mjs'), 'utf8');
    expect(shot).toContain('pressWith(T, { touch })');
  });
});
