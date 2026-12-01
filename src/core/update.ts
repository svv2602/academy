// A new version of the game (TECH-13): it is switched on at a launch, never in the middle of a game.
// The service worker of a new build installs while the game is played and waits (vite.config.ts: registerType
// 'prompt', skipWaiting false). It becomes the active one either when every page of the game is closed (the browser
// does that), or here: while the start screen is on ("Play" not pressed yet) and no other page of the game answers,
// this page asks the waiting worker to take over (the message SKIP_WAITING, its listener is the one workbox writes into
// sw.js) and reloads itself once, when the new worker has taken it. After "Play" this page does it at one moment only:
// when it comes back into view after RELAUNCH_MS or more in the background (below).
//
// A long absence is a launch (the customer's decision of 2026-12-02, which changes the one of 2026-11-19 "never in the
// middle of a game" in this one point). The game installed on a phone comes back from the background straight into the
// game: it is never "launched", so a version that waited never came. A played page that comes back into view after
// RELAUNCH_MS or more hidden, with a new version ready ("ready" or "differs") and nothing on screen to break (`idle`:
// no task, scene, card or open panel), takes the version as a launch would: the game is stored (the page's own leaving
// does it), the page reloads once, and the start screen's "Play" puts the heroine where she stood. It is decided at the
// moment of the return only: something on screen then, or another page of the game answering, and nothing happens
// until the next such return - the page never waits for a quiet moment to reload under the child's hands.
//
// "Another page of the game" is one that answers on the channel below: a page frozen in the background by the browser
// does not answer and does not hold the update back - it is not played, and when it wakes it has the files it already
// loaded; a file it has not asked for yet is the new build's, just as without the service worker (the hosting keeps the
// last build only).
//
// The state is shown to the grown-ups in the parents' section (`onState`, `onInfo`), not spoken: "none", "downloading"
// (a new worker installs), "ready" (it waits for the next launch), "differs" (the worker of this page is already of
// another build than the page itself: another page of the game took the update, or the new worker took this page too
// late for its reload - nothing waits, nothing installs, and the page is old all the same; without this state such a
// page showed its old version with no word of it, the customer's report of 2026-12-01).
//
// The grown-up's button (the parents' section, the customer's word of 2026-12-01): `check` asks the site for a new
// version and says what came of it - and when; `apply` switches a new version on now, by the grown-up's own hand,
// behind the gate of the section. That is no part of the automaton above: by itself a played page changes its version
// only as it comes back from a long absence.
//
// The site is asked by itself too, only to find and download: when the page comes back into view (not more often than
// CHECK_EVERY_MS), once in CHECK_SEEN_MS while it stays in view, and again after a check or a download that failed.

export type UpdateState = 'none' | 'downloading' | 'ready' | 'differs';
/**
 * What the last asking of the site gave: nothing newer than this page's worker; a new version found (it downloads, or
 * waits); no network; or it could not be done - the site did not answer in time, or the new version did not download.
 */
export type CheckResult = 'latest' | 'found' | 'offline' | 'failed';
/** All the grown-ups are shown, and what the line of diagnosis says. */
export interface UpdateInfo {
  /** There are service workers: a new version can be asked for and switched on. */
  can: boolean;
  state: UpdateState;
  /** The site is being asked now. */
  checking: boolean;
  /** The last asking: when (ms of the device's clock) and what it gave; null - not asked since this page was loaded. */
  last: { at: number; result: CheckResult } | null;
  /** The main script this page runs, and the one its worker serves now (null - not known). */
  own: string | null; served: string | null;
  waiting: boolean; installing: boolean;
  /** The last return from the background: when, how long the page was hidden, what it came to; null - none since the load. */
  back: { at: number; hiddenMs: number; did: UpdateBack } | null;
}
/** Why the waiting worker was not asked to take over (for the walkthrough, `__game.update`). */
export type UpdateHeld = null | 'playing' | 'other-page' | 'tried';
/**
 * What a return of the page from the background came to: too short an absence for a launch ("short"); the start screen,
 * which takes a version its own way ("start"); the other pages are being asked ("asking"); no version to take
 * ("nothing"); a task, scene, card or panel on screen ("busy"); another page of the game answered ("other-page"); or
 * the version is being taken ("taken": the reload follows).
 */
export type UpdateBack = 'short' | 'start' | 'asking' | 'nothing' | 'busy' | 'other-page' | 'taken';

