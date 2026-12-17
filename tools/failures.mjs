// The failure screens of the built game (TECH-07, TECH-08): node tools/failures.mjs <url> [outDir]
// tools/e2e.mjs runs it as the step "failure screens", once per run (with the mobile size).
//   1. Chrome with WebGL switched off: instead of the game the start screen shows the message with the advice to update
//      the browser, in the chosen language (Ukrainian, then Russian after the RU button); the console has no error and
//      no warning; the game goes no further (no model is requested, no loading bar, no "try again").
//   2. One model is blocked (every request for it fails): it is asked for 1 + 3 times, then the message and the
//      "try again" button are shown, the loading bar is gone; the block is lifted, the button is pressed - the start
//      screen with "Play" appears.
//   3. The same with one texture of a model blocked instead (shorter: the message, the button, the game after it).
// 2 is of a player who had her morning at home today: the launch opens the first world, whose model is blocked. And
// a new player with a model of her family's house blocked: that launch opens there, and failing it the usual world.
//   4. The pack of the logic tasks (LEARN-33) is blocked - every request for its code fails: there is no screen of a
//      failure, the game is played as it is. "Play" is pressed, the pack stays "absent" for the reason "network", the
//      fox's game with the patterns on their top level gives the usual row both times, the console has nothing but
//      the failed requests. The block is lifted: the next ask brings the pack, and the fox's game gives one of its kinds.
//   5. The code of the game is blocked (the entry module of index.html fails): the start watchdog of index.html reloads
//      the page once by itself and the game comes up to "Play" (two navigations, one reload in its log); blocked for
//      good - after its one reload the message of a failed load with "try again" (Ukrainian, Russian after RU), measured
//      in all four sizes; the block lifted, "try again" brings "Play".
// Both screens are measured in the two phone sizes (832x384 and 390x844): nothing scrolls, the panel and every button
// are inside the window, buttons are at least 44x44 and do not overlap, every label is inside its button and no text lies
// over a button not its own (tools/layout-text.mjs). Pictures: <outDir>/failure-<screen>-<size>.png.
// Both run in contexts of their own without the service worker, so that no cache stands in for a blocked request.
// Environment: E2E_GL=gl|swiftshader (as tools/shot.mjs), E2E_SLOW=<n> (multiplier for the waits), E2E_FONT (as
// tools/shot.mjs: the font the screens are measured with).
// Exit code: 0 — passed; 1 — a check failed (every failure is printed as "failures: …"); 2 — bad arguments.
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { chromium } from 'playwright-core';
import { SLOW_PRESS_MS, pressWith } from './press.mjs';
import { VIEWPORTS, chromePath, fontLine, fontOf, GL_ARGS, useFont } from './chrome.mjs';
import { textOverButtons } from './layout-text.mjs';
import { startSave } from './e2e-saves.mjs';
import { FOX_TYPES, prepareReplay } from './replay-prep.mjs';

const [url, out = 'shots-e2e'] = process.argv.slice(2);
const usage = (msg) => { console.error(`[failures] ${msg}\nUsage: node tools/failures.mjs <url> [outDir]`); process.exit(2); };
if (!url) usage('the url of the served build is missing');
let origin, host;
try { ({ origin, hostname: host } = new URL(url)); } catch { usage(`bad url "${url}"`); }
const gl = process.env.E2E_GL || 'gl';
if (!GL_ARGS[gl]) usage(`unknown E2E_GL="${gl}": use "gl" or "swiftshader"`);
const slow = Number(process.env.E2E_SLOW || 1);
if (!(slow > 0)) usage(`bad E2E_SLOW="${process.env.E2E_SLOW}"`);
const T = (ms) => Math.round(ms * slow);
// real clicks with the limit of a task's cross and the words of a failure (tools/press.mjs)
const pressOn = pressWith(T);
const press = (page, sel) => pressOn(page, sel, { limit: SLOW_PRESS_MS });
const SIZES = VIEWPORTS;
const MIN_BUTTON = 44;
// The model that is blocked: a quest character of the first world, loaded at its start like every model of it.
const BLOCKED = 'models/animals_pack/Fox.glb';
// A model of her family's house: the first launch of a day opens there (src/game/home-day.ts), not in the first world.
const BLOCKED_HOME = 'models/glade/mom.glb';
// A texture of a model (models keep their textures in separate files): GLTFLoader itself only logs a texture it could
// not fetch and goes on without it; the game counts that as a failed load too.
const BLOCKED_TEXTURE = 'models/hero-new/tex/T_HeroNew_BaseColor.webp';
const REPEATS = 3;   // src/core/assets.ts RETRIES: the first attempt and three repeats
// What the messages must say (src/ui/strings.ts); a part of each text is enough.
const TEXT = {
  no_webgl: { uk: 'Оновіть браузер', ru: 'Обновите браузер' },
  load_failed: { uk: 'Не вдалося завантажити гру', ru: 'Не удалось загрузить игру' },
  retry: { uk: 'Спробувати ще раз', ru: 'Попробовать ещё раз' },
};

