// TECH-13: a new version is switched on at the start screen before "Play" (one reload, no other page of the game
// answers) or once every page is closed; never after "Play". The browser's parts are stand-ins here.
import { describe, expect, it } from 'vitest';
import { ASK_MS, CHECK_EVERY_MS, CHECK_MS, CHECK_SEEN_MS, RENEW_MS, RETRY_MS, TAKE_MS, createUpdater, mainScript, type ChannelLike, type UpdateDeps, type UpdateInfo, type WorkerLike } from './update';

class FakeWorker implements WorkerLike {
  sent: unknown[] = [];
  private fs: (() => void)[] = [];
  constructor(public state: string) {}
  postMessage(m: unknown) { this.sent.push(m); }
  addEventListener(_t: 'statechange', f: () => void) { this.fs.push(f); }
  to(s: string) { this.state = s; for (const f of this.fs) f(); }
}

/** A world of pages: each has a channel joined to the others (as BroadcastChannel: a page does not hear itself). */
function bus() {
  const all: ChannelLike[] = [];
  const make = () => {
    const c: ChannelLike = {
      onmessage: null,
      postMessage: (m) => { for (const o of all) if (o !== c) queueMicrotask(() => o.onmessage?.({ data: m })); },
    };
    all.push(c);
    return c;
  };
  /** The page is gone: its channel no longer hears or answers. */
  make.drop = (c: ChannelLike) => { all.splice(all.indexOf(c), 1); };
  return make;
}

/**
 * `own`, `served`: the main script the page runs and the one its worker serves (absent: the page does not look);
 * `relaunchAfterMs`: the branch that is not switched on in the game.
 */
function page(o: { bus?: ReturnType<typeof bus>; waiting?: FakeWorker | null; installing?: FakeWorker | null; own?: string; served?: string | null; relaunchAfterMs?: number } = {}) {
  const timers: { at: number; f: () => void }[] = [];
  let now = 0;
  const changes: (() => void)[] = [];
  const found: (() => void)[] = [];
  const visible: ((ms: number) => void)[] = [];
  const leave: (() => void)[] = [];
  const store = new Map<string, string>();
  let mine: ChannelLike | null = null;
  const reg = {
    installing: o.installing ?? null, waiting: o.waiting ?? null, active: new FakeWorker('activated') as WorkerLike | null,
    updates: 0,
    /** What the site answers a check with: nothing new by default; a test puts a worker in, refuses, or never answers. */
    onUpdate: (() => {}) as () => void | Promise<void>,
    update: async () => { reg.updates++; await reg.onUpdate(); },
    addEventListener: (_t: 'updatefound', f: () => void) => { found.push(f); },
  };
  const s = { playing: false, reloads: 0, held: [] as boolean[], served: o.served ?? null, seen: true, online: true, idle: true };
  const back: (() => void)[] = [];
  const deps: UpdateDeps = {
    sw: { ready: Promise.resolve(reg), addEventListener: (_t, f) => { changes.push(f); } },
    channel: () => (mine = o.bus?.() ?? null),
    playing: () => s.playing,
    reload: () => { s.reloads++; },
    hold: (on) => { s.held.push(on); },
    session: { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => { store.set(k, v); }, removeItem: (k) => { store.delete(k); } },
    setTimeout: (f, ms) => { timers.push({ at: now + ms, f }); },
    onVisible: (f) => { visible.push(f); },
    onLeave: (f) => { leave.push(f); },
    now: () => now,
    ...(o.own === undefined ? {} : { own: () => o.own!, served: async () => s.served }),
    seen: () => s.seen,
    online: () => s.online,
    onOnline: (f) => { back.push(f); },
    // the game always knows whether its screen is free; whether a long absence is a launch is the setting alone
    idle: () => s.idle,
    ...(o.relaunchAfterMs === undefined ? {} : { relaunchAfterMs: o.relaunchAfterMs }),
  };
  const u = createUpdater(deps);
  const flush = async () => { for (let i = 0; i < 5; i++) await Promise.resolve(); };
  return {
    u, reg, s, store,
    /** Let time pass: microtasks first, then every timer due. */
    async pass(ms: number) {
      await flush();
      now += ms;
      for (;;) {
        const due = timers.filter((t) => t.at <= now).sort((a, b) => a.at - b.at)[0];
        if (!due) break;
        timers.splice(timers.indexOf(due), 1);
        due.f();
        await flush();
      }
    },
    /** The new worker took the page (clientsClaim after skipWaiting). */
    controllerchange() { for (const f of changes) f(); },
    updatefound(w: FakeWorker) { reg.installing = w; for (const f of found) f(); },
    show(ms: number) { for (const f of visible) f(ms); },
    /** The network is back. */
    online() { s.online = true; for (const f of back) f(); },
    leave() { for (const f of leave) f(); if (mine) o.bus?.drop(mine); },
  };
}
const SKIP = { type: 'SKIP_WAITING' };