/** The part of a worker and a registration this module uses (a stand-in in the unit test). */
export interface WorkerLike {
  state: string;
  postMessage(m: unknown): void;
  addEventListener(type: 'statechange', f: () => void): void;
}
export interface RegistrationLike {
  installing: WorkerLike | null;
  waiting: WorkerLike | null;
  active: WorkerLike | null;
  update(): Promise<unknown>;
  addEventListener(type: 'updatefound', f: () => void): void;
}
export interface ContainerLike {
  ready: Promise<RegistrationLike>;
  addEventListener(type: 'controllerchange', f: () => void): void;
}
export interface ChannelLike {
  postMessage(m: unknown): void;
  onmessage: ((e: { data: unknown }) => void) | null;
}

export interface UpdateDeps {
  /** navigator.serviceWorker; undefined without service workers (the development server, an old browser). */
  sw: ContainerLike | undefined;
  /** A channel shared by every page of the game of this origin (BroadcastChannel). */
  channel: () => ChannelLike | null;
  /** True once "Play" was pressed in this page: from then on the version of this page stays. */
  playing: () => boolean;
  /** Reload this page (location.reload). */
  reload: () => void;
  /** Hold "Play" while the new worker takes over, so the game does not start a moment before the reload. */
  hold: (on: boolean) => void;
  /** sessionStorage of this page: one try per launch of a tab, a second reload into the same waiting worker is not made. */
  session: { getItem(k: string): string | null; setItem(k: string, v: string): void; removeItem(k: string): void } | null;
  setTimeout: (f: () => void, ms: number) => unknown;
  /** The page became visible again (document visibilitychange); `hiddenMs` is how long it was hidden. */
  onVisible: (f: (hiddenMs: number) => void) => void;
  /** The page goes away (pagehide). */
  onLeave: (f: () => void) => void;
  /** The device's clock, ms (Date.now). */
  now?: () => number;
  /** The file name of the main script this page runs; null - not known (the development server). */
  own?: () => string | null;
  /**
   * The file name of the main script in the page this page's worker serves now - read from the worker's own store, no
   * network; null - no worker holds this page, or it cannot be read.
   */
  served?: () => Promise<string | null>;
  /** The page is in view now (absent: it is). */
  seen?: () => boolean;
  /** The device says it has a network (navigator.onLine; absent: it has). */
  online?: () => boolean;
  /** The network came back (window "online"). */
  onOnline?: (f: () => void) => void;
  /**
   * A played page that comes back after this long in the background, with a new version ready and nothing on screen to
   * break (`idle`), takes the version as a launch would (the customer's decision of 2026-12-02). Absent or null -
   * never; the game gives RELAUNCH_MS.
   */
  relaunchAfterMs?: number | null;
  /** Nothing on screen to break: no task, scene, card or open panel - the heroine stands free (absent: never so). */
  idle?: () => boolean;
}

export const CHANNEL = 'amw-pages';
/**
 * How long a page waits for an answer of another page of the game before it takes the update. A page that is played
 * answers from its main thread, between its frames: on a slow device a frame may take a second (the software renderer
 * of the walkthrough drew one a second, and 400 ms let a second page take the update from under the game, 2026-11-21).
 * The wait is on the start screen only, before "Play", and only while a new version waits; "Play" is not held meanwhile.
 */
export const ASK_MS = 3000;
/** How long the new worker gets to take the page after SKIP_WAITING; nothing happens if it does not. */
export const TAKE_MS = 5000;
/** A page that comes back into view asks for a new version, but not more often than this (it may have been open for days). */
export const CHECK_EVERY_MS = 5 * 60_000;
/** A page that stays in view asks once in this long. */
export const CHECK_SEEN_MS = 60 * 60_000;
/** How long the site gets to answer a check. */
export const CHECK_MS = 15_000;
/** After a check that failed, or a new version that did not download, the site is asked again after these, then no more by itself. */
export const RETRY_MS: readonly number[] = [60_000, 5 * 60_000, 15 * 60_000];
/** A played page that was hidden this long comes back as a launch (the customer's decision of 2026-12-02). */
export const RELAUNCH_MS = 30 * 60_000;
const TRIED = 'amw-update-tried';
/** How long `renew` waits for the new worker to install before it reloads without it. */
export const RENEW_MS = 15_000;