let font;
try { font = fontOf(); } catch (e) { usage(e.message); }
console.log(`[failures] ${fontLine(font)}`);
const problems = [];
const fail = (msg) => { problems.push(msg); console.error(`failures: ${msg}`); };
mkdirSync(out, { recursive: true });

const own = (u) => { try { const x = new URL(u); return x.protocol === 'data:' || x.protocol === 'blob:' || x.origin === origin; } catch { return false; } };
async function context(browser) {
  const ctx = await browser.newContext({ viewport: SIZES.mobile, deviceScaleFactor: 2, hasTouch: true, isMobile: true, serviceWorkers: 'block' });
  await ctx.route((u) => !own(u.href), (route) => route.abort());   // nothing leaves for the internet
  await useFont(ctx, font);
  return ctx;
}
const launch = (extra = []) => chromium.launch({
  executablePath: chromePath(), headless: true,
  args: [...GL_ARGS[gl], '--ignore-gpu-blocklist', '--mute-audio', `--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE ${host}`, ...extra],
});
/** Console errors and warnings and uncaught errors of the page, each with the moment it came. */
// The one message that is not the game's: Playwright reports the registration it turned away (serviceWorkers: 'block').
const NOT_THE_GAME = 'warning: Service Worker registration blocked by Playwright';
function listen(page, log) {
  page.on('console', (m) => {
    const l = `${m.type()}: ${m.text()}`;
    if ((m.type() === 'error' || m.type() === 'warning') && l !== NOT_THE_GAME) log.push(l);
  });
  page.on('pageerror', (e) => log.push(`pageerror: ${e.message}`));
}
const visible = (page, sel) => page.locator(sel).isVisible();
const text = (page, sel) => page.locator(sel).innerText();