describe('the start screen: a waiting new version is switched on with one reload', () => {
  it('a worker waiting at launch, no other page: SKIP_WAITING, "Play" held, and one reload when it has taken the page', async () => {
    const w = new FakeWorker('installed');
    const p = page({ bus: bus(), waiting: w });
    await p.pass(0);
    expect(p.u.state()).toBe('ready');
    expect(w.sent).toEqual([]);                 // first it asks whether another page of the game is open
    await p.pass(ASK_MS);
    expect(w.sent).toEqual([SKIP]);
    expect(p.s.held).toEqual([true]);
    expect(p.s.reloads).toBe(0);
    p.controllerchange();
    expect(p.s.reloads).toBe(1);
  });

  it('a new version that finishes installing while the start screen is on is switched on too', async () => {
    const p = page({ bus: bus() });
    await p.pass(0);
    expect(p.u.state()).toBe('none');
    const w = new FakeWorker('installing');
    p.updatefound(w);
    expect(p.u.state()).toBe('downloading');
    p.reg.installing = null; p.reg.waiting = w; w.to('installed');
    expect(p.u.state()).toBe('ready');
    await p.pass(ASK_MS);
    expect(w.sent).toEqual([SKIP]);
    p.controllerchange();
    expect(p.s.reloads).toBe(1);
  });

  it('another page that answers late (its frame took 2.5 s) still holds the update back; "Play" is free meanwhile', async () => {
    const b = bus(), w = new FakeWorker('installed');
    const other = b(), asked: unknown[] = [];
    other.onmessage = (e) => { asked.push(e.data); };
    const p = page({ bus: b, waiting: w });
    await p.pass(0);
    expect(asked).toEqual([{ t: 'who' }]);
    await p.pass(2500);
    expect(w.sent).toEqual([]);
    expect(p.s.held).toEqual([]);              // the child may press "Play" while the page asks
    other.postMessage({ t: 'here' });
    await p.pass(ASK_MS - 2500);
    expect(w.sent).toEqual([]);
    expect(p.u.held()).toBe('other-page');
    expect(p.s.reloads).toBe(0);
  });

  it('"Play" pressed while the page asks: the update waits for the next launch, no reload', async () => {
    const w = new FakeWorker('installed');
    const p = page({ bus: bus(), waiting: w });
    await p.pass(1000);
    p.s.playing = true;
    await p.pass(ASK_MS);
    expect(w.sent).toEqual([]);
    expect(p.u.held()).toBe('playing');
    expect(p.s.reloads).toBe(0);
  });

  it('the first worker taking the page (clientsClaim) is no update: no reload', async () => {
    const p = page({ bus: bus() });
    await p.pass(0);
    p.controllerchange();
    expect(p.s.reloads).toBe(0);
  });

  it('a worker that does not take the page in time: "Play" is given back, no second try in this tab', async () => {
    const w = new FakeWorker('installed');
    const p = page({ bus: bus(), waiting: w });
    await p.pass(ASK_MS);
    expect(w.sent).toEqual([SKIP]);
    await p.pass(TAKE_MS);
    expect(p.s.held).toEqual([true, false]);
    p.u.consider();
    await p.pass(ASK_MS);
    expect(w.sent).toEqual([SKIP]);
    expect(p.u.held()).toBe('tried');
    expect(p.s.reloads).toBe(0);
  });

  // Until 2026-12-01 such a page stayed old under the new worker for good: nothing waited, the state was "none", the
  // version line said nothing (the customer's «была просто старая версия без пометки»).
  it('the worker takes the page late, "Play" not pressed yet: the page reloads all the same, once', async () => {
    const w = new FakeWorker('installed');
    const p = page({ bus: bus(), waiting: w });
    await p.pass(ASK_MS);
    await p.pass(TAKE_MS + 20_000);
    p.reg.waiting = null;
    p.controllerchange();
    expect(p.s.reloads).toBe(1);
    p.controllerchange();
    expect(p.s.reloads).toBe(1);
  });

  it('the worker takes the page late, "Play" pressed meanwhile: no reload - and the page says its version differs', async () => {
    const w = new FakeWorker('installed');
    const p = page({ bus: bus(), waiting: w, own: 'index-OLD.js', served: 'index-OLD.js' });
    await p.pass(ASK_MS);
    await p.pass(TAKE_MS);
    p.s.playing = true;
    p.reg.waiting = null; p.s.served = 'index-NEW.js';
    p.controllerchange();
    await p.pass(0);
    expect(p.s.reloads).toBe(0);
    expect(p.s.held).toEqual([true, false]);
    expect(p.u.state()).toBe('differs');
  });

  it('after the reload into the new version (nothing waits) the try of the tab is forgotten', async () => {
    const p = page({ bus: bus() });
    p.store.set('amw-update-tried', '1');
    await p.pass(0);
    expect(p.store.has('amw-update-tried')).toBe(false);
  });
});