export interface Updater {
  state(): UpdateState;
  held(): UpdateHeld;
  /** What the last return from the background came to (`info().back.did`; null - none yet): for the walkthrough. */
  back(): UpdateBack | null;
  onState(f: (s: UpdateState) => void): void;
  /** Look again whether the waiting worker can take over (the start screen, a page of the game gone). */
  consider(): void;
  /**
   * The site already holds another version than this page and this page can no longer have a world of it (a file of
   * its list is gone: src/core/worldcache.ts 'changed'): the new version is taken now, in the middle of a game, and
   * the page reloads into it. The new worker is looked for first (`update`, at most RENEW_MS for it to install), asked
   * to take over and the page reloads when it has; without a new worker (none came, or there are no service workers)
   * the page reloads all the same - the files the old worker does not hold come from the site.
   */
  renew(): void;
  /**
   * Asks the site for a new version now and tells what came of it (the grown-up's button; the page does it by itself
   * too). One asking at a time: a second call gets the answer of the one going on. Nothing is switched on.
   */
  check(): Promise<CheckResult>;
  /**
   * The grown-up's own "update now" (the parents' section): the waiting version is switched on and the page reloads
   * into it, once - in the middle of a game too, other pages or not (it is an adult's command, and the caller has
   * stored the game). A page that only differs from its worker has nothing to wait for and reloads at once.
   */
  apply(): void;
  info(): UpdateInfo;
  /** Told at once and after every change of anything of `info`. */
  onInfo(f: (i: UpdateInfo) => void): void;
}