/** The layout rules of tools/shot.mjs for the start screen, in short. */
async function layout(page, screen, size) {
  await page.setViewportSize(SIZES[size]);
  await page.waitForTimeout(T(300)); /* clock: quiet-window */
  await page.evaluate(() => document.fonts.ready);   // measured in the game's own font, not in a fallback still in place
  const found = await page.evaluate((min) => {
    const out = [], vw = innerWidth, vh = innerHeight, px = (v) => Math.round(v);
    const shown = (e) => e.offsetWidth > 0 && e.offsetHeight > 0 && getComputedStyle(e).visibility === 'visible';
    const box = (e) => { const r = e.getBoundingClientRect(); return { l: r.left, t: r.top, r: r.right, b: r.bottom, w: r.width, h: r.height }; };
    const outside = (b) => b.l < -1 || b.t < -1 || b.r > vw + 1 || b.b > vh + 1;
    const name = (e) => e.id ? `#${e.id}` : `<${e.localName}>${e.textContent ? ` "${e.textContent.trim().slice(0, 12)}"` : ''}`;
    for (const e of [document.documentElement, document.body]) {
      if (e.scrollWidth > e.clientWidth + 1 || e.scrollHeight > e.clientHeight + 1) out.push(`<${e.localName}> scrolls`);
    }
    const panel = document.querySelector('#start .panel');
    if (!panel || !shown(panel)) out.push('the start panel is not shown');
    else if (outside(box(panel))) out.push(`the start panel is outside the ${vw}x${vh} window`);
    const btns = [...document.querySelectorAll('#start button, #start input')].filter(shown);
    for (const e of btns) {
      const b = box(e);
      if (outside(b)) out.push(`${name(e)} is outside the ${vw}x${vh} window`);
      if (e.localName === 'button' && (b.w < min - 0.5 || b.h < min - 0.5)) out.push(`${name(e)} is smaller than ${min}x${min}: ${px(b.w)}x${px(b.h)}`);
    }
    for (let i = 0; i < btns.length; i++) for (let j = i + 1; j < btns.length; j++) {
      const a = box(btns[i]), b = box(btns[j]);
      if (Math.min(a.r, b.r) - Math.max(a.l, b.l) > 1 && Math.min(a.b, b.b) - Math.max(a.t, b.t) > 1) out.push(`${name(btns[i])} overlaps ${name(btns[j])}`);
    }
    return out;
  }, MIN_BUTTON);
  found.push(...await page.evaluate(textOverButtons, { root: '#start' }));
  for (const f of found) fail(`layout: ${size} ${screen}: ${f}`);
  await page.screenshot({ path: join(out, `failure-${screen}-${size}.png`) });
}

// ---- 1. no WebGL ----
async function noWebGL() {
  const browser = await launch(['--disable-webgl']);
  try {
    const ctx = await context(browser);
    const page = await ctx.newPage();
    const log = [];
    listen(page, log);
    let models = 0;
    page.on('request', (r) => { if (new URL(r.url()).pathname.includes('/models/')) models++; });
    await page.goto(url);
    try { await page.locator('#noticeText').waitFor({ state: 'visible', timeout: T(15000) }); } catch { /* reported below */ } /* clock: page-load */
    if (await page.evaluate(() => !!document.createElement('canvas').getContext('webgl2'))) fail('no WebGL: the browser still gives a WebGL2 context, the check proves nothing');
    const shown = await visible(page, '#noticeText');
    if (!shown) fail('no WebGL: no message on the screen');
    else {
      const uk = await text(page, '#noticeText');
      if (!uk.includes(TEXT.no_webgl.uk)) fail(`no WebGL: the Ukrainian message does not advise to update the browser: "${uk}"`);
      await layout(page, 'no-webgl', 'mobile');
      await layout(page, 'no-webgl', 'mobile-portrait');
      await page.setViewportSize(SIZES.mobile);
      // (no language buttons since 2026-12-08, «2 - русский - убираем»: the message is Ukrainian only)
    }
    await page.waitForTimeout(T(1500));   // anything the game would still try to do comes now /* clock: quiet-window */
    for (const [sel, what] of [['#loading', 'the loading bar'], ['#setup', 'the start menu'], ['#retry', 'the "try again" button']]) {
      if (await visible(page, sel)) fail(`no WebGL: ${what} is shown`);
    }
    if (models) fail(`no WebGL: the game went on loading, ${models} model request(s)`);
    for (const l of log) fail(`no WebGL: console ${l}`);
    console.log(`[failures] no WebGL: message ${shown ? 'shown' : 'NOT shown'}, ${log.length} console error(s) or warning(s), ${models} model request(s)`);
    await ctx.close();
  } finally { await browser.close(); }
}