describe('the game is played: the version of the page stays', () => {
  it('after "Play" a waiting worker is never asked to take over, the page is not reloaded', async () => {
    const p = page({ bus: bus() });
    await p.pass(0);
    p.s.playing = true;
    const w = new FakeWorker('installing');
    p.updatefound(w);
    p.reg.installing = null; p.reg.waiting = w; w.to('installed');
    await p.pass(ASK_MS + TAKE_MS);
    p.show(60_000);
    await p.pass(ASK_MS);
    expect(w.sent).toEqual([]);
    expect(p.u.state()).toBe('ready');
    expect(p.u.held()).toBe('playing');
    p.controllerchange();                         // another page's doing, or the browser's
    expect(p.s.reloads).toBe(0);
  });

  it('"Play" pressed while the other pages were asked: nothing is taken', async () => {
    const w = new FakeWorker('installed');
    const p = page({ bus: bus(), waiting: w });
    await p.pass(0);
    p.s.playing = true;
    await p.pass(ASK_MS);
    expect(w.sent).toEqual([]);
    expect(p.u.held()).toBe('playing');
  });

  it('"Play" pressed after SKIP_WAITING (it was held, but say it came through): no reload when the worker takes the page', async () => {
    const w = new FakeWorker('installed');
    const p = page({ bus: bus(), waiting: w });
    await p.pass(ASK_MS);
    p.s.playing = true;
    p.controllerchange();
    expect(p.s.reloads).toBe(0);
    expect(p.s.held).toEqual([true, false]);
  });
});

describe('another page of the game is open', () => {
  it('a page that answers holds the update back; when it goes away the start screen takes it', async () => {
    const b = bus();
    const playing = page({ bus: b });
    playing.s.playing = true;
    await playing.pass(0);
    const w = new FakeWorker('installed');
    const start = page({ bus: b, waiting: w });
    await start.pass(0); await playing.pass(0);
    await start.pass(ASK_MS);
    expect(w.sent).toEqual([]);
    expect(start.u.held()).toBe('other-page');
    expect(start.s.reloads).toBe(0);
    playing.leave();                               // pagehide: "bye"
    await start.pass(0);
    await start.pass(ASK_MS);
    expect(w.sent).toEqual([SKIP]);
    start.controllerchange();
    expect(start.s.reloads).toBe(1);
  });

  it('without a channel (an old browser) the waiting worker is taken at once', async () => {
    const w = new FakeWorker('installed');
    const p = page({ waiting: w });
    await p.pass(0);
    expect(w.sent).toEqual([SKIP]);
  });
});