export function createUpdater(d: UpdateDeps): Updater {
  let reg: RegistrationLike | null = null;
  let st: UpdateState = 'none';
  let why: UpdateHeld = null;
  let asking = false;
  let taking = false;
  let renewing = false;
  /** A return from a long absence asked the waiting worker to take over: its taking the page reloads it. */
  let relaunching = false;
  let returned: UpdateInfo['back'] = null;
  let reloaded = false;
  /** The one reload of `renew`, whichever comes first: the new worker took the page, or the wait for it is over. */
  const renewReload = () => { if (!reloaded) { reloaded = true; d.reload(); } };
  const listeners: ((s: UpdateState) => void)[] = [];
  const watchers: ((i: UpdateInfo) => void)[] = [];
  const now = () => d.now?.() ?? Date.now();
  /** SKIP_WAITING was sent from the start screen and the new worker has not taken the page yet (however late it does). */
  let took = false;
  /** The worker of this page serves another build than the page runs. */
  let differs = false;
  let servedName: string | null = null;
  let checking: Promise<CheckResult> | null = null;
  let last: UpdateInfo['last'] = null;
  /** The launch of the page asked the site itself (the browser does at every navigation). */
  let asked = now();
  let retries = 0;
  const info = (): UpdateInfo => ({
    can: !!d.sw, state: st, checking: checking !== null, last, own: d.own?.() ?? null, served: servedName,
    waiting: !!reg?.waiting, installing: !!reg?.installing, back: returned,
  });
  const tell = () => { const i = info(); for (const f of watchers) f(i); };
  const set = (s: UpdateState) => { if (s !== st) { st = s; for (const f of listeners) f(s); } tell(); };
  const channel = d.channel();
  let answers = 0;

  // Every page of the game answers the question "anybody here?" and says when it goes away.
  if (channel) {
    channel.onmessage = (e) => {
      const m = e.data as { t?: string } | null;
      if (m?.t === 'who') channel.postMessage({ t: 'here' });
      else if (m?.t === 'here') answers++;
      else if (m?.t === 'bye') consider();
    };
  }
  d.onLeave(() => { channel?.postMessage({ t: 'bye' }); });

  const watch = (w: WorkerLike | null) => {
    if (!w) return;
    // a worker that is gone before it was installed did not download: the page must not take that for "nothing new"
    let installed = w.state !== 'installing';
    w.addEventListener('statechange', () => {
      if (w.state === 'installed') installed = true;
      if (w.state === 'redundant' && !installed) { last = { at: now(), result: 'failed' }; again(); }
      look();
    });
  };
  function look() {
    if (!reg) return;
    if (reg.waiting) set('ready');
    else if (reg.installing) set('downloading');
    else if (differs) set('differs');
    else set('none');
    if (reg.waiting) consider();
    else d.session?.removeItem(TRIED);
  }
  /** Whose build the worker of this page serves: the page's own, or another (`differs`). */
  async function compare() {
    const own = d.own?.() ?? null;
    if (!own || !d.served) return;
    const name = await d.served().catch(() => null);
    servedName = name;
    differs = name !== null && name !== own;
    if (reg) look(); else tell();
  }
  /** After a failure the site is asked again by itself: RETRY_MS one after another, then no more until something else asks. */
  function again() {
    const ms = RETRY_MS[retries];
    if (ms === undefined) return;
    retries++;
    d.setTimeout(() => { if (last && (last.result === 'offline' || last.result === 'failed')) void check(); }, ms);
  }
  function check(): Promise<CheckResult> {
    if (!d.sw) return Promise.resolve('failed');
    if (checking) return checking;
    asked = now();
    const sw = d.sw;
    checking = (async (): Promise<CheckResult> => {
      let result: CheckResult;
      if (d.online && !d.online()) result = 'offline';
      else {
        try {
          const r = reg ?? await sw.ready;
          reg = r;
          const answer = await Promise.race([
            r.update().then(() => 'answered' as const, () => 'offline' as const),
            new Promise<'late'>((late) => { d.setTimeout(() => late('late'), CHECK_MS); }),
          ]);
          result = answer === 'offline' ? 'offline' : answer === 'late' ? 'failed' : r.installing || r.waiting ? 'found' : 'latest';
        } catch { result = 'failed'; }
      }
      await compare();
      last = { at: now(), result };
      checking = null;
      if (result === 'offline' || result === 'failed') again(); else retries = 0;
      if (reg) look(); else tell();
      return result;
    })();
    tell();
    return checking;
  }

  function consider() {
    const w = reg?.waiting;
    if (!w || asking || taking) return;
    if (d.playing()) { why = 'playing'; return; }
    if (d.session?.getItem(TRIED)) { why = 'tried'; return; }
    if (!channel) { take(w); return; }
    asking = true; answers = 0;
    channel.postMessage({ t: 'who' });
    d.setTimeout(() => {
      asking = false;
      if (answers > 0) { why = 'other-page'; return; }
      if (d.playing()) { why = 'playing'; return; }
      if (reg?.waiting === w) take(w);
    }, ASK_MS);
  }

  function take(w: WorkerLike) {
    taking = true; took = true; why = null;
    d.hold(true);
    d.session?.setItem(TRIED, '1');
    d.setTimeout(() => { if (taking) { taking = false; d.hold(false); } }, TAKE_MS);
    w.postMessage({ type: 'SKIP_WAITING' });
  }

  if (d.sw) {
    // Only the change asked for here reloads: the very first worker takes the page too (clientsClaim), and that is no update.
    d.sw.addEventListener('controllerchange', () => {
      if (renewing || relaunching) { renewReload(); return; }
      // Not asked for here: the very first worker (no update), or another page of the game took the update - then
      // this page is old under a new worker, and says so (`differs`); it is not reloaded by itself.
      if (!took) { void compare(); return; }
      // Asked for here, from the start screen - in time or late (a worker that took longer than TAKE_MS left the page
      // old under itself, with no word of it and no second try in the tab).
      took = false;
      const held = taking;
      taking = false;
      if (d.playing()) { if (held) d.hold(false); void compare(); return; }
      d.reload();
    });
    void d.sw.ready.then((r) => {
      reg = r;
      r.addEventListener('updatefound', () => { watch(r.installing); look(); });
      watch(r.installing); watch(r.waiting);
      look();
    });
    d.onVisible((hiddenMs) => {
      if (!reg) return;
      if (now() - asked >= CHECK_EVERY_MS) void check(); else void compare();
      consider();
      // a long absence is a launch: only a played page (the start screen takes a version by `consider`)
      const long = d.relaunchAfterMs != null && hiddenMs >= d.relaunchAfterMs;
      returned = { at: now(), hiddenMs, did: !long ? 'short' : d.playing() ? 'asking' : 'start' };
      tell();
      if (returned.did === 'asking') void relaunch();
    });
    d.onOnline?.(() => { if (last?.result === 'offline') { retries = 0; void check(); } });
    // while the page stays in view: once in CHECK_SEEN_MS
    const hourly = () => {
      d.setTimeout(hourly, CHECK_SEEN_MS);
      if ((d.seen?.() ?? true) && now() - asked >= CHECK_EVERY_MS) void check();
    };
    d.setTimeout(hourly, CHECK_SEEN_MS);
    void compare();
  }

  /** The page is played, in view, and nothing on its screen would break. */
  const free = () => d.playing() && (d.seen?.() ?? true) && !!d.idle?.();
  /**
   * The return of a played page from a long absence, taken for a launch. Decided here and now: what is not ready, a
   * screen that is not free and another page of the game each end it until the next such return.
   */
  const came = (did: UpdateBack) => { if (returned) returned = { ...returned, did }; tell(); };
  async function relaunch() {
    if (relaunching || renewing) return;
    // the worker may have changed under the page while it was away (another page took the update): looked at first
    await compare();
    if (relaunching || renewing) return;
    const w = reg?.waiting ?? null;
    const old = differs && !w && !reg?.installing;
    if (!w && !old) { came('nothing'); return; }
    if (!free()) { came('busy'); return; }
    // old under a new worker, nothing newer on its way: only this page changes, nobody is asked
    if (!w) { came('taken'); relaunching = true; renewReload(); return; }
    if (channel) {
      // as on the start screen: a page of the game that answers is not left old under a new worker
      answers = 0;
      channel.postMessage({ t: 'who' });
      await new Promise<void>((over) => { d.setTimeout(over, ASK_MS); });
      if (relaunching || renewing) return;
      if (answers > 0) { came('other-page'); return; }
      // the child had these seconds: a talk begun, the book opened - the moment is gone
      if (!free()) { came('busy'); return; }
      if (reg?.waiting !== w) { came('nothing'); return; }
    }
    came('taken');
    relaunching = true;
    // a worker that does not take the page in time: no reload into the old version, the page plays on
    d.setTimeout(() => { relaunching = false; }, TAKE_MS);
    w.postMessage({ type: 'SKIP_WAITING' });
  }

  function apply() {
    // old under a new worker and nothing newer on its way: there is nothing to wait for
    if (differs && !reg?.waiting && !reg?.installing) { renewing = true; renewReload(); return; }
    renew();
  }

  function renew() {
    if (renewing) return;
    renewing = true;
    const reload = renewReload;
    if (!d.sw) { reload(); return; }
    d.setTimeout(reload, RENEW_MS + TAKE_MS);
    void d.sw.ready.then(async (r) => {
      reg = r;
      if (!r.waiting) {
        await r.update().catch(() => {});
        // The new worker installs: it is waited for (its state changes), at most RENEW_MS from now.
        await new Promise<void>((settle) => {
          const end = () => settle();
          d.setTimeout(end, RENEW_MS);
          const w = r.installing;
          if (!w) { end(); return; }
          w.addEventListener('statechange', () => { if (r.waiting || w.state === 'redundant') end(); });
        });
      }
      const w = r.waiting;
      if (!w) { reload(); return; }
      d.setTimeout(reload, TAKE_MS);
      w.postMessage({ type: 'SKIP_WAITING' });
    }, reload);
  }

  return {
    state: () => st,
    held: () => why,
    back: () => returned?.did ?? null,
    onState: (f) => { listeners.push(f); f(st); },
    consider,
    renew,
    check,
    apply,
    info,
    onInfo: (f) => { watchers.push(f); f(info()); },
  };
}

