// A new version of the game is taken at the next launch, not in the middle of a game (TECH-13, src/core/update.ts):
//   node tools/update.mjs [distDir]
// tools/e2e.mjs runs it as the step "update", once per run (with the mobile size, like "failure screens").
// It serves the build itself, from a folder that can be switched: build A is distDir as it is, builds B and C copies of
// it with a mark in index.html (<meta name="e2e-build" content="B">) and so another revision of index.html in sw.js.
//   1. Build A is opened with ?debug; its service worker is activated and controls the page; the page reads the name of
//      the main script its worker serves (the worker's own store) - the same as the one it runs; "Play" is pressed.
//   2. The game is played: the server is switched to build B and the page asks for an update (reg.update()): the new
//      worker must be installed and wait (reg.waiting), the page must keep its old worker (no controllerchange), must
//      not be navigated or reloaded (the mark of this session is still in window), and a task must still be solved -
//      the stars it gives are in the save. The same checks once more after the task.
//   3. A second page of the game is opened while the first is played: it stays on its start screen with build A, it
//      does not take the waiting worker (the first page answers it: `__game.update.held()` is "other-page"), and the
//      first page is not changed. The second page is closed.
//   4. The parents' section of the played page says that a new version is ready (#pUpdate "ready").
//   5. Every page of the game is closed (only about:blank stays open): the waiting worker becomes the active one.
//      A new page of the game is opened: it is build B (the mark is there), and its save has the stars of step 2.
//      A clip of the lazy bank en/ (tools/clip-revisions.mjs) is asked for twice at its address and twice at a new
//      revision of it (a clip recorded anew): the server sees each address once - the second answer comes from the cache.
//   6. The start screen of build B, "Play" not pressed: build C is published and found - the page switches it on
//      itself with exactly one reload, shows build C and the same stars.
//   7. The grown-up's button (the parents' section, 2026-12-01). Build C is played. The view "update" asks the site
//      as it opens: "the version is the latest", with the time; without network "check" says so and asks nobody; the
//      network back, it asks again by itself. Build D is published: "check" finds it, it downloads and waits - the
//      page is still build C, not navigated; the button turns to "update now". Pressed: exactly one reload, build D,
//      the same stars, nothing waits.
//   8. A long absence is a launch (the customer's decision of 2026-12-02). Build D is played, build E is published and
//      found: it waits. The page is hidden and shown again with the device's clock moved on (the page's own Date.now,
//      nothing waits for half an hour): after 29 minutes nothing happens ("short"); after 31 minutes with a task on
//      screen nothing happens ("busy"), and the task closed, the page plays on as it is - no reload at a quiet moment
//      later; with a second page of the game open nothing happens ("other-page"); alone and free - exactly one reload
//      into build E: its start screen, the same stars, the heroine's place stored, and "Play" puts her there.
// Every wait is for an event or a state (the worker's state, a selector, the stars), with generous limits.
// A failed request of a page of the game is a problem; one the browser cancelled itself (net::ERR_ABORTED,
// tools/cancelled.mjs - the rule of tools/shot.mjs) is told with its page, step and the ms since the page's navigation
// began, and counted: the page must still pass the next wait of its step (2026-12-05, CI 47475314495: the modulepreload
// of player-*.js and say-later-*.js cancelled on the page of build B, every check after it passed).
// Environment: E2E_GL=gl|swiftshader (as tools/shot.mjs), E2E_SLOW=<n> (multiplier for the limits), Q=<0|1|2> (fixed
// graphics tier, as tools/shot.mjs).
// Exit code: 0 — passed; 1 — a check failed (every failure is printed as "update: …"); 2 — bad arguments.
import { createHash } from 'node:crypto';
import { cpSync, existsSync, mkdtempSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import { extname, join, normalize, resolve, sep } from 'node:path';
import { chromium } from 'playwright-core';
import { VIEWPORTS, chromePath, GL_ARGS } from './chrome.mjs';
import { gameWaits } from './game-wait.mjs';
import { SLOW_PRESS_MS, pressWith } from './press.mjs';
import { ART_BANK, CLIP_BANKS, artRevisions, clipRevisions } from './clip-revisions.mjs';
import { failedRequest } from './cancelled.mjs';
import { OUT_OF_ORDER, PROLOGUE_WORLD, PROLOGUE_ID } from './e2e-saves.mjs';

const [distArg = 'dist'] = process.argv.slice(2);
const usage = (msg) => { console.error(`[update] ${msg}\nUsage: node tools/update.mjs [distDir]`); process.exit(2); };
const dist = resolve(distArg);
if (!existsSync(join(dist, 'index.html')) || !existsSync(join(dist, 'sw.js'))) usage(`${dist} has no index.html and sw.js: build the game first (npm run build)`);
const gl = process.env.E2E_GL || 'gl';
if (!GL_ARGS[gl]) usage(`unknown E2E_GL="${gl}": use "gl" or "swiftshader"`);
const slow = Number(process.env.E2E_SLOW || 1);
if (!(slow > 0)) usage(`bad E2E_SLOW="${process.env.E2E_SLOW}"`);
const T = (ms) => Math.round(ms * slow);
// Every press of this step is a real click with the limit of a task's cross (tools/press.mjs): the step plays with a second
// build downloading beside the page, on a runner with a frame in 1-3 s (the publication 49992791341: the book button, 30 s).
const pressOn = pressWith(T);
const press = (page, sel) => pressOn(page, sel, { limit: SLOW_PRESS_MS });
const MARK = 'e2e-build';
// The character whose first task is a panel task: __game.cheat() solves it. Its chain then goes on to its part hidden in
// the world (item 1 of 2026-12-11: one own task a resident), so the next task is another's first: NEXT_TO's own tale.
const TALK_TO = 'fox';
const NEXT_TO = 'mushking';

const problems = [];
const fail = (msg) => { problems.push(msg); console.error(`update: ${msg}`); };
const limit = (what, ms, p) => Promise.race([p, new Promise((_, rej) => setTimeout(() => rej(new Error(`${what}: nothing after ${ms} ms`)), ms))]);

// ---- builds B and C: copies of the build, index.html marked, its new revision in the precache list of sw.js ----
const copy = mkdtempSync(join(tmpdir(), 'academy-update-'));
const copyC = mkdtempSync(join(tmpdir(), 'academy-update-c-'));
const copyD = mkdtempSync(join(tmpdir(), 'academy-update-d-'));
const copyE = mkdtempSync(join(tmpdir(), 'academy-update-e-'));
/** A copy of the build at `to`, marked `name`. */
function buildCopy(to = copy, name = 'B') {
  cpSync(dist, to, { recursive: true });
  const html = readFileSync(join(to, 'index.html'), 'utf8');
  if (!/<head>/i.test(html)) throw new Error('index.html has no <head>');
  const marked = html.replace(/<head>/i, `<head><meta name="${MARK}" content="${name}">`);
  writeFileSync(join(to, 'index.html'), marked);
  const sw = readFileSync(join(to, 'sw.js'), 'utf8');
  const entry = /\{url:"index\.html",revision:"([0-9a-f]+)"\}/g;
  const found = [...sw.matchAll(entry)];
  if (found.length !== 1) throw new Error(`sw.js: expected one precache entry of index.html, found ${found.length}`);
  const revision = createHash('md5').update(marked).digest('hex');
  writeFileSync(join(to, 'sw.js'), sw.replace(entry, `{url:"index.html",revision:"${revision}"}`));
  return { from: found[0][1], to: revision };
}

// ---- the server: the build it serves is switched by `serving`; a missing file is a 404, as on real hosting ----
const TYPES = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.svg': 'image/svg+xml', '.png': 'image/png',
  '.webp': 'image/webp', '.glb': 'model/gltf-binary', '.mp3': 'audio/mpeg',
};
let serving = dist;
/** How many times the server was asked for each address (path and query): a clip kept by the worker is asked for once. */
const asked = new Map();
/**
 * Each request for a file asked with `?h=` as it came, printed when step 5 counts wrong (a red of a slow runner with no
 * cause found, 2026-12-16): when, which of the step's asks was under way, the connection, what the browser says of the
 * request, and whether the answer got through.
 */