// ---- 2b. a model of her family's house blocked: the launch of a new day opens the usual world instead ----
async function blockedHome(target = BLOCKED_HOME) {
  const what = 'blocked model at home';
  const browser = await launch();
  try {
    const ctx = await context(browser);
    const page = await ctx.newPage();
    const log = [];
    listen(page, log);
    let asked = 0;
    const blocked = (u) => u.pathname.endsWith(`/${target}`);
    await page.route(blocked, (route) => { asked++; return route.abort(); });
    await page.goto(url);
    const started = await page.locator('#play').waitFor({ state: 'visible', timeout: T(90000) }).then(() => true, () => false); /* clock: page-load */
    if (!asked) fail(`${what}: ${target} was never asked for - a new player's launch does not open at home, the check proves nothing`);
    if (!started) fail(`${what}: the game did not start ("Play" is not shown)`);
    else if (await visible(page, '#notice')) fail(`${what}: the message of a failed load is shown, not the usual launch`);
    // only the blocked model may have failed, and the download of the house's world that asked for it
    for (const l of log.filter((l) => !/net::ERR_FAILED/.test(l) && !l.includes(target.split('/').pop()))) fail(`${what}: console ${l}`);
    console.log(`[failures] ${what}: asked ${asked} time(s), "Play" ${started ? 'shown' : 'NOT shown'}`);
    await ctx.close();
  } finally { await browser.close(); }
}

// ---- 2. one model blocked, then let through ----
async function blockedModel(target = BLOCKED, full = true) {
  const what = target === BLOCKED ? 'blocked model' : 'blocked texture', file = target.split('/').pop();
  const browser = await launch();
  try {
    const ctx = await context(browser);
    // her morning at home had today (the device's date, src/game/playtime.ts dayKey): the launch opens the first world
    await ctx.addInitScript((text) => {
      if (localStorage.getItem('amw-save')) return;
      const d = new Date(), two = (n) => String(n).padStart(2, '0');
      localStorage.setItem('amw-save', JSON.stringify({ ...JSON.parse(text), home: { day: `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}` } }));
    }, startSave('logic'));
    const page = await ctx.newPage();
    const log = [];
    listen(page, log);
    let asked = 0, served = 0;
    const blocked = (u) => u.pathname.endsWith(`/${target}`);
    page.on('response', (r) => { if (blocked(new URL(r.url())) && r.status() === 200) served++; });
    const block = (route) => { asked++; return route.abort(); };
    await page.route(blocked, block);
    const t0 = Date.now(); /* clock: log-time */
    await page.goto(url);
    try { await page.locator('#retry').waitFor({ state: 'visible', timeout: T(90000) }); } catch { /* reported below */ } /* clock: page-load */
    const waited = Date.now() - t0; /* clock: log-time */
    if (!(await visible(page, '#retry'))) fail(`${what}: no "try again" button after ${waited} ms`);
    else {
      const msg = await text(page, '#noticeText'), btn = await text(page, '#retry');
      if (!msg.includes(TEXT.load_failed.uk)) fail(`${what}: the message is not the one of a failed load: "${msg}"`);
      if (btn !== TEXT.retry.uk) fail(`${what}: the button says "${btn}", not "${TEXT.retry.uk}"`);
      if (await visible(page, '#loading')) fail(`${what}: the loading bar is still shown next to the message`);
      // A texture shared by several models is asked for by each of them, so only the model has an exact count.
      if (full ? asked !== 1 + REPEATS : asked < 1 + REPEATS) fail(`${what}: ${target} was asked for ${asked} time(s), expected the first attempt and ${REPEATS} repeats`);
    }
    if (full && await visible(page, '#retry')) {
      await layout(page, 'load', 'mobile');
      await layout(page, 'load', 'mobile-portrait');
      await page.setViewportSize(SIZES.mobile);
    }
    // Before the button only the blocked model may have failed; the game says once why it stopped.
    const own = log.filter((l) => !l.includes('net::ERR_FAILED') && !l.includes(file) && !/^error: the game could not load:/.test(l));
    for (const l of own) fail(`${what}: console ${l}`);
    if (!log.some((l) => /^error: the game could not load:/.test(l))) fail(`${what}: the game did not say in the console why it stopped`);
    log.length = 0;

    await page.unroute(blocked, block);
    if (await visible(page, '#retry')) await press(page, '#retry');
    try { await page.locator('#play').waitFor({ state: 'visible', timeout: T(90000) }); } catch { /* reported below */ } /* clock: page-load */
    if (!(await visible(page, '#play'))) fail(`${what}: after the block was lifted and "try again" was pressed, the game did not start ("Play" is not shown)`);
    else {
      if (await visible(page, '#notice')) fail(`${what}: the message is still shown on the started game`);
      if (!served) fail(`${what}: the game started, but ${target} was never served`);
    }
    for (const l of log) fail(`${what}, after "try again": console ${l}`);
    console.log(`[failures] ${what}: asked ${asked} time(s), the message after ${waited} ms; after "try again" served ${served} time(s)`);
    await ctx.close();
  } finally { await browser.close(); }
}