/** The file name of the game's main script named in `text` (a page, or the addresses of its scripts); null - none. */
export const mainScript = (text: string): string | null => /assets\/(index-[\w-]+\.js)/.exec(text)?.[1] ?? null;

/** The updater of the page: the browser's own service worker container, channel, session storage and events. */
export function startUpdater(o: { playing: () => boolean; hold: (on: boolean) => void; idle: () => boolean }): Updater {
  let hiddenAt = 0;
  return createUpdater({
    sw: 'serviceWorker' in navigator ? (navigator.serviceWorker as unknown as ContainerLike) : undefined,
    channel: () => { try { return typeof BroadcastChannel === 'function' ? new BroadcastChannel(CHANNEL) as unknown as ChannelLike : null; } catch { return null; } },
    playing: o.playing,
    reload: () => { location.reload(); },
    hold: o.hold,
    session: (() => { try { return sessionStorage; } catch { return null; } })(),
    setTimeout: (f, ms) => setTimeout(f, ms),
    onVisible: (f) => {
      document.addEventListener('visibilitychange', () => {
        if (document.hidden) { hiddenAt = Date.now(); return; }
        f(hiddenAt ? Date.now() - hiddenAt : 0);
      });
    },
    onLeave: (f) => { addEventListener('pagehide', f); },
    now: () => Date.now(),
    own: () => mainScript([...document.scripts].map((x) => x.src).join(' ')),
    // the page as this page's worker would give it: from the worker's store, never the network (no worker - not asked)
    served: async () => {
      if (!('serviceWorker' in navigator) || !navigator.serviceWorker.controller) return null;
      const r = await fetch('./index.html');
      return r.ok ? mainScript(await r.text()) : null;
    },
    seen: () => !document.hidden,
    online: () => navigator.onLine,
    onOnline: (f) => { addEventListener('online', f); },
    relaunchAfterMs: RELAUNCH_MS,
    idle: o.idle,
  });
}