const came = [];
let asking = '';
const server = createServer((req, res) => {
  asked.set(req.url, (asked.get(req.url) ?? 0) + 1);
  if (req.url.includes('?h=')) {
    const h = req.headers;
    const c = { url: req.url, ms: Math.round(performance.now()), during: asking, port: req.socket.remotePort, mode: h['sec-fetch-mode'], dest: h['sec-fetch-dest'], sw: h['service-worker'], cacheControl: h['cache-control'], sent: false };
    came.push(c);
    res.on('finish', () => { c.sent = true; });
  }
  let path;
  try { path = decodeURIComponent(new URL(req.url, 'http://x').pathname); } catch { res.writeHead(400).end(); return; }
  if (path.endsWith('/')) path += 'index.html';
  const file = normalize(join(serving, path));
  if (!file.startsWith(serving + sep) || !existsSync(file) || !statSync(file).isFile()) { res.writeHead(404).end(); return; }
  res.writeHead(200, { 'Content-Type': TYPES[extname(file)] ?? 'application/octet-stream', 'Cache-Control': 'no-cache' });
  res.end(readFileSync(file));
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const origin = `http://127.0.0.1:${server.address().port}`;
const gameUrl = `${origin}/?debug${process.env.Q ? `&q=${process.env.Q}` : ''}`;

const browser = await chromium.launch({
  executablePath: chromePath(), headless: true,
  args: [...GL_ARGS[gl], '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required', '--mute-audio', '--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1'],
});

const own = (u) => { try { const x = new URL(u); return x.protocol === 'data:' || x.protocol === 'blob:' || x.origin === origin; } catch { return false; } };
/** The game's page: console errors and warnings, failed requests and navigations of its main frame are counted. */
/**
 * Step 7 cuts the network on purpose, for a moment: a request the game had on its way then (the next world it downloads
 * in the background) fails with exactly this error, and that is no fault of the game. Counted, told in the summary;
 * any other failure, and this one before the network was ever cut, is a problem as before.
 */
const CUT = 'ERR_INTERNET_DISCONNECTED';
const cut = { was: false, excused: 0, text: CUT };
/** The step of the scenario under way (its number and name, as the comments "---- N." below): told with a cancelled request. */
let step = 'start';
/**
 * A request the browser cancelled itself (tools/cancelled.mjs, the rule of tools/shot.mjs) is no failure: it is told
 * with its page, step and the time since the page's last navigation began, and counted; its page goes on to the next
 * wait of its step, and a page that did not live after it fails there.
 */
const cancelled = [];
function watch(page, name, log) {
  page.on('console', (m) => {
    if (m.type() !== 'error' && m.type() !== 'warning') return;
    if (cut.was && m.text().includes(CUT)) { cut.excused++; return; }
    fail(`${name}: console ${m.type()}: ${m.text()}`);
  });
  page.on('pageerror', (e) => fail(`${name}: pageerror: ${e.message}`));
  // when each navigation of the page's main frame began, for the line of a cancelled request
  page.on('request', (r) => {
    let main = false;
    try { main = r.isNavigationRequest() && r.frame() === page.mainFrame(); } catch { /* a request of no frame */ }
    if (main) { log.began = (log.began ?? 0) + 1; log.beganAt = Date.now(); } /* clock: log-time */
  });
  page.on('requestfailed', failedRequest({
    name, log, own, cut, step: () => step, cancelled, fail, say: (line) => console.log(`[update] ${line}`),
    now: () => Date.now(), /* clock: log-time */
  }));
  page.on('response', (r) => { if (r.status() >= 400) fail(`${name}: HTTP ${r.status()} for ${r.url()}`); });
  page.on('framenavigated', (f) => { if (f === page.mainFrame()) log.navigations++; });
}
/**
 * The start watchdog of index.html (TECH-08) reloads a page whose code did not load once, by itself: that navigation
 * is not the updater's. Its reloads are read from the tab's own log (sessionStorage) and left out of the count of
 * `log` - since `resetNavs` - and told once each; a navigation of the updater is counted as before.
 */
const WATCHDOG = 'amw-start-watchdog';
const watchdogLog = (page) => page.evaluate((k) => JSON.parse(sessionStorage.getItem(k) || '[]'), WATCHDOG).catch(() => []);
async function resetNavs(page, log) { log.navigations = 0; log.wd = (await watchdogLog(page)).length; log.told = log.wd; }
async function navs(page, log, name) {
  const w = await watchdogLog(page), by = w.length - (log.wd ?? 0);
  for (const why of w.slice(log.told ?? 0)) console.log(`update: ${name}: the start watchdog reloaded once after "${why}" (not counted as the updater's)`);
  log.told = w.length;
  return log.navigations - by;
}
const mark = (page) => page.evaluate((n) => document.querySelector(`meta[name="${n}"]`)?.getAttribute('content') ?? 'A', MARK);

/** The worker versions of this browser context by DevTools (ServiceWorker domain), seen from an about:blank page. */
async function versions(ctx, page) {
  const cdp = await ctx.newCDPSession(page);
  const all = new Map();
  const waiters = [];
  cdp.on('ServiceWorker.workerVersionUpdated', ({ versions: vs }) => {
    for (const v of vs) all.set(v.versionId, v);
    for (const w of [...waiters]) if (w.test()) { waiters.splice(waiters.indexOf(w), 1); w.done(); }
  });
  await cdp.send('ServiceWorker.enable');
  const until = (what, test, ms) => test() ? Promise.resolve() : limit(what, ms, new Promise((done) => waiters.push({ test, done })));
  return { all, until };
}

let summary = '';
try {
  const b = buildCopy();
  console.log(`[update] build B: index.html marked, its revision ${b.from} -> ${b.to}; served on ${origin}`);
  const ctx = await browser.newContext({ viewport: { ...VIEWPORTS.mobile }, deviceScaleFactor: 2, hasTouch: true, isMobile: true });
  await ctx.route((u) => !own(u.href), (route) => route.abort());   // nothing leaves for the internet
  // Every page of the game counts the changes of its controlling worker from its first line on.
  await ctx.addInitScript(() => {
    window.__controllerChanges = 0;
    try { navigator.serviceWorker?.addEventListener('controllerchange', () => { window.__controllerChanges++; }); } catch { /* about:blank */ }
  });

  // The prologue (src/game/prologue.ts) plays at "Play" for a save that has not seen it, over the buttons this script
  // taps: every "Play" here goes with the mark of it seen, as every save of tools/e2e-saves.mjs but its own piece's.
  // The first world goes in order (src/game/in-order.ts: only the friends done and the next one are in it): this step
  // talks to TALK_TO and NEXT_TO at once, so its save has a chain begun out of turn, as world2's has - every friend is in it.
  const prologueSeen = (p) => p.evaluate(([w, id, out]) => {
    const s = __game.save, x = (s.worlds[w] ??= { quests: {}, final: false, starsTaken: [], flags: {}, pos: null });
    x.flags = { ...x.flags, [id]: true };
    x.quests = { ...x.quests, ...out };
  }, [PROLOGUE_WORLD, PROLOGUE_ID, OUT_OF_ORDER]);

  // ---- 1. build A: the worker takes the page, "Play" ----
  step = '1. build A';
  const log = { navigations: 0 };
  const page = await ctx.newPage();
  const { gameFor } = gameWaits(page, { ceiling: T(600000) }); /* clock: ceiling */
  watch(page, 'build A', log);
  await page.goto(gameUrl);
  await page.locator('#play').waitFor({ state: 'visible', timeout: T(90000) }); /* clock: page-load */
  // clientsClaim: the worker installed by this very page takes it at once (the offline walkthrough relies on that).
  // Events, not polling: the worker is ready (activated), then the page has its controller or gets it (controllerchange).
  const taken = await limit('build A: the worker', T(120000), page.evaluate(async () => { /* clock: page-load */
    const sw = navigator.serviceWorker;
    const reg = await sw.ready;
    if (reg.active.state !== 'activated') await new Promise((r) => reg.active.addEventListener('statechange', function f() { if (reg.active.state === 'activated') { reg.active.removeEventListener('statechange', f); r(); } }));
    if (!sw.controller) await new Promise((r) => sw.addEventListener('controllerchange', r, { once: true }));
    return !!sw.controller && !reg.installing && !reg.waiting;
  })).catch(() => false);
  if (!taken) throw new Error('build A: the service worker did not activate and take the page');
  const session = await page.evaluate(() => {
    window.__workerA = navigator.serviceWorker.controller;
    window.__controllerChanges = 0;
    return (window.__session = crypto.randomUUID());
  });
  log.navigations = 0;
  if (await mark(page) !== 'A') fail('build A: the page is not build A');
  // The line of diagnosis and the state "differs" stand on this: the page knows the main script it runs and reads the
  // one its worker serves from the worker's own store (index.html of the precache; no other route of the worker - the
  // worlds', the packs' - may answer for it). The same build: the same name.
  await page.waitForFunction(() => !!window.__game?.update && !!__game.update.info().served, null, { timeout: T(30000) }) /* clock: page-load */
    .catch(() => {});
  {
    const names = await page.evaluate(() => { const i = __game.update.info(); return { own: i.own, served: i.served, state: i.state }; });
    if (!/^index-[\w-]+\.js$/.test(names.own ?? '') || names.served !== names.own || names.state !== 'none') fail(`build A: the page runs "${names.own}", its worker serves "${names.served}" (state "${names.state}") - the same script expected, and no word of a difference`);
  }
  // This step measures the service worker, not the achievements (PLAY-08): their scenes wait in the queue for the whole
  // step - the walkthrough's own lever (__game.ach.hold, ?debug only), the game itself never holds them.
  await page.waitForFunction(() => !!window.__game, null, { timeout: T(30000) }); /* clock: page-load */
  await page.evaluate(() => __game.ach.hold());
  await prologueSeen(page);
  await press(page, '#play');
  // A new save's introduction (WORLD-13, played through in the walkthrough's piece world1) comes first: skipped here.
  // After the prologue it waits for the heroine at the Crystal (src/game/intro-wait.ts): its time is over at once here.
  await page.waitForFunction(() => !!window.__game && (__game.intro?.waiting === true || !!__game.story?.active || !document.querySelector('#bubble').classList.contains('hidden')), null, { timeout: T(30000) }); /* clock: page-load */
  if (await page.evaluate(() => __game.intro?.waiting === true)) {
    await page.evaluate(() => { __game.intro.seconds = 1e9; });
    await page.waitForFunction(() => !!__game.story?.active, null, { timeout: T(60000), polling: 200 }) /* clock: page-load */
      .catch(() => fail('build A: the waiting introduction did not start when its time was over'));
  }
  if (await page.evaluate(() => !!__game.story?.active)) {
    await page.evaluate(() => __game.story.skip());
    await gameFor(() => !__game.story.active, null, 10).catch(() => fail('build A: the introduction of a new save did not end on its skip'));
  }
  // the first bubble, or the tour of the world that flies over it first: waited for in the game's own time (on the slow runner,
  // 1-2 frames a second, 30 s of the clock were not always enough: the task 152925957538 of 2026-12-15 timed out here)
  await gameFor(() => !document.querySelector('#bubble').classList.contains('hidden') || !!__game.flyoverPlayer?.active, null, 40)
    .catch(() => fail('build A: neither the first bubble nor the tour of the world came after "Play"'));
  // A new save flies over the world first (WORLD-11): a tap skips the tour - its end is waited for by the tour's own
  // state, not by the clock (on the slow CI runner the tour lasts minutes of the clock).
  if (await page.evaluate(() => !!__game.flyoverPlayer?.active)) {
    const vp = page.viewportSize();
    await page.touchscreen.tap(vp.width / 2, vp.height / 2);
    await page.waitForFunction(() => !__game.flyoverPlayer.active, null, { timeout: T(30000) }) /* clock: input-event */
      .catch(() => fail('build A: a tap did not end the tour of the world'));
  }

  // ---- 2. build B is published in the middle of the game ----
  step = '2. build B published in the game';
  serving = copy;
  const found = await limit('reg.update()', T(120000), page.evaluate(async () => { /* clock: page-load */
    const reg = await navigator.serviceWorker.getRegistration();
    await reg.update();
    const w = reg.installing ?? reg.waiting;
    if (!w || w === window.__workerA) return { none: true };
    window.__workerB = w;
    // Installed (it waits) or gone; with skipWaiting it would go on to activating at once.
    if (w.state === 'installing') await new Promise((r) => w.addEventListener('statechange', function f() { if (w.state !== 'installing') { w.removeEventListener('statechange', f); r(); } }));
    return { state: w.state };
  }));
  if (found.none) throw new Error('reg.update() found no new worker: build B was not taken as a new version');
  if (found.state !== 'installed') fail(`the new worker did not install and wait: its state is "${found.state}"`);
  const check = async (when) => {
    const s = await page.evaluate(async () => {
      const reg = await navigator.serviceWorker.getRegistration();
      return {
        changes: window.__controllerChanges, sameController: !!window.__workerA && navigator.serviceWorker.controller === window.__workerA,
        waiting: !!reg.waiting && reg.waiting === window.__workerB, state: window.__workerB.state, session: window.__session,
      };
    });
    if (s.changes) fail(`${when}: the page changed its controlling worker ${s.changes} time(s) (controllerchange): the new version took the game in the middle of it`);
    if (!s.sameController) fail(`${when}: the page is no longer controlled by the worker of build A`);
    if (!s.waiting) fail(`${when}: the new worker is not waiting (reg.waiting), its state is "${s.state}"`);
    if (log.navigations) fail(`${when}: the page was navigated ${log.navigations} time(s)`);
    if (s.session !== session) fail(`${when}: the mark of this session is gone from the page (it was reloaded)`);
    if (await mark(page) !== 'A') fail(`${when}: the page shows build B in the middle of the game`);
  };
  await check('after the update was found');
  // A task is still solved in build A, and its stars are written.
  await gameFor(() => !__game.busy, null, 60).catch(() => fail('the game stayed busy after "Play"'));
  const stars0 = await page.evaluate(() => __game.save.stars);
  await page.evaluate((id) => __game.talk(id), TALK_TO);
  await gameFor(() => !!document.querySelector('#task:not(.hidden)'), null, 30);
  const did = await page.evaluate(() => __game.cheat());
  const state = () => page.evaluate(() => ({ stars: __game.save.stars, busy: __game.busy, line: __game.line, task: !document.querySelector('#task').classList.contains('hidden') }));
  await gameFor((s) => __game.save.stars > s, stars0, 60).catch(async () => {
    throw new Error(`the task with "${TALK_TO}" was not solved after the update was found (cheat: "${did}"; now ${JSON.stringify(await state())}, stars before ${stars0})`);
  });
  // The next task - NEXT_TO's - is closed with its button (that changes nothing in the save). The talk waits for the show
  // of the win, the praise and the chain's lines to end - game time and the voice - so it is waited for by game time;
  // the 30 s of the wall clock the click had ran out on a loaded Mac (2026-12-06).
  await gameFor(() => !__game.busy, null, 60).catch(async () => { throw new Error(`the game stayed busy after the task with "${TALK_TO}" (${JSON.stringify(await state())})`); });
  await page.evaluate((id) => __game.talk(id), NEXT_TO);
  const next = '#task:not(.hidden):not(.won) #taskClose';
  await gameFor((sel) => !!document.querySelector(sel), next, 60).catch(async () => {
    throw new Error(`the task of "${NEXT_TO}" did not open in 60 s of game time (now ${JSON.stringify(await state())}; the voice: ${JSON.stringify(await page.evaluate(() => __game.voiceNow))})`);
  });
  await press(page, next);
  await gameFor(() => !__game.busy, null, 60).catch(async () => {
    throw new Error(`the game stayed busy after the next task was closed (${JSON.stringify(await state())})`);
  });
  const before = await page.evaluate(() => ({ stars: __game.save.stars, quests: JSON.stringify(__game.save.worlds.fairy.quests), stored: JSON.parse(localStorage.getItem('amw-save')).stars }));
  if (before.stored !== before.stars) fail(`the stars of the task are not in the stored save: ${before.stored} stored, ${before.stars} in the game`);
  await check('after a task was solved');
  const held = await page.evaluate(() => ({ state: __game.update.state(), held: __game.update.held() }));
  if (held.state !== 'ready' || held.held !== 'playing') fail(`the played page: the update is "${held.state}", held back by "${held.held}" - not "ready" and "playing"`);

  // ---- 3. a second page of the game, opened while the first is played, keeps build A ----
  step = '3. a second page keeps build A';
  {
    const log2 = { navigations: 0 };
    const second = await ctx.newPage();
    watch(second, 'second page', log2);
    await second.goto(gameUrl);
    await second.locator('#play').waitFor({ state: 'visible', timeout: T(90000) }); /* clock: page-load */
    await second.waitForFunction(() => !!window.__game?.update && __game.update.held() === 'other-page', null, { timeout: T(30000) }) /* clock: page-load */
      .catch(async () => fail(`the second page did not hold the update back for the played one: ${JSON.stringify(await second.evaluate(() => ({ state: window.__game?.update?.state(), held: window.__game?.update?.held() })).catch(() => null))}`));
    const n2 = await navs(second, log2, 'second page');
    if (n2 !== 1) fail(`the second page was navigated ${n2} time(s), not once: it reloaded itself`);
    if (await mark(second) !== 'A') fail('the second page shows build B while the first one is played');
    await second.close();
    await check('after a second page was opened and closed');
  }

  // ---- 4. the parents' section of the played page: the new version comes after a restart ----
  step = '4. the parents\' section says ready';
  {
    await press(page, '#btnBook');
    await press(page, '#btnParents');
    const q = await page.textContent('#gateQ');
    const m = /(\d+) × (\d+)/.exec(q ?? '');
    if (!m) throw new Error(`the gate of the parents' section: no multiplication in "${q}"`);
    await page.type('#gateA', String(Number(m[1]) * Number(m[2])));
    await page.waitForFunction(() => !document.querySelector('#pBody').classList.contains('hidden'), null, { timeout: T(10000) }); /* clock: input-event */
    const line = await page.evaluate(() => {
      const e = document.querySelector('#pUpdate'), v = document.querySelector('#pVersion'), r = v?.getBoundingClientRect();
      return { state: e?.dataset.state ?? null, text: v?.textContent ?? '', inside: !!r && r.left >= 0 && r.top >= 0 && r.right <= innerWidth && r.bottom <= innerHeight };
    });
    if (line.state !== 'ready' || !line.text.includes('нова версія готова')) fail(`the parents' section: the version line is "${line.text}" (${line.state}), it does not say that a new version is ready`);
    if (!line.inside) fail(`the parents' section: the version line "${line.text}" is not inside the window`);
    await check('with the parents\' section open');
  }

  // ---- 5. every page of the game is closed, a new one is opened ----
  step = '5. every page closed, build B opened';
  const blank = await ctx.newPage();
  const sw = await versions(ctx, blank);
  const waitingB = () => [...sw.all.values()].find((v) => v.status === 'installed');
  await sw.until('the waiting worker in DevTools', () => !!waitingB(), T(30000)); /* clock: page-load */
  const idB = waitingB().versionId;
  await page.close();
  await sw.until('the new worker after every page was closed', () => sw.all.get(idB)?.status === 'activated', T(60000)) /* clock: page-load */
    .catch(() => { throw new Error(`every page of the game is closed, but the new worker did not activate (it is "${sw.all.get(idB)?.status}")`); });
  const logB = { navigations: 0 };
  watch(blank, 'build B', logB);
  await blank.goto(gameUrl);
  await blank.locator('#play').waitFor({ state: 'visible', timeout: T(90000) }); /* clock: page-load */
  await blank.waitForFunction(() => !!window.__game && !!navigator.serviceWorker.controller, null, { timeout: T(30000) }) /* clock: page-load */
    .catch(() => fail('build B: no window.__game or no controlling worker'));
  if (await mark(blank) !== 'B') fail('the game opened after every page was closed is not build B');
  const after = await blank.evaluate(() => ({ stars: __game.save.stars, quests: JSON.stringify(__game.save.worlds.fairy.quests) }));
  if (after.stars !== before.stars) fail(`build B opened the save with ${after.stars} star(s), build A left ${before.stars}`);
  if (after.quests !== before.quests) fail(`build B opened the save with the quests ${after.quests}, build A left ${before.quests}`);
  // A clip of a lazy bank is kept by its address, which carries the revision of its bytes: twice at its address and twice
  // at a new revision of it (a clip recorded anew under its old name) - one download each, the second answer is the cache's.
  // The bank of pictures (art/, src/core/art.ts) is kept the same way.
  const lazy = [...CLIP_BANKS.map((folder) => ({ folder, ext: '.mp3', revisions: clipRevisions(join(dist, folder)) })),
    { folder: ART_BANK, ext: '.webp', revisions: artRevisions(join(dist, ART_BANK)) }];
  for (const { folder, ext, revisions } of lazy) {
    const name = Object.keys(revisions).sort()[0];
    if (!name) { fail(`build B: the build has no file in ${folder}/`); continue; }
    const now = `/${folder}/${name}${ext}?h=${revisions[name]}`;
    const anew = `/${folder}/${name}${ext}?h=${revisions[name] === '00000000' ? 'ffffffff' : '00000000'}`;
    // the worker puts an answer into its cache after it has given it (workbox: cachePut in waitUntil): the second ask waits
    // till the address is kept
    const ask = (u) => blank.evaluate(async (x) => { const r = await fetch(x); await r.arrayBuffer(); return r.ok; }, u);
    const keep = (u) => blank.waitForFunction(async (x) => !!(await caches.match(x)), u, { polling: 100, timeout: T(10000) }).then(() => true, () => false); /* clock: page-load */
    const was = asked.get(now) ?? 0;
    const during = (what) => { asking = `${what} at ${Math.round(performance.now())}`; };
    during('first ask of its revision');
    const ok = [await ask(now)];
    during('wait till it is kept');
    const kept = [await keep(now)];
    during('second ask of its revision');
    ok.push(await ask(now));
    during('first ask of a new revision');
    ok.push(await ask(anew));
    during('wait till the new one is kept');
    kept.push(await keep(anew));
    during('second ask of a new revision');
    ok.push(await ask(anew));
    during('after the asks');
    const down = [(asked.get(now) ?? 0) - was, asked.get(anew) ?? 0];
    console.log(`[update] build B: ${folder}/${name}${ext} at its revision asked 2 times, downloaded ${down[0]} (before: ${was}); at a new revision asked 2 times, downloaded ${down[1]}`);
    if (ok.includes(false)) fail(`build B: a file of ${folder}/ did not come: ${JSON.stringify(ok)}`);
    if (kept.includes(false)) fail(`build B: the worker did not keep ${[now, anew].filter((_, i) => !kept[i]).join(' and ')} in 10 s`);
    if (down[0] > 1 || (was === 0 && down[0] !== 1)) fail(`build B: ${now} was downloaded ${down[0]} times for two asks (before: ${was}) - the worker does not keep it`);
    if (down[1] !== 1) fail(`build B: a new revision of a file, ${anew}, was downloaded ${down[1]} times for two asks, not once`);
    if (down[1] !== 1 || down[0] > 1) for (const c of came.filter((x) => x.url === now || x.url === anew)) console.log(`[update]   came: ${JSON.stringify(c)}`);
  }

  // ---- 6. the start screen of build B: build C is found and switched on with one reload ----
  step = '6. the start screen of build B takes build C';
  buildCopy(copyC, 'C');
  serving = copyC;
  await blank.waitForFunction(() => !!window.__game?.update && __game.update.state() === 'none', null, { timeout: T(30000) }) /* clock: page-load */
    .catch(() => fail('build B: its start screen has no updater, or a new version before build C was published'));
  await resetNavs(blank, logB);
  await blank.evaluate(async () => { const reg = await navigator.serviceWorker.getRegistration(); await reg.update(); }).catch(() => {});
  await blank.waitForFunction((n) => document.querySelector(`meta[name="${n}"]`)?.getAttribute('content') === 'C', MARK, { timeout: T(60000) }) /* clock: page-load */
    .catch(() => {});
  await blank.locator('#play').waitFor({ state: 'visible', timeout: T(90000) }) /* clock: page-load */
    .catch(() => fail('build C: no "Play" after the reload'));
  if (await mark(blank) !== 'C') fail(`the start screen of build B did not switch build C on: it shows build ${await mark(blank)}`);
  // One reload only: a second would come at once (the decision takes a fraction of a second), the game is given its time.
  await blank.waitForFunction(() => !!window.__game?.update && !!navigator.serviceWorker.controller, null, { timeout: T(30000) }); /* clock: page-load */
  await blank.waitForTimeout(T(3000)); /* clock: quiet-window */
  const nC = await navs(blank, logB, 'build C');
  if (nC !== 1) fail(`the start screen switched build C on with ${nC} navigation(s), not exactly one reload`);
  const afterC = await blank.evaluate(async () => {
    const reg = await navigator.serviceWorker.getRegistration();
    return { stars: __game.save.stars, waiting: !!reg?.waiting, state: __game.update.state() };
  });
  if (afterC.waiting || afterC.state !== 'none') fail(`build C: a worker still waits after the reload (${afterC.state})`);
  if (afterC.stars !== before.stars) fail(`build C opened the save with ${afterC.stars} star(s), build A left ${before.stars}`);

  // ---- 7. the grown-up's button: "check" and "update now" in the parents' section of the played page ----
  step = '7. the grown-up\'s button, build D';
  let button = '';
  {
    const { gameFor: playedFor } = gameWaits(blank, { ceiling: T(600000) }); /* clock: ceiling */
    const say = () => blank.evaluate(() => { const e = document.querySelector('#pUpdSay'), b = document.querySelector('#pUpdDo');
      return { text: e?.textContent ?? '', state: e?.dataset.state, result: e?.dataset.result, checking: e?.dataset.checking, action: b?.dataset.action, disabled: !!b?.disabled, label: b?.textContent ?? '' }; });
    const until = (what, test, arg) => blank.waitForFunction(test, arg, { timeout: T(60000) }) /* clock: page-load */
      .catch(async () => fail(`the button of the update: ${what} - the view says ${JSON.stringify(await say())}`));
    await blank.evaluate(() => __game.ach.hold());
    await prologueSeen(blank);
    await press(blank, '#play');
    await blank.waitForFunction(() => !document.querySelector('#btnBook').classList.contains('hidden') && document.querySelector('#start').classList.contains('hidden'), null, { timeout: T(90000) }); /* clock: page-load */
    if (await blank.evaluate(() => !!__game.story?.active)) await blank.evaluate(() => __game.story.skip());
    if (await blank.evaluate(() => !!__game.flyoverPlayer?.active)) await blank.evaluate(() => __game.flyoverPlayer.skip());
    await playedFor(() => !__game.busy, null, 60).catch(() => fail('build C: the game stayed busy after "Play"'));
    await press(blank, '#btnBook');
    await press(blank, '#btnParents');
    const q = await blank.textContent('#gateQ'), m = /(\d+) × (\d+)/.exec(q ?? '');
    if (!m) throw new Error(`the gate of the parents' section: no multiplication in "${q}"`);
    await blank.type('#gateA', String(Number(m[1]) * Number(m[2])));
    await blank.locator('#pUpd').waitFor({ state: 'visible', timeout: T(10000) }) /* clock: input-event */
      .catch(() => { throw new Error('the parents\' section has no button of the update'); });
    if (await blank.evaluate(() => document.querySelector('#pUpd').dataset.due) !== '0') fail('the button of the update is marked with nothing new published');
    await press(blank, '#pUpd');
    // (a) nothing new: the view asked the site as it opened
    await until('the view did not say what its own asking gave', () => document.querySelector('#pUpdSay')?.dataset.result === 'latest' && document.querySelector('#pUpdSay').dataset.checking === '0');
    let v = await say();
    if (!v.text.includes('версія остання') || !/\d\d:\d\d/.test(v.text)) fail(`nothing new published: the view says "${v.text}", not "the version is the latest" with the time`);
    if (v.action !== 'check' || v.disabled) fail(`nothing new published: the button is "${v.label}" (${v.action}${v.disabled ? ', disabled' : ''}), not a free "check"`);
    // (b) no network: said, nobody asked
    cut.was = true;
    await ctx.setOffline(true);
    await press(blank, '#pUpdDo');
    await until('"check" without network did not say so', () => document.querySelector('#pUpdSay')?.dataset.result === 'offline');
    v = await say();
    if (!v.text.includes('немає мережі')) fail(`without network the view says "${v.text}"`);
    await ctx.setOffline(false);
    // the network is back: asked again by itself
    await until('the network came back and the site was not asked again', () => document.querySelector('#pUpdSay')?.dataset.result === 'latest' && document.querySelector('#pUpdSay').dataset.checking === '0');
    // (c) build D is published: "check" finds it, it downloads and waits; nothing is switched on by itself
    buildCopy(copyD, 'D');
    serving = copyD;
    await resetNavs(blank, logB);
    const changes = await blank.evaluate(() => window.__controllerChanges);
    await press(blank, '#pUpdDo');
    await until('"check" did not find build D ready to be switched on', () => document.querySelector('#pUpdDo')?.dataset.action === 'apply' && document.querySelector('#pUpdSay').dataset.state === 'ready');
    v = await say();
    if (!v.text.includes('нова версія готова') || !v.label.includes('Оновити зараз') || v.disabled) fail(`build D waits: the view says "${v.text}", the button "${v.label}"${v.disabled ? ' (disabled)' : ''}`);
    if (await mark(blank) !== 'C' || (await navs(blank, logB, 'build D waits')) || (await blank.evaluate(() => window.__controllerChanges)) !== changes) fail('build D was switched on before "update now" was pressed');
    const starsC = await blank.evaluate(() => __game.save.stars);
    // (d) "update now": one reload into build D, the same stars
    await press(blank, '#pUpdDo');
    await blank.waitForFunction((n) => document.querySelector(`meta[name="${n}"]`)?.getAttribute('content') === 'D', MARK, { timeout: T(60000) }) /* clock: page-load */
      .catch(() => {});
    await blank.locator('#play').waitFor({ state: 'visible', timeout: T(90000) }) /* clock: page-load */
      .catch(() => fail('build D: no "Play" after "update now"'));
    if (await mark(blank) !== 'D') fail(`"update now" did not switch build D on: the page shows build ${await mark(blank)}`);
    await blank.waitForFunction(() => !!window.__game?.update && !!navigator.serviceWorker.controller, null, { timeout: T(30000) }); /* clock: page-load */
    await blank.waitForTimeout(T(3000)); /* clock: quiet-window */
    const nD = await navs(blank, logB, 'build D');
    if (nD !== 1) fail(`"update now" switched build D on with ${nD} navigation(s), not exactly one reload`);
    const afterD = await blank.evaluate(async () => {
      const reg = await navigator.serviceWorker.getRegistration();
      return { stars: __game.save.stars, waiting: !!reg?.waiting, state: __game.update.state() };
    });
    if (afterD.waiting || afterD.state !== 'none') fail(`build D: a worker still waits after "update now" (${afterD.state})`);
    if (afterD.stars !== starsC) fail(`build D opened the save with ${afterD.stars} star(s), build C left ${starsC}`);
    button = `; the button of the parents' section: "the version is the latest", "no network", build D found and switched on with one reload, ${afterD.stars} star(s) kept`
      + (cut.excused ? ` (${cut.excused} request(s) of the game cut off with the network, as meant)` : '');
  }

  // ---- 8. a long absence is a launch: the played page back after half an hour takes the version that waited ----
  step = '8. a long absence, build E';
  let absence = '';
  {
    const { gameFor: playedFor } = gameWaits(blank, { ceiling: T(600000) }); /* clock: ceiling */
    const lost = (what) => fail(`a long absence: ${what}`);
    /**
     * What a phone does to the game put away and taken up again: the page is hidden, the device's clock goes on by `min`
     * minutes, the page is shown. The clock is the page's own (its reading of the time is moved on, for good - time
     * does not go back), so nothing here waits for half an hour.
     */
    const away = (min) => blank.evaluate((ms) => {
      Object.defineProperty(document, 'hidden', { configurable: true, get: () => true });
      Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => 'hidden' });
      document.dispatchEvent(new Event('visibilitychange'));
      const real = (window.__realNow ??= Date.now.bind(Date));
      window.__ahead = (window.__ahead ?? 0) + ms;
      Date.now = () => real() + window.__ahead;
      delete document.hidden; delete document.visibilityState;
      document.dispatchEvent(new Event('visibilitychange'));
    }, min * 60000);
    /** What the return came to, once it is decided (the other pages are asked for ASK_MS first). */
    const came = async (what) => {
      await blank.waitForFunction(() => { const b = __game.update.info().back; return !!b && b.did !== 'asking'; }, null, { timeout: T(60000) }) /* clock: page-load */
        .catch(() => lost(`${what}: the return was never decided`));
      return blank.evaluate(() => __game.update.info().back);
    };
    const still = async (what) => {
      const n = await navs(blank, logB, what);
      if (await mark(blank) !== 'D' || n) lost(`${what}: the page was reloaded (it shows build ${await mark(blank)}, ${n} navigation(s))`);
    };
    buildCopy(copyE, 'E');
    serving = copyE;
    await resetNavs(blank, logB);
    await blank.evaluate(() => { __game.ach.hold(); __game.brk.hold(); });
    await prologueSeen(blank);
    await press(blank, '#play');
    await blank.waitForFunction(() => !document.querySelector('#btnBook').classList.contains('hidden') && document.querySelector('#start').classList.contains('hidden'), null, { timeout: T(90000) }); /* clock: page-load */
    if (await blank.evaluate(() => !!__game.story?.active)) await blank.evaluate(() => __game.story.skip());
    if (await blank.evaluate(() => !!__game.flyoverPlayer?.active)) await blank.evaluate(() => __game.flyoverPlayer.skip());
    await playedFor(() => !__game.busy, null, 60).catch(() => lost('build D: the game stayed busy after "Play"'));
    // build E is found by the game's own asking, downloads and waits
    await blank.evaluate(() => __game.update.check());
    await blank.waitForFunction(() => __game.update.state() === 'ready', null, { timeout: T(60000) }) /* clock: page-load */
      .catch(() => { throw new Error('a long absence: build E was not found and did not wait'); });
    // (a) 29 minutes: too short for a launch
    await away(29);
    let b = await came('29 minutes');
    if (b?.did !== 'short' || Math.round(b.hiddenMs / 60000) !== 29) lost(`back after 29 minutes: the return is ${JSON.stringify(b)}, not "short" of 29 minutes`);
    // (b) 31 minutes, a task on screen: nothing - and nothing later, when the task is closed
    await blank.evaluate((id) => __game.talk(id), NEXT_TO);   // the fox has given its own task already: the king's is still to play
    await playedFor(() => !!document.querySelector('#task:not(.hidden)'), null, 30).catch(() => { throw new Error(`a long absence: the talk with "${NEXT_TO}" opened no task`); });
    await away(31);
    b = await came('31 minutes with a task open');
    if (b?.did !== 'busy') lost(`back after 31 minutes with a task on screen: the return is ${JSON.stringify(b)}, not "busy"`);
    await still('a task on screen');
    await press(blank, '#task:not(.hidden):not(.won) #taskClose');
    await playedFor(() => !__game.busy, null, 60).catch(() => lost('the game stayed busy after the task was closed'));
    // (c) 31 minutes, a second page of the game open: nothing is taken from under it
    {
      const log2 = { navigations: 0 };
      const second = await ctx.newPage();
      watch(second, 'second page (a long absence)', log2);
      await second.goto(gameUrl);
      await second.locator('#play').waitFor({ state: 'visible', timeout: T(90000) }); /* clock: page-load */
      await second.waitForFunction(() => !!window.__game?.update && __game.update.held() === 'other-page', null, { timeout: T(30000) }) /* clock: page-load */
        .catch(() => lost('the second page did not hold the update back for the played one'));
      await away(31);
      b = await came('31 minutes with a second page open');
      if (b?.did !== 'other-page') lost(`back after 31 minutes with a second page of the game open: the return is ${JSON.stringify(b)}, not "other-page"`);
      await still('a second page open');
      const n2 = await navs(second, log2, 'second page (a long absence)');
      if (await mark(second) !== 'D' || n2 !== 1) lost(`the second page did not stay build D (it shows build ${await mark(second)}, ${n2} navigation(s))`);
      await second.close();
    }
    // the task closed and the second page gone some time ago: the page did not take the quiet moment for a launch
    await still('after the task was closed and the second page was gone');
    // (d) 31 minutes, alone, the screen free: one reload into build E, the start screen, the same stars and place
    const leftAt = [2.5, 12.5];
    const starsD = await blank.evaluate((p) => { __game.teleport(p[0], p[1]); return __game.save.stars; }, leftAt);
    await playedFor(() => !__game.busy && !__game.paused, null, 30).catch(() => lost('the game is not free before the last return'));
    await away(31);
    await blank.waitForFunction((n) => document.querySelector(`meta[name="${n}"]`)?.getAttribute('content') === 'E', MARK, { timeout: T(90000) }) /* clock: page-load */
      .catch(() => {});
    await blank.locator('#play').waitFor({ state: 'visible', timeout: T(90000) }) /* clock: page-load */
      .catch(() => lost('build E: no "Play" after the return'));
    if (await mark(blank) !== 'E') lost(`back after 31 minutes, alone and free: the page shows build ${await mark(blank)}, not build E (the return: ${JSON.stringify(await blank.evaluate(() => window.__game?.update?.info().back).catch(() => null))})`);
    await blank.waitForFunction(() => !!window.__game?.update && !!navigator.serviceWorker.controller, null, { timeout: T(30000) }); /* clock: page-load */
    await blank.waitForTimeout(T(3000)); /* clock: quiet-window */
    const nE = await navs(blank, logB, 'build E');
    if (nE !== 1) lost(`build E came in with ${nE} navigation(s), not exactly one reload`);
    const afterE = await blank.evaluate(async () => {
      const reg = await navigator.serviceWorker.getRegistration();
      return {
        stars: __game.save.stars, waiting: !!reg?.waiting, state: __game.update.state(), back: __game.update.info().back,
        start: !document.querySelector('#start').classList.contains('hidden'), pos: JSON.parse(localStorage.getItem('amw-save') || '{}').worlds?.fairy?.pos,
      };
    });
    const near = (q) => Array.isArray(q) && Math.hypot(q[0] - leftAt[0], q[1] - leftAt[1]) < 0.01;
    if (afterE.waiting || afterE.state !== 'none') lost(`build E: a worker still waits after the reload (${afterE.state})`);
    if (!afterE.start) lost('build E: the page is not on its start screen after the reload');
    if (afterE.back !== null) lost(`build E: the new page remembers a return it never had (${JSON.stringify(afterE.back)})`);
    if (afterE.stars !== starsD) lost(`build E opened the save with ${afterE.stars} star(s), build D left ${starsD}`);
    if (!near(afterE.pos)) lost(`build E: the save keeps her at ${JSON.stringify(afterE.pos)}, not where she stood (${JSON.stringify(leftAt)})`);
    // "Play": she stands where she stood
    await blank.evaluate(() => { __game.ach.hold(); __game.brk.hold(); });
    await prologueSeen(blank);
    await press(blank, '#play');
    await blank.waitForFunction(() => document.querySelector('#start').classList.contains('hidden'), null, { timeout: T(90000) }); /* clock: page-load */
    const stands = await blank.evaluate(() => [__game.hero.root.position.x, __game.hero.root.position.z]);
    if (!(Math.hypot(stands[0] - leftAt[0], stands[1] - leftAt[1]) < 0.5)) lost(`build E: after "Play" she stands at ${JSON.stringify(stands)}, not where she stood (${JSON.stringify(leftAt)})`);
    absence = `; a long absence: 29 minutes - nothing, 31 minutes with a task on screen or a second page open - nothing, alone and free - build E with one reload, its start screen, ${afterE.stars} star(s) and her place kept`;
  }
  summary = `the new worker waited through a solved task (stars ${stars0} -> ${before.stars}), no controllerchange, no navigation; `
    + `a second page kept build A for the played one; the parents' section said "a new version is ready"; `
    + `after closing every page: build B with ${after.stars} star(s); on its start screen build C came in with one reload${button}${absence}`;
  await ctx.close();
} catch (e) {
  fail(`${e.stack ?? e}`);
} finally {
  await browser.close().catch(() => {});
  server.close();
  rmSync(copy, { recursive: true, force: true });
  rmSync(copyC, { recursive: true, force: true });
  rmSync(copyD, { recursive: true, force: true });
  rmSync(copyE, { recursive: true, force: true });
}
if (summary) console.log(`[update] ${summary}`);
if (cancelled.length) console.log(`[update] requests cancelled by the browser: ${cancelled.length}, not an error (each told above with its step)`);
console.log(problems.length ? `[update] FAILED: ${problems.length} problem(s)` : '[update] PASSED');
process.exit(problems.length ? 1 : 0);
