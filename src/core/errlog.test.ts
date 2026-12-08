// @vitest-environment happy-dom
/** The journal of errors (./errlog.ts) and the save kept by the browser (./persist.ts). */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { clearErrors, ERRLOG_KEY, ERRLOG_MAX, errors, errorsText, MSG_MAX, record, STACK_LINES } from './errlog';
import { askPersist, PERSIST_ASKED } from './persist';

describe('the journal of errors', () => {
  beforeEach(() => { localStorage.clear(); });

  it('keeps the message, the start of the stack, the build and the place - nothing else', () => {
    const e = new Error('x is not a function');
    e.stack = ['Error: x is not a function', ...Array.from({ length: 9 }, (_, i) => `    at f${i} (index.js:1:${i})`)].join('\n');
    record('error', e, 'abc1234', 'forest', new Date('2026-12-08T19:00:00Z'));
    const [it0] = errors();
    expect(it0).toEqual({ t: '2026-12-08T19:00:00.000Z', k: 'error', m: 'Error: x is not a function', s: e.stack.split('\n').slice(0, STACK_LINES).join('\n'), b: 'abc1234', w: 'forest', n: 1 });
    expect(Object.keys(it0).sort()).toEqual(['b', 'k', 'm', 'n', 's', 't', 'w']);
  });

  it('the same error again counts up; the last ERRLOG_MAX kept; a long message cut', () => {
    record('rejection', 'boom', 'b', 'hub'); record('rejection', 'boom', 'b', 'hub');
    expect(errors()).toHaveLength(1);
    expect(errors()[0].n).toBe(2);
    for (let i = 0; i < ERRLOG_MAX + 5; i++) record('error', `e${i}`, 'b', 'hub');
    expect(errors()).toHaveLength(ERRLOG_MAX);
    expect(errors().at(-1)!.m).toBe(`e${ERRLOG_MAX + 4}`);
    record('error', 'y'.repeat(MSG_MAX * 2), 'b', '');
    expect(errors().at(-1)!.m).toHaveLength(MSG_MAX);
  });

  it('a damaged record reads as none; the text is newest first; clear forgets', () => {
    localStorage.setItem(ERRLOG_KEY, '{oops');
    expect(errors()).toEqual([]);
    record('error', 'first', 'b', 'fairy'); record('error', 'second', 'b', 'fairy');
    expect(errorsText().indexOf('second')).toBeLessThan(errorsText().indexOf('first'));
    clearErrors();
    expect(errors()).toEqual([]);
  });
});

describe('the save kept by the browser', () => {
  beforeEach(() => { localStorage.clear(); });

  it('asks once, after the first play', async () => {
    const persist = vi.fn(async () => true);
    vi.stubGlobal('navigator', { ...navigator, storage: { persist, persisted: async () => true } });
    expect(await askPersist()).toBe(true);
    expect(localStorage.getItem(PERSIST_ASKED)).toBe('1');
    expect(await askPersist()).toBeNull();
    expect(persist).toHaveBeenCalledTimes(1);
    vi.unstubAllGlobals();
  });
});