describe('the state for the parents\' section, and a page open for long', () => {
  it('none -> downloading -> ready, every change told', async () => {
    const p = page({ bus: bus() });
    const seen: string[] = [];
    p.u.onState((s) => seen.push(s));
    await p.pass(0);
    p.s.playing = true;
    const w = new FakeWorker('installing');
    p.updatefound(w);
    p.reg.installing = null; p.reg.waiting = w; w.to('installed');
    expect(seen).toEqual(['none', 'downloading', 'ready']);
  });

  it('back into view: a new version is asked for, however short the absence - but not more often than once in five minutes', async () => {
    const p = page({ bus: bus() });
    await p.pass(0);
    p.show(1000);
    expect(p.reg.updates).toBe(0);                 // the launch itself asked the site a moment ago
    await p.pass(CHECK_EVERY_MS - 1);
    p.show(1000);
    expect(p.reg.updates).toBe(0);
    await p.pass(1);
    p.show(1000);
    await p.pass(0);
    expect(p.reg.updates).toBe(1);
    p.show(60 * 60_000);                           // an hour hidden, but asked a moment ago
    await p.pass(0);
    expect(p.reg.updates).toBe(1);
    await p.pass(CHECK_EVERY_MS);
    p.show(1000);
    await p.pass(0);
    expect(p.reg.updates).toBe(2);
  });

  it('without service workers nothing is done and the state stays "none"', async () => {
    const u = createUpdater({
      sw: undefined, channel: () => null, playing: () => false, reload: () => { throw new Error('no reload'); }, hold: () => {},
      session: null, setTimeout: () => {}, onVisible: () => {}, onLeave: () => {},
    });
    await Promise.resolve();
    expect(u.state()).toBe('none');
  });
});

describe('renew: the site was updated under a page that is played, and a world of it cannot be had any more', () => {
  it('a waiting worker: SKIP_WAITING at once, while she plays, other pages or not; one reload when it has taken the page', async () => {
    const b = bus(), w = new FakeWorker('installed');
    const other = b();
    other.onmessage = (e) => { if ((e.data as { t: string }).t === 'who') other.postMessage({ t: 'here' }); };
    const p = page({ bus: b, waiting: w });
    p.s.playing = true;
    await p.pass(ASK_MS);
    expect(w.sent).toEqual([]);
    p.u.renew();
    p.u.renew();                                // asked twice: one try
    await p.pass(0);
    expect(w.sent).toEqual([SKIP]);
    expect(p.s.reloads).toBe(0);
    p.controllerchange();
    expect(p.s.reloads).toBe(1);
    await p.pass(RENEW_MS + TAKE_MS);
    expect(p.s.reloads).toBe(1);
  });

  it('no worker waiting yet: the site is asked for one, it installs, takes over, and the page reloads', async () => {
    const p = page({ bus: bus() });
    p.s.playing = true;
    await p.pass(0);
    const w = new FakeWorker('installing');
    p.reg.update = async () => { p.reg.updates++; p.reg.installing = w; };
    p.u.renew();
    await p.pass(1000);
    expect(p.reg.updates).toBe(1);
    expect(w.sent).toEqual([]);
    p.reg.installing = null; p.reg.waiting = w; w.to('installed');
    await p.pass(0);
    expect(w.sent).toEqual([SKIP]);
    p.controllerchange();
    expect(p.s.reloads).toBe(1);
  });

  it('no new worker comes, one never installs, or it never takes the page: the page reloads all the same, once', async () => {
    const p = page({ bus: bus() });
    p.s.playing = true;
    p.u.renew();
    await p.pass(0);
    expect(p.reg.updates).toBe(1);
    expect(p.s.reloads).toBe(1);                // the site has no new worker for it: the files come from the site
    await p.pass(RENEW_MS + TAKE_MS);
    expect(p.s.reloads).toBe(1);
    const r = page({ bus: bus() });
    r.reg.update = async () => { r.reg.updates++; r.reg.installing = new FakeWorker('installing'); };
    r.u.renew();
    await r.pass(RENEW_MS - 1);
    expect(r.s.reloads).toBe(0);
    await r.pass(1);
    expect(r.s.reloads).toBe(1);
    const w = new FakeWorker('installed');
    const q = page({ bus: bus(), waiting: w });
    q.s.playing = true;
    q.u.renew();
    await q.pass(TAKE_MS);
    expect(w.sent).toEqual([SKIP]);
    expect(q.s.reloads).toBe(1);
    q.controllerchange();
    await q.pass(RENEW_MS + TAKE_MS);
    expect(q.s.reloads).toBe(1);
  });

  it('without service workers: the page reloads at once', () => {
    let reloads = 0;
    const u = createUpdater({
      sw: undefined, channel: () => null, playing: () => true, reload: () => { reloads++; }, hold: () => {},
      session: null, setTimeout: () => {}, onVisible: () => {}, onLeave: () => {},
    });
    u.renew();
    expect(reloads).toBe(1);
  });
});

