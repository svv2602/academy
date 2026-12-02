/**
 * The start watchdog of index.html (TECH-08): its own script, run here against a made-up page. The code of the game
 * that did not load (an error of the module script) or did not run in time gets one reload by itself per chain of
 * loads; the second failure in a row shows the message of a failed load with "try again", without the game's code.
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { runInNewContext } from 'node:vm';
import { describe, expect, it } from 'vitest';
import { STRINGS } from './strings';

const HTML = readFileSync(join(__dirname, '../../index.html'), 'utf8');
const SCRIPT = /<script>\s*(\(function \(\) \{[\s\S]*?\}\)\(\);)\s*<\/script>/.exec(HTML)?.[1] ?? '';
const WAIT_MS = 20000;

class Classes { private s = new Set<string>(); constructor(...c: string[]) { for (const x of c) this.s.add(x); }
  add(c: string) { this.s.add(c); } remove(c: string) { this.s.delete(c); } contains(c: string) { return this.s.has(c); } }
interface El { id: string; classList: Classes; textContent: string; onclick: null | ((this: El) => void); attrs: Record<string, string>; getAttribute(k: string): string | null }
const el = (id: string, hidden = true, attrs: Record<string, string> = {}): El =>
  ({ id, classList: hidden ? new Classes('hidden') : new Classes(), textContent: '', onclick: null, attrs, getAttribute(k) { return this.attrs[k] ?? null; } });
class Store { m = new Map<string, string>(); getItem(k: string) { return this.m.get(k) ?? null; } setItem(k: string, v: string) { this.m.set(k, String(v)); } removeItem(k: string) { this.m.delete(k); } }

/** One page: the script run with the given session (it outlives a reload, as sessionStorage does) and language. */
function page({ session = new Store() as Store | null, lang = null as string | null, modules = true, readyState = 'complete' } = {}) {
  const listeners: Record<string, ((e: unknown) => void)[]> = {};
  const docListeners: Record<string, (() => void)[]> = {};
  const timers: { at: number; f: () => void }[] = [];
  let now = 0, reloads = 0;
  const local = new Store();
  if (lang) local.setItem('amw-lang', lang);
  const els: Record<string, El> = { title: el('title', false), notice: el('notice'), noticeText: el('noticeText', false), retry: el('retry'), loading: el('loading', false), setup: el('setup') };
  const langs = [el('uk', false, { 'data-lang': 'uk' }), el('ru', false, { 'data-lang': 'ru' })];
  const doc = {
    readyState, documentElement: { lang: 'uk' },
    createElement: () => (modules ? { noModule: false } : {}),
    getElementById: (id: string) => els[id] ?? null,
    querySelectorAll: () => langs,
    addEventListener: (k: string, f: () => void) => { (docListeners[k] ??= []).push(f); },
  };
  const win: Record<string, unknown> = {
    document: doc,
    get sessionStorage() { if (!session) throw new Error('SecurityError'); return session; },
    localStorage: local,
    location: { reload: () => { reloads++; } },
    performance: { now: () => now },
    setTimeout: (f: () => void, ms: number) => { timers.push({ at: now + ms, f }); return timers.length; },
    clearTimeout: (n: number) => { if (timers[n - 1]) timers[n - 1].f = () => {}; },
    addEventListener: (k: string, f: (e: unknown) => void) => { (listeners[k] ??= []).push(f); },
  };
  win.window = win;
  runInNewContext(SCRIPT, win);
  const fire = (k: string, e: unknown = {}) => { for (const f of listeners[k] ?? []) f(e); };
  return {
    win, els, langs, doc, session,
    get reloads() { return reloads; },
    shown: () => !els.notice.classList.contains('hidden') && !els.retry.classList.contains('hidden'),
    entryFails: () => fire('error', { target: { tagName: 'SCRIPT', type: 'module' } }),
    otherFails: () => { fire('error', { target: { tagName: 'IMG' } }); fire('error', { target: { tagName: 'SCRIPT', type: '' } }); },
    started: () => (win.amwStarted as () => void)(),
    load: () => fire('load'),
    leave: () => fire('pagehide'),
    domReady: () => { doc.readyState = 'interactive'; for (const f of docListeners.DOMContentLoaded ?? []) f(); },
    pass: (ms: number) => { now += ms; for (const t of timers.filter((x) => x.at <= now)) { const f = t.f; t.f = () => {}; f(); } },
    log: () => JSON.parse(session?.getItem('amw-start-watchdog') ?? '[]') as string[],
  };
}

