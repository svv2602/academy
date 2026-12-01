// TECH-13 (the decision of 2026-12-02): a version that waited comes in at a return from a long absence only if the
// screen is free - every "may not" here, one by one.
import { afterEach, describe, expect, it } from 'vitest';
import { freeScreen, type RelaunchHost } from './relaunch';
import { setScreen } from './stops';

const host = (o: Partial<RelaunchHost> = {}): RelaunchHost => ({
  save: {} as RelaunchHost['save'], busy: false, paused: false, dark: false, started: () => true, persist: () => {}, ...o,
});
const page = (...on: string[]) => (id: string) => on.includes(id);

describe('the screen free for a new version (src/game/relaunch.ts)', () => {
  afterEach(() => { setScreen({ taskOpen: () => false, cardOpen: () => false }); });

  it('the heroine free in the world, nothing over it: free', () => {
    expect(freeScreen(host(), page())).toBe(true);
  });

  it('each of these alone takes the screen', () => {
    const cases: [string, () => boolean][] = [
      ['a talk, a task in the world or a scene (busy)', () => freeScreen(host({ busy: true }), page())],
      ['an open panel: the book, the shop, the parents\' section, the board (paused)', () => freeScreen(host({ paused: true }), page())],
      ['the start screen, "Play" not through yet', () => freeScreen(host({ started: () => false }), page())],
      ['the picture lost', () => freeScreen(host({ dark: true }), page())],
      ['the offer of a break', () => freeScreen(host(), page('breakCard'))],
      ['a task\'s panel', () => { setScreen({ taskOpen: () => true, cardOpen: () => false }); return freeScreen(host(), page()); }],
      ['a card', () => { setScreen({ taskOpen: () => false, cardOpen: () => true }); return freeScreen(host(), page()); }],
    ];
    for (const [what, free] of cases) expect(free(), what).toBe(false);
  });

  it('the cat asleep after an accepted break: free, though the start screen is up', () => {
    expect(freeScreen(host({ started: () => false }), page('sleep'))).toBe(true);
    expect(freeScreen(host({ started: () => false, dark: true }), page('sleep'))).toBe(false);
  });
});