describe('the site is asked for a new version: what came of it, and when', () => {
  const told = (p: ReturnType<typeof page>) => { const seen: UpdateInfo[] = []; p.u.onInfo((i) => seen.push(i)); return seen; };

  it('nothing new: "latest", with the time of the asking; the state stays "none"', async () => {
    const p = page({ bus: bus() });
    await p.pass(1000);
    const seen = told(p);
    expect(seen[0]).toMatchObject({ can: true, state: 'none', checking: false, last: null });
    const res = p.u.check();
    expect(p.u.info().checking).toBe(true);
    await p.pass(0);
    expect(await res).toBe('latest');
    expect(p.u.info()).toMatchObject({ state: 'none', checking: false, last: { at: 1000, result: 'latest' } });
    expect(seen.some((i) => i.checking)).toBe(true);
    expect(seen.at(-1)!.last).toEqual({ at: 1000, result: 'latest' });
  });

  it('a new version found: "found", the state goes to "downloading" and, installed, to "ready" - nothing is switched on while she plays', async () => {
    const p = page({ bus: bus() });
    await p.pass(0);
    p.s.playing = true;
    const w = new FakeWorker('installing');
    p.reg.onUpdate = () => { p.updatefound(w); };
    const res = p.u.check();
    await p.pass(0);
    expect(await res).toBe('found');
    expect(p.u.info()).toMatchObject({ state: 'downloading', installing: true, last: { result: 'found' } });
    p.reg.installing = null; p.reg.waiting = w; w.to('installed');
    await p.pass(ASK_MS + TAKE_MS);
    expect(p.u.info()).toMatchObject({ state: 'ready', waiting: true });
    expect([w.sent, p.s.reloads]).toEqual([[], 0]);
  });

  it('no network: "offline" - without a request when the device says so, and when the request is refused', async () => {
    const p = page({ bus: bus() });
    await p.pass(0);
    p.s.online = false;
    expect(await p.u.check()).toBe('offline');
    expect(p.reg.updates).toBe(0);
    p.s.online = true;
    p.reg.onUpdate = () => { throw new TypeError('Failed to fetch'); };
    const res = p.u.check();
    await p.pass(0);
    expect(await res).toBe('offline');
    expect(p.reg.updates).toBe(1);
    expect(p.u.info().last?.result).toBe('offline');
  });

  it('the site does not answer in fifteen seconds: "failed", and the page is free to ask again', async () => {
    const p = page({ bus: bus() });
    await p.pass(0);
    p.reg.onUpdate = () => new Promise<void>(() => {});
    const res = p.u.check();
    await p.pass(CHECK_MS - 1);
    expect(p.u.info().checking).toBe(true);
    await p.pass(1);
    expect(await res).toBe('failed');
    expect(p.u.info()).toMatchObject({ checking: false, last: { result: 'failed' } });
  });

  it('one asking at a time: a second call gets the answer of the first', async () => {
    const p = page({ bus: bus() });
    await p.pass(0);
    const a = p.u.check(), b = p.u.check();
    await p.pass(0);
    expect([await a, await b, p.reg.updates]).toEqual(['latest', 'latest', 1]);
  });

  it('a new version that does not download (its worker is gone before it was installed) is no "nothing new": "failed"', async () => {
    const p = page({ bus: bus() });
    await p.pass(500);
    const w = new FakeWorker('installing');
    p.updatefound(w);
    expect(p.u.state()).toBe('downloading');
    p.reg.installing = null; w.to('redundant');
    expect(p.u.info()).toMatchObject({ state: 'none', last: { at: 500, result: 'failed' } });
    // a worker that was installed and then replaced by a newer one is no failure
    const q = page({ bus: bus() });
    await q.pass(0);
    const v = new FakeWorker('installing');
    q.updatefound(v);
    v.to('installed'); q.reg.installing = null; v.to('redundant');
    expect(q.u.info().last).toBeNull();
  });

  it('after a failure the site is asked again by itself: in a minute, five, fifteen - then no more; a good answer ends it', async () => {
    const p = page({ bus: bus() });
    await p.pass(0);
    p.reg.onUpdate = () => { throw new TypeError('Failed to fetch'); };
    const first = p.u.check();
    await p.pass(0);
    await first;
    expect(RETRY_MS).toEqual([60_000, 5 * 60_000, 15 * 60_000]);
    let n = 1;
    for (const ms of RETRY_MS) {
      await p.pass(ms - 1);
      expect(p.reg.updates, String(ms)).toBe(n);
      await p.pass(1);
      expect(p.reg.updates, String(ms)).toBe(++n);
    }
    await p.pass(30 * 60_000);
    expect(p.reg.updates).toBe(4);                 // no fourth try by itself (the hourly asking, nine minutes on, is another matter)
    // and one that came through ends the tries
    const q = page({ bus: bus() });
    await q.pass(0);
    q.reg.onUpdate = () => { throw new TypeError('Failed to fetch'); };
    const bad = q.u.check(); await q.pass(0); await bad;
    q.reg.onUpdate = () => {};
    await q.pass(RETRY_MS[0]);
    expect([q.reg.updates, q.u.info().last?.result]).toEqual([2, 'latest']);
    await q.pass(RETRY_MS[1] + RETRY_MS[2]);
    expect(q.reg.updates).toBe(2);
  });

  it('the network is back after "offline": asked at once', async () => {
    const p = page({ bus: bus() });
    await p.pass(0);
    p.s.online = false;
    await p.u.check();
    expect(p.reg.updates).toBe(0);
    p.online();
    await p.pass(0);
    expect([p.reg.updates, p.u.info().last?.result]).toEqual([1, 'latest']);
    p.online();                                     // nothing was wrong: not asked again
    await p.pass(0);
    expect(p.reg.updates).toBe(1);
  });

  it('a page that stays in view asks once an hour; a hidden one does not', async () => {
    const p = page({ bus: bus() });
    await p.pass(CHECK_SEEN_MS - 1);
    expect(p.reg.updates).toBe(0);
    await p.pass(1);
    expect(p.reg.updates).toBe(1);
    p.s.seen = false;
    await p.pass(CHECK_SEEN_MS);
    expect(p.reg.updates).toBe(1);
    p.s.seen = true;
    await p.pass(CHECK_SEEN_MS);
    expect(p.reg.updates).toBe(2);
  });

  it('without service workers: nothing can be asked ("can" is false), a check says "failed" and asks nobody', async () => {
    const u = createUpdater({
      sw: undefined, channel: () => null, playing: () => false, reload: () => { throw new Error('no reload'); }, hold: () => {},
      session: null, setTimeout: () => { throw new Error('no timer'); }, onVisible: () => {}, onLeave: () => {},
    });
    expect(u.info()).toMatchObject({ can: false, state: 'none', checking: false, last: null });
    expect(await u.check()).toBe('failed');
  });
});