/** The kinds of the pack the patterns give in breadth (src/game/skills.ts WIDE_PACK). */
const PACK_KINDS = ['rowfix', 'matrix', 'sticks'];
async function blockedPack() {
  const what = 'blocked pack';
  const browser = await launch();
  try {
    const ctx = await context(browser);
    // The save of the piece "logic" (the fox's chain done), the patterns on their top level with a run of two and the
    // weakest of the fox's skills: its game played again is theirs, and with the pack would be a kind of the pack.
    const save = JSON.parse(startSave('logic'));
    save.skills.pattern = { level: 5, streak: 2, tasks: 4, first: 2, errors: 2, settled: true };
    for (const k of ['classify', 'memory']) Object.assign(save.skills[k], { level: 3, streak: 0, tasks: 4, first: 4, errors: 0 });
    // The walkthrough's levers (?debug only, tools/shot.mjs): no gift, deal, break, mysterious star or trade of the day
    // comes between "Play" and the fox's game.
    await ctx.addInitScript((text) => {
      if (!localStorage.getItem('amw-save')) localStorage.setItem('amw-save', text);
      for (const k of ['amw-gift-hold', 'amw-break-hold', 'amw-mystery-hold', 'amw-trade-hold']) sessionStorage.setItem(k, '1');
    }, JSON.stringify(save));
    const page = await ctx.newPage();
    const log = [];
    listen(page, log);
    let asked = 0, served = 0;
    const blocked = (u) => u.pathname.includes('/code/logic/');
    page.on('response', (r) => { if (blocked(new URL(r.url())) && r.status() === 200) served++; });
    const block = (route) => { asked++; return route.abort(); };
    await page.route(blocked, block);
    await page.goto(`${url}?debug`);
    await page.locator('#play').waitFor({ state: 'visible', timeout: T(90000) }); /* clock: page-load */
    // the scenes of the achievements are held (the walkthrough's lever): this is about the tasks
    await page.evaluate(() => window.__game.ach.hold());
    await press(page, '#play');
    const until = (fn, arg, ms = 60000) => page.waitForFunction(fn, arg, { timeout: T(ms) }).then(() => true, () => false); /* clock: page-load */
    if (!(await until(() => window.__game.pack.state() === 'absent' && !window.__game.busy))) {
      fail(`${what}: after "Play" the pack is "${await page.evaluate(() => window.__game.pack.state())}" and the game is ${await page.evaluate(() => (window.__game.busy ? 'busy' : 'free'))}, expected "absent" and a game to play`);
    }
    const why = await page.evaluate(() => window.__game.pack.why());
    if (why !== 'network') fail(`${what}: the reason is "${why}", not "network"`);
    if (!asked) fail(`${what}: the game never asked for the code of the pack`);
    /** The fox's game played again: the type of its task, solved through its own handlers. */
    const foxGame = async (when) => {
      // the fox's replay is the patterns' (LEARN-42, ./replay-prep.mjs): weak by their last answers, "odd" and the pairs
      // strong - not the draw of the rule, which once gave the patterns on a Mac and "odd" on the runner (2026-12-06)
      await page.evaluate(prepareReplay, { place: 'fairy:fox', weak: 'pattern', strong: ['classify', 'memory'], before: 'add', types: FOX_TYPES });
      await page.evaluate(() => { void window.__game.talk('fox'); });
      if (!(await until(() => !!document.querySelector('#task:not(.hidden)')))) { fail(`${what}: ${when}: the fox's game opened no task`); return ''; }
      const type = await page.evaluate(() => [...document.querySelector('#taskStage').classList].find((c) => c.startsWith('t-') && c !== 't-stage')?.slice(2) ?? '');
      await page.evaluate(() => window.__game.cheat());
      if (!(await until(() => !!document.querySelector('#task.hidden') && !window.__game.busy))) fail(`${what}: ${when}: the task "${type}" was solved, the game did not go on`);
      return type;
    };
    const usual = [await foxGame('the pack blocked, the first game'), await foxGame('the pack blocked, the second game')];
    if (usual.join() !== 'pattern,pattern') fail(`${what}: without the pack the fox's game gave ${usual.join(', ')}, the usual row expected both times`);
    // only the requests that failed may be in the console: the game says nothing of a pack it can do without
    for (const l of log.filter((l) => !l.includes('net::ERR_FAILED'))) fail(`${what}: console ${l}`);
    log.length = 0;

    await page.unroute(blocked, block);
    const state = await page.evaluate(() => window.__game.pack.ensure());
    if (state !== 'ready') fail(`${what}: the block lifted, the next ask left the pack "${state}" (${await page.evaluate(() => window.__game.pack.why())})`);
    else {
      if (!served) fail(`${what}: the pack is here, but its code was never served`);
      const kind = await foxGame('the pack here');
      if (!PACK_KINDS.includes(kind)) fail(`${what}: with the pack here the fox's game gave "${kind}", none of ${PACK_KINDS.join(', ')}`);
      console.log(`[failures] ${what}: asked ${asked} time(s) and refused, the pack absent (${why}), the fox's game gave ${usual.join(', ')}; the block lifted - the pack is here, the game gave "${kind}"`);
    }
    for (const l of log) fail(`${what}, after the block was lifted: console ${l}`);
    await ctx.close();
  } finally { await browser.close(); }
}