describe('the start watchdog of index.html', () => {
  it('is in index.html before the code of the game, and says what src/ui/strings.ts says', () => {
    expect(SCRIPT).toContain('amwStarted');
    expect(HTML.indexOf(SCRIPT)).toBeLessThan(HTML.indexOf('<script type="module"'));
    for (const l of ['uk', 'ru'] as const) {
      expect(SCRIPT).toContain(`'${STRINGS[l].load_failed}'`);
      expect(SCRIPT).toContain(`'${STRINGS[l].retry}'`);
      expect(SCRIPT).toContain(`'${STRINGS[l].title}'`);
    }
    expect(readFileSync(join(__dirname, '../main.ts'), 'utf8')).toMatch(/\.amwStarted\?\.\(\);/);
  });

  it('the code did not load: one reload by itself, marked; the same failure after it shows the message, no second reload', () => {
    const session = new Store();
    const one = page({ session });
    one.entryFails();
    expect(one.reloads).toBe(1);
    expect(one.shown()).toBe(false);
    expect(one.log()).toEqual(['the code of the game did not load']);
    const two = page({ session });
    two.entryFails();
    two.load(); two.pass(WAIT_MS * 3);
    expect(two.reloads).toBe(0);
    expect(two.shown()).toBe(true);
    expect(two.els.noticeText.textContent).toBe(STRINGS.uk.load_failed);
    expect(two.els.retry.textContent).toBe(STRINGS.uk.retry);
    expect(two.els.loading.classList.contains('hidden')).toBe(true);
    expect(two.log()).toHaveLength(1);
    // "try again": a chain of its own - the mark is gone and the page reloads
    two.els.retry.onclick!.call(two.els.retry);
    expect(two.reloads).toBe(1);
    expect(session.getItem('amw-start-try')).toBeNull();
  });

  it('the code ran: the mark is gone, a later error or the time after load does nothing, the next failure has its reload', () => {
    const session = new Store();
    page({ session }).entryFails();
    const ok = page({ session });
    ok.started();
    expect(session.getItem('amw-start-try')).toBeNull();
    ok.load(); ok.entryFails(); ok.pass(WAIT_MS * 3);
    expect(ok.reloads).toBe(0);
    expect(ok.shown()).toBe(false);
    const later = page({ session });
    later.entryFails();
    expect(later.reloads).toBe(1);
    expect(later.log()).toHaveLength(2);
  });

  it('the code neither loaded nor ran: the reload comes WAIT_MS after load, not before, and not without load', () => {
    const p = page();
    p.pass(WAIT_MS * 5);
    expect(p.reloads).toBe(0);
    p.load(); p.pass(WAIT_MS - 1);
    expect(p.reloads).toBe(0);
    p.pass(1);
    expect(p.reloads).toBe(1);
    expect(p.log()).toEqual([`the code of the game did not run in ${WAIT_MS / 1000} s after the page loaded`]);
  });

  it('a page that goes away is not watched: no reload, no mark, nothing in its log', () => {
    const p = page();
    p.load(); p.leave(); p.entryFails(); p.pass(WAIT_MS * 2);
    expect(p.reloads).toBe(0);
    expect(p.session?.getItem('amw-start-try')).toBeNull();
    expect(p.log()).toEqual([]);
  });

  it('the other errors of the page are not its business', () => {
    const p = page();
    p.otherFails(); p.load(); p.started(); p.pass(WAIT_MS * 2);
    expect(p.reloads).toBe(0);
  });

  it('a message shown before the code ran late gives way to the game', () => {
    const session = new Store();
    session.setItem('amw-start-try', 'before');
    const p = page({ session });
    p.load(); p.pass(WAIT_MS);
    expect(p.shown()).toBe(true);
    p.started();
    expect(p.shown()).toBe(false);
    expect(p.els.loading.classList.contains('hidden')).toBe(false);
  });

  it('no session storage: no reload it could not count - the message at once; no modules: nothing at all', () => {
    const p = page({ session: null });
    p.entryFails();
    expect(p.reloads).toBe(0);
    expect(p.shown()).toBe(true);
    const old = page({ modules: false });
    old.entryFails(); old.load(); old.pass(WAIT_MS * 2);
    expect(old.reloads).toBe(0);
    expect(old.shown()).toBe(false);
    expect(old.win.amwStarted).toBeUndefined();
  });

  it('the message in the language chosen before, and the language buttons switch it', () => {
    const session = new Store();
    session.setItem('amw-start-try', 'before');
    const p = page({ session, lang: 'ru', readyState: 'loading' });
    p.entryFails();
    expect(p.shown()).toBe(false);   // the start panel is not parsed yet
    p.domReady();
    expect(p.els.noticeText.textContent).toBe(STRINGS.ru.load_failed);
    expect(p.els.retry.textContent).toBe(STRINGS.ru.retry);
    expect(p.els.title.textContent).toBe(STRINGS.ru.title);
    p.langs[0].onclick!.call(p.langs[0]);
    expect(p.els.noticeText.textContent).toBe(STRINGS.uk.load_failed);
    expect((p.win.localStorage as Store).getItem('amw-lang')).toBe('uk');
  });
});