describe('the page is of another build than its worker ("differs")', () => {
  it('the main script of a page is read from its text', () => {
    expect(mainScript('<script type="module" crossorigin src="./assets/index-BASDMDVG.js"></script>')).toBe('index-BASDMDVG.js');
    expect(mainScript('https://x.test/academy/assets/index-a_B-9.js https://x.test/academy/registerSW.js')).toBe('index-a_B-9.js');
    expect(mainScript('<link rel="stylesheet" href="./assets/index-B9a1Kbvj.css">')).toBeNull();
    expect(mainScript('')).toBeNull();
  });

  it('the same script as the worker serves: nothing differs; the very first worker taking the page is no update', async () => {
    const p = page({ bus: bus(), own: 'index-A.js', served: 'index-A.js' });
    await p.pass(0);
    p.controllerchange();
    await p.pass(0);
    expect([p.u.state(), p.s.reloads]).toEqual(['none', 0]);
    expect(p.u.info()).toMatchObject({ own: 'index-A.js', served: 'index-A.js' });
  });

  it('another page took the update while this one was played: no reload, the state says "differs"', async () => {
    const p = page({ bus: bus(), own: 'index-A.js', served: 'index-A.js' });
    await p.pass(0);
    p.s.playing = true;
    p.s.served = 'index-B.js';
    p.controllerchange();
    await p.pass(0);
    expect([p.u.state(), p.s.reloads]).toEqual(['differs', 0]);
    expect(p.u.info()).toMatchObject({ own: 'index-A.js', served: 'index-B.js', waiting: false, installing: false });
  });

  it('seen at the launch and on every return into view, whoever changed the worker and whenever', async () => {
    const p = page({ bus: bus(), own: 'index-A.js', served: 'index-B.js' });
    await p.pass(0);
    expect(p.u.state()).toBe('differs');
    const q = page({ bus: bus(), own: 'index-A.js', served: 'index-A.js' });
    await q.pass(0);
    q.s.served = 'index-B.js';                      // changed while the page was frozen: no event came
    q.show(1000);
    await q.pass(0);
    expect(q.u.state()).toBe('differs');
  });

  it('a version that waits or downloads is told first: "ready" and "downloading" come before "differs"', async () => {
    const w = new FakeWorker('installed');
    const p = page({ bus: bus(), waiting: w, own: 'index-A.js', served: 'index-B.js' });
    p.s.playing = true;
    await p.pass(0);
    expect(p.u.state()).toBe('ready');
    const q = page({ bus: bus(), installing: new FakeWorker('installing'), own: 'index-A.js', served: 'index-B.js' });
    await q.pass(0);
    expect(q.u.state()).toBe('downloading');
  });

  it('a worker that serves no page of the game (it cannot be read): nothing is said', async () => {
    const p = page({ bus: bus(), own: 'index-A.js', served: null });
    await p.pass(0);
    expect(p.u.state()).toBe('none');
  });
});

