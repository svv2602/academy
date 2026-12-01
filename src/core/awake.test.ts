// @vitest-environment happy-dom
/** The screen kept on while a task is open (src/core/awake.ts): when it is taken, when let go, and silence when there is none. */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { awakeStep, keepAwake } from './awake';

const MAX = 120_000;
let hidden = false;
const hide = (now: boolean) => { hidden = now; document.dispatchEvent(new Event('visibilitychange')); };

interface FakeLock { released: boolean; release(): Promise<void>; addEventListener(type: string, fn: () => void): void; byBrowser(): void }
/** A wake lock of the browser: every request counted, every lock given out kept. */
function fakeWakeLock() {
  const locks: FakeLock[] = [];
  const api = {
    requests: 0,
    locks,
    request(type: string) {
      api.requests++;
      expect(type).toBe('screen');
      let gone: (() => void) | undefined;
      const lock: FakeLock = {
        released: false,
        release: async () => { lock.released = true; },
        addEventListener: (_type, fn) => { gone = fn; },
        byBrowser: () => { lock.released = true; gone?.(); },
      };
      locks.push(lock);
      return Promise.resolve(lock);
    },
  };
  return api;
}
const setWakeLock = (api: unknown) => Object.defineProperty(navigator, 'wakeLock', { configurable: true, value: api });
const settle = () => vi.advanceTimersByTimeAsync(0);

beforeEach(() => { vi.useFakeTimers(); hidden = false; Object.defineProperty(document, 'hidden', { configurable: true, get: () => hidden }); });
afterEach(() => { vi.clearAllTimers(); vi.useRealTimers(); setWakeLock(undefined); });

describe('awakeStep: what is to be done about the screen now', () => {
  it('taken only while the task is open, the page is seen and the ceiling is not reached; let go otherwise', () => {
    const open = { open: true, hidden: false, elapsed: 0, held: false };
    expect(awakeStep(open, MAX)).toBe('take');
    expect(awakeStep({ ...open, held: true }, MAX)).toBe('keep');
    expect(awakeStep({ ...open, elapsed: MAX - 1 }, MAX)).toBe('take');
    expect(awakeStep({ ...open, elapsed: MAX }, MAX)).toBe('keep');                    // too late to take
    expect(awakeStep({ ...open, elapsed: MAX, held: true }, MAX)).toBe('drop');
    expect(awakeStep({ ...open, hidden: true }, MAX)).toBe('keep');
    expect(awakeStep({ ...open, hidden: true, held: true }, MAX)).toBe('drop');
    expect(awakeStep({ ...open, open: false }, MAX)).toBe('keep');
    expect(awakeStep({ ...open, open: false, held: true }, MAX)).toBe('drop');
  });
});

describe('keepAwake', () => {
  it('asks for the screen once at the start and lets it go when the task ends', async () => {
    const api = fakeWakeLock(); setWakeLock(api);
    const end = keepAwake(MAX);
    await settle();
    expect(api.requests).toBe(1);
    expect(api.locks[0].released).toBe(false);
    await vi.advanceTimersByTimeAsync(30_000);
    expect(api.requests).toBe(1);
    end();
    expect(api.locks[0].released).toBe(true);
    end();                                                   // a second end is nothing
    await vi.advanceTimersByTimeAsync(MAX);
    expect(api.requests).toBe(1);
    expect(vi.getTimerCount()).toBe(0);
  });

  it('lets it go at the ceiling by itself: a phone left with a task open goes dark as before', async () => {
    const api = fakeWakeLock(); setWakeLock(api);
    const end = keepAwake(MAX);
    await vi.advanceTimersByTimeAsync(MAX - 1);
    expect(api.locks[0].released).toBe(false);
    await vi.advanceTimersByTimeAsync(1);
    expect(api.locks[0].released).toBe(true);
    hide(true); hide(false);                                  // back after the ceiling: not asked for again
    await settle();
    expect(api.requests).toBe(1);
    end();
  });

  it('the browser takes the lock when the page is hidden: asked for again when the page is back, the task still open', async () => {
    const api = fakeWakeLock(); setWakeLock(api);
    const end = keepAwake(MAX);
    await settle();
    hidden = true; api.locks[0].byBrowser(); document.dispatchEvent(new Event('visibilitychange'));
    await settle();
    expect(api.requests).toBe(1);
    hide(false);
    await settle();
    expect(api.requests).toBe(2);
    expect(api.locks[1].released).toBe(false);
    end();
    expect(api.locks[1].released).toBe(true);
  });

  it('a page hidden while the lock is ours lets it go itself too', async () => {
    const api = fakeWakeLock(); setWakeLock(api);
    const end = keepAwake(MAX);
    await settle();
    hide(true);
    expect(api.locks[0].released).toBe(true);
    end();
  });

  it('the task ended while the lock was being asked for: the lock is let go as it comes', async () => {
    const api = fakeWakeLock(); setWakeLock(api);
    const end = keepAwake(MAX);
    end();
    await settle();
    expect(api.requests).toBe(1);
    expect(api.locks[0].released).toBe(true);
  });

  it('no lock to be had - no API, a refusal, a throw, a lock that will not go: nothing happens and nothing is said', async () => {
    const said = [vi.spyOn(console, 'error'), vi.spyOn(console, 'warn'), vi.spyOn(console, 'log')];
    const refusals = [
      undefined,
      { request: () => Promise.reject(new DOMException('no', 'NotAllowedError')) },
      { request: () => { throw new Error('no'); } },
      { request: () => Promise.resolve({ release: () => Promise.reject(new Error('gone')), addEventListener: () => {} }) },
      { request: () => Promise.resolve({ release: () => { throw new Error('gone'); }, addEventListener: () => {} }) },
    ];
    for (const api of refusals) {
      setWakeLock(api);
      const end = keepAwake(MAX);
      await settle();
      hide(true); hide(false);
      await settle();
      end();
      await vi.advanceTimersByTimeAsync(MAX);
      keepAwake(MAX)();                                        // ended while it is being asked for
      await settle();
    }
    for (const spy of said) expect(spy).not.toHaveBeenCalled();
    vi.restoreAllMocks();
  });
});
