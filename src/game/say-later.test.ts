// @vitest-environment happy-dom
// The screen a waiting word of an event may start on (VOICE-17, ./say-later.ts), every "may not" one by one - and the
// other way round: a line that waits takes no screen (the reload after a long time away, ./relaunch.ts).
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { clearLater, endTask, laterLog, sayLater, stopVoice, tickLater, waitingLines } from '../core/voice';
import { freeScreen, type RelaunchHost } from './relaunch';
import { calmScreen } from './say-later';
import { setScreen } from './stops';

const host = (o: Partial<RelaunchHost> = {}): RelaunchHost => ({
  save: {} as RelaunchHost['save'], busy: false, paused: false, dark: false, started: () => true, persist: () => {}, ...o,
});
const page = (...on: string[]) => (id: string) => on.includes(id);

describe('the screen a waiting word may start on', () => {
  afterEach(() => { setScreen({ taskOpen: () => false, cardOpen: () => false }); });

  it('the heroine free in the world, nothing over it: yes', () => {
    expect(calmScreen(host(), true, page())).toBe(true);
  });

  it('each of these alone holds it back', () => {
    const cases: [string, () => boolean][] = [
      ['the controls are not hers (a scene, a talk, "Play" not through, a panel)', () => calmScreen(host(), false, page())],
      ['a talk or a scene (busy)', () => calmScreen(host({ busy: true }), true, page())],
      ['an open panel: the book, the shop, the board (paused)', () => calmScreen(host({ paused: true }), true, page())],
      ['the offer of a break', () => calmScreen(host(), true, page('breakCard'))],
      ['the cat asleep after a break: a word that waits wakes nobody', () => calmScreen(host(), true, page('sleep'))],
      ['a task\'s panel', () => { setScreen({ taskOpen: () => true, cardOpen: () => false }); return calmScreen(host(), true, page()); }],
      ['a card (a part found, an achievement)', () => { setScreen({ taskOpen: () => false, cardOpen: () => true }); return calmScreen(host(), true, page()); }],
    ];
    for (const [what, calm] of cases) expect(calm(), what).toBe(false);
  });

  it('reads the page by itself when no reader is handed in: the card of a break and the sleeping cat by their ids', () => {
    document.body.innerHTML = '<div id="breakCard" class="hidden"></div><div id="sleep" class="hidden"></div>';
    expect(calmScreen(host(), true)).toBe(true);
    document.getElementById('sleep')!.classList.remove('hidden');
    expect(calmScreen(host(), true)).toBe(false);
    document.getElementById('sleep')!.classList.add('hidden');
    document.getElementById('breakCard')!.classList.remove('hidden');
    expect(calmScreen(host(), true)).toBe(false);
    document.body.innerHTML = '';
  });
});

describe('a line that waits takes no screen', () => {
  const log: string[] = [];
  beforeEach(() => { stopVoice(); endTask(); clearLater(); tickLater(0, false); log.length = 0; for (const k of Object.keys(laterLog) as (keyof typeof laterLog)[]) laterLog[k].length = 0; });
  afterEach(() => { clearLater(); });

  it('under the sleeping cat it waits and its life runs out: nothing is said there, and it counts as never said', () => {
    sayLater({ id: 'first_find', start: () => { log.push('start'); }, then: (said) => { log.push(`then ${said}`); } });
    // the cat asleep: every frame of the game says "not free", however long
    for (let i = 0; i < 300; i++) tickLater(0.1, calmScreen(host(), true, page('sleep')));
    expect([log, waitingLines(), laterLog.expired]).toEqual([['then false'], [], ['first_find']]);
  });

  it('the screen stays free for a new version while a line waits: the reload reads the game, not the queue', () => {
    sayLater({ id: 'potion_place', start: vi.fn(), then: (said) => { log.push(`then ${said}`); } });
    expect(waitingLines()).toEqual(['potion_place']);
    expect(freeScreen(host(), page())).toBe(true);
    expect(freeScreen(host({ started: () => false }), page('sleep'))).toBe(true);
    // the page reloads: the queue is gone with the page, nothing was said and nothing was marked as told
    expect(log).toEqual([]);
  });
});