// ---- 5. the code of the game blocked: the start watchdog of index.html ----
async function blockedCode() {
  const what = 'blocked code';
  const browser = await launch();
  try {
    const ctx = await context(browser);
    const page = await ctx.newPage();
    const log = [];
    listen(page, log);
    let navs = 0;
    page.on('framenavigated', (f) => { if (f === page.mainFrame()) navs++; });
    const entry = (u) => /\/assets\/index-[^/]*\.js$/.test(u.pathname);
    const reasons = () => page.evaluate(() => JSON.parse(sessionStorage.getItem('amw-start-watchdog') || '[]'));
    // once: the watchdog's own reload brings the game
    await page.route(entry, (route) => route.abort(), { times: 1 });
    await page.goto(url);
    const up = await page.locator('#play').waitFor({ state: 'visible', timeout: T(90000) }).then(() => true, () => false); /* clock: page-load */
    const once = await reasons();
    if (!up) fail(`${what} once: "Play" did not come after the watchdog's reload (${navs} navigation(s), its log ${JSON.stringify(once)})`);
    if (navs !== 2) fail(`${what} once: ${navs} navigation(s), expected 2 (the page and the watchdog's one reload)`);
    if (once.length !== 1 || once[0] !== 'the code of the game did not load') fail(`${what} once: the watchdog's log is ${JSON.stringify(once)}`);
    if (await visible(page, '#notice')) fail(`${what} once: the message is shown on the game that came up`);
    if (await page.evaluate(() => sessionStorage.getItem('amw-start-try'))) fail(`${what} once: the mark of the reload stayed after the code ran`);
    console.log(`[failures] ${what} once: ${navs} navigations, the watchdog reloaded once (${once.join('; ')}), "Play" ${up ? 'shown' : 'NOT shown'}`);
    // for good: one reload, then the message
    await page.evaluate(() => sessionStorage.removeItem('amw-start-watchdog'));
    navs = 0;
    const block = (route) => route.abort();
    await page.route(entry, block);
    await page.goto(url);
    const told = await page.locator('#retry').waitFor({ state: 'visible', timeout: T(90000) }).then(() => true, () => false); /* clock: page-load */
    if (!told) fail(`${what} for good: no "try again" (${navs} navigation(s), its log ${JSON.stringify(await reasons())})`);
    else {
      const before = navs;
      if (before !== 2) fail(`${what} for good: ${before} navigation(s) before the message, expected 2 (one reload by itself, no more)`);
      const msg = await text(page, '#noticeText'), btn = await text(page, '#retry');
      if (!msg.includes(TEXT.load_failed.uk)) fail(`${what}: the message is "${msg}"`);
      if (btn !== TEXT.retry.uk) fail(`${what}: the button says "${btn}", not "${TEXT.retry.uk}"`);
      if (await visible(page, '#loading')) fail(`${what}: the loading bar is shown next to the message`);
      for (const size of Object.keys(SIZES)) await layout(page, 'code', size);
      await page.setViewportSize(SIZES.mobile);
      await page.waitForTimeout(T(1500)); /* clock: quiet-window */
      if (navs !== 2) fail(`${what} for good: the page went on reloading (${navs} navigations)`);
      await page.unroute(entry, block);
      await press(page, '#retry');
      const back = await page.locator('#play').waitFor({ state: 'visible', timeout: T(90000) }).then(() => true, () => false); /* clock: page-load */
      if (!back) fail(`${what}: the block lifted, "try again" did not bring "Play"`);
      console.log(`[failures] ${what} for good: the message after ${before - 1} reload(s) by itself; "try again" with the block lifted - "Play" ${back ? 'shown' : 'NOT shown'}`);
    }
    // A page that goes away while its code is still on its way (a second navigation, the entry held back): if the
    // dying page heard an error of its entry, the watchdog would spend its one reload - the mark, a line in its log - on
    // nothing, and the next real failure would get the message at once. Its log stays empty, no mark.
    await page.evaluate(() => { sessionStorage.removeItem('amw-start-watchdog'); sessionStorage.removeItem('amw-start-try'); });
    let held = 0;
    const hold = async (route) => { held++; await new Promise((r) => setTimeout(r, T(3000))); await route.continue().catch(() => {}); }; /* clock: quiet-window */
    await page.route(entry, hold, { times: 1 });
    navs = 0;
    await page.goto(url, { waitUntil: 'commit' });
    await page.waitForTimeout(T(300)); /* clock: quiet-window */
    await page.reload({ waitUntil: 'commit' });
    const again = await page.locator('#play').waitFor({ state: 'visible', timeout: T(90000) }).then(() => true, () => false); /* clock: page-load */
    const left = await page.evaluate(() => ({ log: sessionStorage.getItem('amw-start-watchdog'), mark: sessionStorage.getItem('amw-start-try') }));
    if (!held) fail(`${what}, gone while loading: the entry was never held back - the check proves nothing`);
    if (!again) fail(`${what}, gone while loading: no "Play" on the page that came after`);
    if (left.log || left.mark) fail(`${what}, gone while loading: the watchdog counted the page that went away - its log ${left.log}, its mark ${left.mark}`);
    console.log(`[failures] ${what}, gone while loading: ${navs} navigations, the entry held ${held} time(s); the watchdog's log ${left.log ?? 'empty'}, mark ${left.mark ?? 'none'}`);
    // only the blocked code may have failed
    for (const l of log.filter((l) => !/net::ERR_FAILED|index-[^/]*\.js/.test(l))) fail(`${what}: console ${l}`);
    await ctx.close();
  } finally { await browser.close(); }
}

try {
  await noWebGL();
  await blockedModel();
  await blockedModel(BLOCKED_TEXTURE, false);
  await blockedHome();
  await blockedPack();
  await blockedCode();
} catch (e) {
  fail(`internal error: ${e.stack ?? e}`);
}
console.log(problems.length ? `[failures] FAILED: ${problems.length} problem(s)` : '[failures] PASSED');
process.exit(problems.length ? 1 : 0);