describe('"update now": the grown-up\'s own hand (the parents\' section)', () => {
  it('a version waits: SKIP_WAITING at once - she plays, another page answers, the tab has tried before - and one reload when it has taken the page', async () => {
    const make = bus();
    const other = page({ bus: make });
    await other.pass(0);
    const w = new FakeWorker('installed');
    const p = page({ bus: make, waiting: w });
    p.store.set('amw-update-tried', '1');
    p.s.playing = true;
    await p.pass(ASK_MS);
    expect(w.sent).toEqual([]);
    p.u.apply();
    await p.pass(0);
    expect([w.sent, p.s.reloads]).toEqual([[SKIP], 0]);
    p.controllerchange();
    p.controllerchange();
    expect(p.s.reloads).toBe(1);
    await p.pass(TAKE_MS + RENEW_MS);
    expect(p.s.reloads).toBe(1);
    // the other page is not reloaded: it is played or not, its own rule stands
    other.controllerchange();
    expect(other.s.reloads).toBe(0);
  });

  it('the page only differs from its worker: nothing to wait for, it reloads at once, once', async () => {
    const p = page({ bus: bus(), own: 'index-A.js', served: 'index-B.js' });
    p.s.playing = true;
    await p.pass(0);
    p.u.apply();
    expect(p.s.reloads).toBe(1);
    p.u.apply();
    await p.pass(TAKE_MS + RENEW_MS);
    expect([p.s.reloads, p.reg.updates]).toEqual([1, 0]);
  });

  it('nothing waits and nothing differs: the site is asked first, as `renew` does, and the page reloads once', async () => {
    const p = page({ bus: bus(), own: 'index-A.js', served: 'index-A.js' });
    p.s.playing = true;
    await p.pass(0);
    p.u.apply();
    await p.pass(RENEW_MS + TAKE_MS);
    expect([p.reg.updates, p.s.reloads]).toEqual([1, 1]);
  });

  it('the worker that waits does not take the page: the page reloads all the same after five seconds, once', async () => {
    const w = new FakeWorker('installed');
    const p = page({ bus: bus(), waiting: w });
    p.s.playing = true;
    await p.pass(0);
    p.u.apply();
    await p.pass(TAKE_MS - 1);
    expect(p.s.reloads).toBe(0);
    await p.pass(1);
    expect(p.s.reloads).toBe(1);
  });
});

describe('a long absence taken for a launch: written, not switched on (a question to the customer)', () => {
  it('without the setting a page back after a day with a version ready is not reloaded', async () => {
    const w = new FakeWorker('installed');
    const p = page({ bus: bus(), waiting: w });
    p.s.playing = true;
    await p.pass(0);
    p.show(24 * 3600_000);
    await p.pass(TAKE_MS);
    expect([w.sent, p.s.reloads]).toEqual([[], 0]);
  });

  it('with it: back after that long, a version ready, nothing on screen to break - taken; a task on screen, or a shorter absence - not', async () => {
    const HALF_HOUR = 30 * 60_000;
    for (const [hidden, idle, taken] of [[HALF_HOUR, true, true], [HALF_HOUR - 1, true, false], [HALF_HOUR, false, false]] as const) {
      const w = new FakeWorker('installed');
      const p = page({ bus: bus(), waiting: w, relaunchAfterMs: HALF_HOUR });
      p.s.playing = true; p.s.idle = idle;
      await p.pass(0);
      p.show(hidden);
      await p.pass(0);
      expect(w.sent, `${hidden} ${idle}`).toEqual(taken ? [SKIP] : []);
    }
  });
});
