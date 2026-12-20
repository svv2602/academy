// The grey build of «Заповідник» (world 6, WORLD-12, step 1): its walkthrough and its measurements, as
// tools/sky-grey.mjs does for the Sky Islands - on foot round the keeper's yard and its five lands.
//
//   node tools/reserve-grey.mjs [--q 2] [--no-pass] [--no-window] [--no-measure] [--budget] [--built] [--out <dir>]
//   --q: the quality the measurements are made in (`?q=`, 0-2; 2 by default): the budget holds on q2
//
// 1. `vite build --mode grey --outDir dist-grey`: the registry lists the reserve in that mode only (src/worlds/index.ts).
//    The build must fit the size budget (tools/dist-size.mjs).
// 2. dist-grey/ served on E2E_PORT (4183 by default).
// 3. The walkthrough every world shares, by the reserve's description, from its entry to its finale
//    (tools/world-pass.mjs, E2E_WORLD=reserve E2E_WORLD_NEED=grey, the phone size); pictures in shots-e2e/reserve-grey/;
//    its report must show the chains, the tour and the finale done and the two feathers in the world among its items
//    (`passProblems`). --no-pass leaves it out. CI plays the same walkthrough as the part "reserve-grey" of tools/worlds.mjs.
// 3b. The window of the trail camera (WORLD-34, src/ui/camera-shots.ts) at its fullest, ten pictures, in the three sizes
//    (tools/chrome.mjs VIEWPORTS), sorting and asked: `cameraWindow`; a line `layout: <size> camera: …` fails the run.
//    --no-window leaves it out.
// 4. The measurements, the phone size:
//    - the time on foot of every leg of the route (src/worlds/reserve/layout.ts ROUTE: the yard, the five lands, the
//      yard): she walks from the middle of one land to the middle of the next with the key held, turned toward it at
//      every frame, timed in game seconds; next to it, the length of the way over her top speed;
//    - from the middle of every land of the route, whether the landmark of the next one is seen (a ray from the camera
//      behind her to points of the landmark - seen when the first thing it meets is the landmark and the point is inside
//      the picture), the draw calls and the triangles there, and a picture;
//    - the draw at every point of the tour, and in front of the keeper's house after the finale (the fan on the roof);
//    on q2 a point over BUDGET (triangles or draw calls) fails the run.
//    The numbers go to <out>/measures.json and to the log; <out> is shots-e2e/reserve-grey by default.
import { execFileSync, spawn } from 'node:child_process';
import { passPrologue } from './shot-prologue.mjs';
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { VIEWPORTS, chromePath, GL_ARGS } from './chrome.mjs';
import { checkDistSize, sizeSummary } from './dist-size.mjs';
import { BUDGET, BUDGET_WARM_S, budgetSettle, liftCamera, overBudget } from './grey-route.mjs';
import { GREY_DIST, serveDir } from './hub-grey.mjs';
import { reportProblems } from './world-pass.mjs';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
/** The id of the world (src/worlds/reserve/index.ts). */
export const RESERVE = 'reserve';
/** The place of the sounds of nature in a land of the reserve (src/worlds/reserve/land-sound.ts soundOf). */
export const soundOf = (land) => `reserve:${land}`;
/** m from the middle of a land where she has come. */
export const REACHED = 3.5;
/**
 * The kinds of the items the walkthrough of the grey build must have done itself (tools/world-pass.mjs GREY_BUILD): step
 * 1 had none but these; the pet came with piece 6 and the secrets with piece 8; no cut-scenes yet. The feathers that lie in the world are done on the way, inside their
 * chains (the pass takes them as the chain's step `part`): the report must list PARTS_IN_WORLD of them.
 */
export const PASS_KINDS = ['chain', 'scene', 'flyover', 'secret', 'pet', 'finale'];
/** How many parts of the artifact lie in the world (src/worlds/reserve/index.ts FEATHERS; GREY_BUILD.part). */
export const PARTS_IN_WORLD = 2;

/** The arguments: { q, pass, measure, budget, built, out } or { error }. */
export function readArgs(argv) {
  const o = { q: 2, pass: true, window: true, measure: true, budget: false, built: false, out: join(root, 'shots-e2e', 'reserve-grey') };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--no-pass') o.pass = false;
    // the draw of the points only (tools/grey-route.mjs budgetSettle), as the CI job "budget" measures the other worlds
    else if (a === '--budget') { o.budget = true; o.pass = false; }
    else if (a === '--built') o.built = true;
    else if (a === '--no-measure') o.measure = false;
    else if (a === '--no-window') o.window = false;
    else if (a === '--q') {
      const v = Number(argv[++i]);
      if (![0, 1, 2].includes(v)) return { error: '--q takes 0, 1 or 2' };
      o.q = v;
    } else if (a === '--out') { const v = argv[++i]; if (!v) return { error: '--out needs a folder' }; o.out = resolve(v); }
    else return { error: `unknown argument "${a}"` };
  }
  return o;
}

/**
 * The limit of the reserve's walkthrough in tools/worlds.mjs, ms: the Sky Islands' grey build's (tools/sky-grey.mjs
 * PASS_TIMEOUT_MS), a world of as many chains on shorter ways, until its own trial on the runner gives its time.
 */
export const PASS_TIMEOUT_MS = 35 * 60000;

/** The limit of the walkthrough: E2E_RUN_TIMEOUT_MS when it is set (a run asks its own), PASS_TIMEOUT_MS else. */
export function passTimeoutMs(env) {
  return env.E2E_RUN_TIMEOUT_MS ? Number(env.E2E_RUN_TIMEOUT_MS) : PASS_TIMEOUT_MS;
}

/** The environment of the walkthrough of the reserve by its description (tools/shot.mjs): `base` and the file of its report. */
export function passEnv(base, out) {
  return { ...base, E2E_WORLD: RESERVE, E2E_WORLD_NEED: 'grey', E2E_WORLD_OUT: out, E2E_ONLY: '', E2E_MUTE: '0', E2E_WORLD_ONLY: '', E2E_WORLD_SKIP: 'late' };
}

/**
 * The steps the walkthrough leaves to the part "reserve-late" (2026-12-14: the whole walkthrough came to 1226-1633 s of
 * its 30 min on the runner): the easel, the days by their lever, the way in from the glade, the time of day, the rounds
 * to the hub - tools/world-pass.mjs plays them from the save of the world done (E2E_WORLD_ONLY=late).
 */
export const LATE_STEPS = ['easel', 'days', 'entry', 'hours', 'rounds', 'errand'];
/**
 * The spoken lines only those steps bring: the trail camera's and the sapling's later days, and the errands of the day the
 * step "errand" plays (the first of src/worlds/reserve/errands.ts and the one to bring). The late part hears them.
 */
export const LATE_LINES = ['burmylo_cam_set', 'burmylo_cam_ready', 'burmylo_cam_most', 'burmylo_cam_done', 'shustriachka_tree_grew', 'shustriachka_tree_shade',
  'shustriachka_errand_nuts', 'shustriachka_errand_nuts_thx', 'leleka_errand_twig', 'leleka_errand_twig_thx'];

/**
 * What is wrong with the report of the walkthrough (`report`: the parsed E2E_WORLD_OUT, null - none): [] when it came to
 * its end, online, every kind done and the two feathers in the description. No deed is played in the world yet: they
 * stand in as panel tasks in step 1 (src/worlds/reserve/index.ts LATER_IN_WORLD).
 */
export function passProblems(report, size = 'mobile') {
  // not worldPassProblems: it asks a task played in the world, and step 1 has none yet (the sky's grey build began so too)
  const out = reportProblems(report, { world: RESERVE, size, offline: false, kinds: PASS_KINDS });
  if (!report) return out;
  const parts = (report.items ?? []).filter((i) => i.kind === 'part').length;
  if (parts < PARTS_IN_WORLD) out.push(`the description has ${parts} part(s) of the artifact in the world, ${PARTS_IN_WORLD} expected`);
  out.push(...skippedProblems(report), ...heardProblems(report.heard));
  return out;
}

const HERE = dirname(fileURLToPath(import.meta.url));
/** The world's spoken lines (src/worlds/reserve/strings.ts `spoken`), read as text: Node cannot import the game's TS. */
export function reserveSpoken(text = readFileSync(join(HERE, '../src/worlds/reserve/strings.ts'), 'utf8')) {
  const block = text.slice(text.indexOf('spoken: {'));
  return [...block.slice(0, block.indexOf('}')).matchAll(/(\w+): '(?:calm|warm|joy)'/g)].map((m) => m[1]);
}
/**
 * The lines of the reserve the walkthrough may not hear, each with why: said only on what the pass does not do (the
 * lead's word of 2026-12-12: the pass hears every line it brings about, by a check; the rest are the deeds' unit tests).
 */
const ERRAND = 'an errand of the day to carry: one a day, and the step "errand" plays two - the first of the list and one to bring (tools/world-pass.mjs; src/worlds/errands.test.ts holds every line)';
const AGAIN = "a resident's word on a talk after its chain is done: the pass does not come back to talk (the again lines of every world, src/game/dialogue.test.ts)";
export const UNHEARD_OK = {
  burmylo_again_1: AGAIN,
  burmylo_again_2: AGAIN,
  leleka_again_1: AGAIN,
  leleka_again_2: AGAIN,
  shustriachka_again_1: AGAIN,
  shustriachka_again_2: AGAIN,
  povilna_again_1: AGAIN,
  povilna_again_2: AGAIN,
  kovzanchyk_again_1: AGAIN,
  kovzanchyk_again_2: AGAIN,
  burmylo_tracks_ruler: 'the question of the ruler comes from the measures\' second level (src/worlds/reserve/tracks.ts ask); the pass plays the first',
  reserve_scales_hint_3: 'the third rung of help at the scales: the pass errs at them twice (src/worlds/reserve/words.test.ts holds the rungs)',
  reserve_cam_hint_1: 'a picture put to another kind\'s row: the pass lays every picture right (src/worlds/reserve/camera.test.ts «its words»)',
  reserve_flyover: 'the cat says nothing over the tour that follows the world\'s first scene (src/game/start.ts, 0bdd7a33: it buried "run after the sparkles"); the line sounds only from the tour asked again (__game.flyover), which the grey pass of the reserve plays',
  reserve_cam_hint_2: 'a wrong answer of the trail camera: the pass answers right (src/worlds/reserve/camera.test.ts «its words»)',
  kovzanchyk_errand_ice: ERRAND,
  povilna_errand_ice_thx: ERRAND,
  burmylo_errand_honey: ERRAND,
  kovzanchyk_errand_honey_thx: ERRAND,
};
/**
 * Every spoken line of the reserve but UNHEARD_OK started as a clip in the pass (`heard`: the report's clip names,
 * `reserve/<key>`, a resident's voice cut off): [] when each was heard.
 */
export function heardProblems(heard, spoken = reserveSpoken().filter((k) => !LATE_LINES.includes(k))) {
  if (!heard) return ['the walkthrough reported no clips it heard (tools/world-pass.mjs `heard`)'];
  const got = new Set(heard.map((c) => c.split('/').pop()));
  const missing = spoken.filter((k) => !(k in UNHEARD_OK) && !got.has(k));
  return missing.length ? [`${missing.length} line(s) of the reserve were never heard in the pass: ${missing.join(' ')}`] : [];
}

/** What is wrong with a whole walkthrough's leaving the late steps to their part: [] when it said so and played none. */
export function skippedProblems(report) {
  const out = [];
  if (report.skipped !== 'late') out.push('the walkthrough did not leave the late steps to the part "reserve-late" (E2E_WORLD_SKIP=late)');
  const twice = (report.late ?? []).filter((k) => LATE_STEPS.includes(k));
  if (twice.length) out.push(`the walkthrough played the late steps ${twice.join(', ')}: they are the part "reserve-late"'s`);
  return out;
}

/**
 * The days of the reserve as the walkthrough walked them by the day's lever (tools/world-pass.mjs step 4f; piece 10 of
 * docs/worlds/world-6.md, before the world is published): the sapling grown through its two later stages, each question
 * written to the measures, the oak giving shade with Shustriachka under it; the trail camera's two rounds - at once, then
 * a day later - each written to «Порівняння».
 */
export function daysProblems(d) {
  if (!d) return ['the walkthrough reported nothing of the reserve\'s days (step 4f: __game.sapling, __game.trailCamera)'];
  const out = [];
  const s = d.sapling, c = d.camera;
  if (!s) out.push('the sapling\'s days were not walked');
  else {
    if (JSON.stringify(s.stages) !== '[2,3]') out.push(`the sapling grew through stages ${JSON.stringify(s.stages)}, [2,3] expected`);
    if (s.measures !== 2) out.push(`the sapling's questions took ${s.measures} task(s) of the measures, 2 expected`);
    if (s.mark !== '3:ok') out.push(`the sapling's mark is ${JSON.stringify(s.mark)}, "3:ok" expected`);
    if (!s.under) out.push('the oak gives shade, Shustriachka does not live under it');
  }
  if (!c) out.push('the trail camera\'s days were not walked');
  else {
    if (c.compares !== 2) out.push(`the trail camera's two rounds took ${c.compares} task(s) of «Порівняння», 2 expected`);
    if (c.mark !== 'polar:seen') out.push(`the trail camera's mark is ${JSON.stringify(c.mark)}, "polar:seen" expected`);
  }
  return out;
}

/**
 * The way in from «Моя галявина» (tools/world-pass.mjs step 4g; the condition of publishing, docs/worlds/world-6.md): the
 * wicket home to the glade, in front of its wicket to the reserve, closed before the Sky Islands are done and open once
 * they are, and through it back.
 */
export function entryProblems(e) {
  if (!e) return ['the walkthrough reported nothing of the way in from the glade (step 4g: __game.reserveMap)'];
  const out = [];
  if (!e.home) out.push('the wicket home has no button');
  if (!e.glade) out.push('back on the glade she does not stand in front of its wicket to the reserve');
  if (!e.closed) out.push('the glade\'s wicket to the reserve is open before the Sky Islands are done');
  if (!e.open) out.push('the glade\'s wicket to the reserve is closed once the Sky Islands are done');
  if (!e.back) out.push('the glade\'s wicket did not take her back to the reserve');
  return out;
}

/** The legs of a route: each pair of neighbours once, in the order first walked. */
export function routeLegs(route) {
  const out = [];
  for (let i = 1; i < route.length; i++) {
    const a = route[i - 1], b = route[i];
    if (!out.some(([x, y]) => (x === a && y === b) || (x === b && y === a))) out.push([a, b]);
  }
  return out;
}

async function main() {
  const args = readArgs(process.argv.slice(2));
  if (args.error) { console.error(`[grey] ${args.error}\nUsage: node tools/reserve-grey.mjs [--q 2] [--no-pass] [--no-window] [--no-measure] [--budget] [--built] [--out <dir>]`); process.exit(2); }
  const port = Number(process.env.E2E_PORT || 4183);
  const dist = join(root, GREY_DIST);
  // ---- 1. the grey build ----
  if (args.built && existsSync(join(dist, 'index.html'))) console.log(`[grey] the grey build made already: ${dist}`);
  else {
    rmSync(dist, { recursive: true, force: true });
    execFileSync(process.execPath, [join(root, 'node_modules/vite/bin/vite.js'), 'build', '--mode', 'grey', '--outDir', GREY_DIST], { cwd: root, stdio: 'inherit' });
  }
  let failed = false;
  const size = checkDistSize(dist);
  console.log(`[grey] the size of the build: ${sizeSummary(size)}`);
  if (size.problems.length) { console.log(`[grey] over the budget:\n  ${size.problems.join('\n  ')}`); failed = true; }
  // ---- 2. served ----
  const server = await serveDir(dist, port);
  const url = `http://127.0.0.1:${port}/`;
  console.log(`[grey] ${GREY_DIST}/ served on ${url}`);
  // ---- 3. the walkthrough ----
  if (args.pass) {
    const shots = join('shots-e2e', 'reserve-grey');
    mkdirSync(join(root, shots), { recursive: true });
    const out = join(root, shots, 'pass-mobile.json');
    rmSync(out, { force: true });
    const code = await new Promise((r) => spawn(process.execPath, [join(root, 'tools/shot.mjs'), url, shots, 'mobile'], { cwd: root, stdio: 'inherit', env: passEnv(process.env, out) }).on('exit', r));
    const wrong = code === 0 ? passProblems(existsSync(out) ? JSON.parse(readFileSync(out, 'utf8')) : null) : [];
    console.log(`[grey] the walkthrough of «Заповідник» by its description (phone): ${code !== 0 ? `FAILED (code ${code})` : wrong.length ? `FAILED - ${wrong.join('; ')}` : 'ok, to its finale'}`);
    if (code !== 0 || wrong.length) failed = true;
  }
  // ---- 3b. the window of the trail camera ----
  if (args.window) {
    const { chromium } = await import('playwright-core');
    const gl = process.env.E2E_GL === 'swiftshader' ? GL_ARGS.swiftshader : GL_ARGS.gl;
    const browser = await chromium.launch({ executablePath: chromePath(), headless: true, args: [...gl, '--ignore-gpu-blocklist', '--mute-audio'] });
    try {
      for (const size of Object.keys(VIEWPORTS)) {
        const found = await cameraWindow(browser, url, size, join(root, 'shots-e2e', 'reserve-grey'));
        // a problem is a line `layout: …` (it fails the run); the numbers are a line of their own
        for (const f of found) console.log(f.includes('note: ') ? `[grey] the camera's window, ${size}: ${f.replace('note: ', '')}` : `layout: ${size} camera: ${f}`);
        if (found.some((f) => !f.includes('note: '))) failed = true;
      }
    } finally { await browser.close(); }
  }
  // ---- 3c. the creatures come back with the feathers (WORLD-09, src/worlds/reserve/creatures.ts FROM_PARTS) ----
  {
    const { chromium } = await import('playwright-core');
    const gl = process.env.E2E_GL === 'swiftshader' ? GL_ARGS.swiftshader : GL_ARGS.gl;
    const browser = await chromium.launch({ executablePath: chromePath(), headless: true, args: [...gl, '--ignore-gpu-blocklist', '--mute-audio'] });
    try {
      const wrong = feathersProblems(await creaturesByFeathers(browser, url));
      console.log(`[grey] the creatures by the feathers: ${wrong.length ? `FAILED - ${wrong.join('; ')}` : 'none on a new save, the birds with the first feather, all with the third'}`);
      if (wrong.length) failed = true;
    } finally { await browser.close(); }
  }
  // ---- 4. the measurements ----
  if (!args.measure) { server.close(); process.exit(failed ? 1 : 0); }
  mkdirSync(args.out, { recursive: true });
  const { chromium } = await import('playwright-core');
  const gl = process.env.E2E_GL === 'swiftshader' ? GL_ARGS.swiftshader : GL_ARGS.gl;
  const browser = await chromium.launch({ executablePath: chromePath(), headless: true, args: [...gl, '--ignore-gpu-blocklist', '--mute-audio'] });
  let m;
  try { m = await measure(browser, url, args.out, args.q, args.budget); } finally { await browser.close(); server.close(); }
  writeFileSync(join(args.out, 'measures.json'), JSON.stringify(m, null, 1));
  if (m.failed) failed = true;
  console.log(`[grey] the numbers: ${join(args.out, 'measures.json')}`);
  process.exit(failed ? 1 : 0);
}

/** px: the room a row of the chart keeps free at its fullest - the runner's emoji are wider than the Mac's (the lead, 2026-12-11). */
export const ROW_ROOM = 0.15;

/**
 * The window of the trail camera at its fullest (src/ui/camera-shots.ts; ten pictures, `__game.trailCamera.open()` under
 * ?debug) in a size: sorting, then asked with the counts by the rows shown. Nothing scrolls, the card and every button
 * inside the window, buttons at least 48 px (the round ✕ 44), none over another, no text over a button not its own, and
 * every row of the chart keeps ROW_ROOM of its width free with all its pictures in it. Pictures:
 * <out>/camera-<stage>-<size>.png. Returns the problems found ("note: ..." - the numbers, not a problem).
 */
/** The kinds a new save shows, then with the magic of one feather, of three, and the save's again (src/game/magic.ts PART_MAGIC). */
export const FEATHER_STEPS = [null, 1, 3, null];
/** src/game/magic.ts PART_MAGIC: the magic of one feather (tools cannot import src; the test holds them equal). */
export const ONE_FEATHER = 0.16;
/** The kinds each step must show (src/worlds/reserve/creatures.ts FROM_PARTS). */
export const FEATHER_KINDS = [[], ['gull', 'lark'], ['gull', 'lark', 'hare', 'fish', 'lizard'], []];
/** What is wrong with the kinds seen at each step of FEATHER_STEPS (`seen`: an array of arrays; null - not read). */
export function feathersProblems(seen) {
  if (!Array.isArray(seen) || seen.length !== FEATHER_STEPS.length) return ['the creatures were not read'];
  return FEATHER_STEPS.flatMap((f, i) => (JSON.stringify(seen[i]) === JSON.stringify(FEATHER_KINDS[i]) ? []
    : [`${f === null ? (i ? 'the save\'s again' : 'a new save') : `${f} feather(s)`}: ${JSON.stringify(seen[i])}, ${JSON.stringify(FEATHER_KINDS[i])} expected`]));
}

/** On a new save (nothing given back): the kinds of creatures drawn at each step of FEATHER_STEPS (the magic by its lever). */
async function creaturesByFeathers(browser, url) {
  const page = await (await browser.newContext({ viewport: { ...VIEWPORTS.mobile }, hasTouch: true, isMobile: true })).newPage();
  try {
    await page.addInitScript(() => { for (const k of ['amw-gift-hold', 'amw-break-hold', 'amw-mystery-hold']) sessionStorage.setItem(k, '1'); });
    await page.goto(`${url}?debug&world=${RESERVE}`, { waitUntil: 'networkidle' });
    await page.waitForSelector('#play', { state: 'visible', timeout: 120000 }); /* clock: page-load */
    await page.click('#play');
    await passPrologue(page);
    await page.waitForFunction(() => { const g = window.__game; if (!g) return false; if (g.story?.active) { g.story.skip(); return false; } if (g.flyoverPlayer?.active) { g.flyoverPlayer.skip(); return false; } return !g.busy; }, null, { timeout: 180000, polling: 300 }); /* clock: ceiling */
    const seen = [];
    for (const [i, f] of FEATHER_STEPS.entries()) {
      await page.evaluate(([f, one]) => __game.setMagic(f === null ? null : f * one), [f, ONE_FEATHER]);
      // a kind is shown or hidden by the game's next frame, and a slow runner draws one in 2 s: first a frame drawn after
      // the lever (the second rAF comes behind the game's own) - a step that expects nothing must not be read off the
      // frame before it - then the kinds expected, up to a ceiling; what is there then is read and judged
      await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
      await page.waitForFunction((want) => JSON.stringify(__game.reserveCreatures.shown()) === want, JSON.stringify(FEATHER_KINDS[i]), { timeout: 60000, polling: 200 }).catch(() => {}); /* clock: ceiling */
      seen.push(await page.evaluate(() => __game.reserveCreatures.shown()));
    }
    return seen;
  } catch { return null; } finally { await page.close(); }
}

async function cameraWindow(browser, url, size, out) {
  const vp = VIEWPORTS[size], phone = size !== 'desktop';
  const ctx = await browser.newContext({ viewport: { ...vp }, deviceScaleFactor: 1, hasTouch: phone, isMobile: phone });
  const page = await ctx.newPage();
  const problems = [];
  page.on('pageerror', (e) => problems.push(`pageerror ${e.message}`));
  try {
    await page.addInitScript(() => { for (const k of ['amw-gift-hold', 'amw-break-hold', 'amw-mystery-hold']) sessionStorage.setItem(k, '1'); });
    await page.goto(`${url}?debug&world=${RESERVE}`, { waitUntil: 'networkidle' });
    await page.waitForSelector('#play', { state: 'visible', timeout: 120000 }); /* clock: page-load */
    await page.click('#play');
    await passPrologue(page);
    await page.waitForFunction(() => { const g = window.__game; if (!g) return false; if (g.story?.active) { g.story.skip(); return false; } if (g.flyoverPlayer?.active) { g.flyoverPlayer.skip(); return false; } return !g.busy; }, null, { timeout: 180000, polling: 300 }); /* clock: ceiling */
    await page.evaluate(() => { void __game.trailCamera.open(); });
    await page.waitForSelector('#camShots .cs-card', { state: 'visible', timeout: 15000 }); /* clock: ui-settle */
    await page.evaluate(() => document.fonts.ready);
    const measure = async (stage) => {
      await page.waitForTimeout(500); /* clock: quiet-window */
      // the card comes in by `pop`, from scale .7: on slow frames half a second is not its end, and a button of 44 px
      // measured on its way is 31. Every animation of the window that has an end is waited out (the hint's pulse has none)
      await page.waitForFunction(() => document.getAnimations().every((a) => !a.effect?.target?.closest('#camShots')
        || a.effect.getTiming().iterations === Infinity || (a.playState !== 'running' && !a.pending)), null, { timeout: 30000, polling: 100 }); /* clock: ui-settle */
      const found = await page.evaluate(([room]) => {
        const res = [], vw = innerWidth, vh = innerHeight, px = Math.round;
        const box = (e) => e.getBoundingClientRect();
        const outside = (b) => b.left < -1 || b.top < -1 || b.right > vw + 1 || b.bottom > vh + 1;
        const name = (e) => e.id ? `#${e.id}` : `.${e.className}`;
        for (const e of [document.documentElement, document.body, document.querySelector('.cs-card')]) if (e.scrollHeight > e.clientHeight + 1 || e.scrollWidth > e.clientWidth + 1) res.push(`${name(e)} scrolls`);
        const card = document.querySelector('.cs-card');
        if (outside(box(card))) res.push(`the card is outside the ${vw}x${vh} window`);
        const btns = [...document.querySelectorAll('#camShots button')].filter((e) => e.offsetWidth > 0);
        for (const e of btns) {
          const b = box(e), min = e.id === 'camShotsClose' ? 44 : 48;
          if (outside(b)) res.push(`${name(e)} is outside the window`);
          if (b.width < min - 0.5 || b.height < min - 0.5) res.push(`${name(e)} is smaller than ${min}x${min}: ${px(b.width)}x${px(b.height)}`);
        }
        for (let i = 0; i < btns.length; i++) for (let j = i + 1; j < btns.length; j++) {
          const a = box(btns[i]), b = box(btns[j]);
          if (Math.min(a.right, b.right) - Math.max(a.left, b.left) > 1 && Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 1) res.push(`${name(btns[i])} overlaps ${name(btns[j])}`);
        }
        let least = 1;
        for (const r of document.querySelectorAll('.cs-row')) {
          // free: from the last picture in the row to the end of its place (the count after it stays its own)
          const slots = box(r.querySelector('.cs-slots')), inside = [...r.querySelectorAll('.cs-in')];
          const lastR = inside.length ? box(inside.at(-1)).right : slots.left;
          if (lastR > slots.right + 0.5) res.push(`${name(r)}: its pictures run out of it`);
          least = Math.min(least, (slots.right - lastR) / r.clientWidth);
        }
        if (document.querySelector('.cs-in') && least < room) res.push(`a row of the chart keeps ${(least * 100).toFixed(0)} % of its width free, ${room * 100} % asked`);
        res.push(`note: the card ${px(box(card).width)}x${px(box(card).height)} in ${vw}x${vh}, the least room of a row ${(least * 100).toFixed(0)} %`);
        return res;
      }, [ROW_ROOM]);
      const { textOverButtons } = await import('./layout-text.mjs');
      found.push(...await page.evaluate(textOverButtons, { root: '#camShots' }));
      await page.screenshot({ path: join(out, `camera-${stage}-${size}.png`) });
      return found.map((f) => `${stage}: ${f}`);
    };
    problems.push(...await measure('sort'));
    for (let i = 0; i < 12 && await page.evaluate(() => __game.trailCamera.stage() === 'sort'); i++) await page.evaluate(() => __game.trailCamera.step());
    // asked, two wrong answers: the counts by the rows shown - the fullest the chart gets
    await page.evaluate(() => { const right = __game.trailCamera.answer(); [...document.querySelectorAll('.cs-pick')].filter((b) => b.dataset.kind !== right).forEach((b) => b.click()); });
    problems.push(...await measure('ask'));
    await page.click('#camShotsClose');
  } catch (e) { problems.push(`the window was not measured: ${e.message}`); } finally { await ctx.close(); }
  return problems;
}

/** The measurements (see the head of the file). */
async function measure(browser, url, out, q = 2, budget = false) {
  const ctx = await browser.newContext({ viewport: { ...VIEWPORTS.mobile }, deviceScaleFactor: 1, hasTouch: true, isMobile: true });
  const page = await ctx.newPage();
  page.on('pageerror', (e) => console.error('[grey] pageerror', e.message));
  await page.addInitScript((budget) => { for (const k of ['amw-gift-hold', 'amw-break-hold', budget ? 'amw-mystery-all' : 'amw-mystery-hold']) sessionStorage.setItem(k, '1'); }, budget);
  await page.goto(`${url}?debug&q=${q}&world=${RESERVE}`, { waitUntil: 'networkidle' });
  await page.waitForSelector('#play', { state: 'visible', timeout: 120000 }); /* clock: page-load */
  await page.click('#play');
  await passPrologue(page);
  await page.waitForFunction(() => { const g = window.__game; if (!g) return false; if (g.story?.active) { g.story.skip(); return false; } if (g.flyoverPlayer?.active) { g.flyoverPlayer.skip(); return false; } return !g.busy; }, null, { timeout: 180000, polling: 300 }); /* clock: ceiling */
  await page.evaluate(() => { for (const s of ['#debug', '#fps', '.debug', '#bubble']) document.querySelectorAll(s).forEach((e) => (e.style.visibility = 'hidden')); });
  const map = await page.evaluate(() => { const m = __game.reserveMap; return JSON.parse(JSON.stringify({ lands: m.lands, route: m.route, landmarks: m.landmarks })); });
  const gameSettle = (s) => page.evaluate((s) => new Promise((r) => { const t0 = __game.time; const f = () => (__game.time - t0 >= s ? r() : requestAnimationFrame(f)); f(); }), s);
  const settle = budget ? (s) => budgetSettle(page, s) : gameSettle;
  if (budget) await settle(BUDGET_WARM_S);
  await liftCamera(page);
  const shot = budget ? async () => Buffer.alloc(0) : (o) => page.screenshot(o);
  const stand = (a, b) => page.evaluate(([a, b]) => { __game.teleport(a.x, a.z); const yaw = Math.atan2(-(b.x - a.x), -(b.z - a.z)); __game.cam.yaw = yaw; __game.hero.heading = yaw + Math.PI; }, [a, b]);
  const draw = () => page.evaluate(() => ({ calls: __game.renderer.info.render.calls, tris: __game.renderer.info.render.triangles }));
  const speed = await page.evaluate(() => __game.tuning.speed);
  const mid = (id) => ({ x: map.lands[id].x, z: map.lands[id].z });

  // the legs on foot, straight from middle to middle (flat ground)
  const legs = [];
  for (const [a, b] of budget ? [] : routeLegs(map.route)) {
    const from = mid(a), to = mid(b), len = Math.hypot(to.x - from.x, to.z - from.z);
    await stand(from, to); await settle(0.5);
    await page.keyboard.down('KeyW');
    const run = await page.evaluate(([to, REACHED]) => new Promise((done) => {
      const t0 = __game.time, hp = __game.hero.root.position;
      let mark = { t: t0, x: hp.x, z: hp.z }, stuck = false;
      const f = () => {
        if (__game.time - mark.t > 3) { stuck = Math.hypot(hp.x - mark.x, hp.z - mark.z) < 0.5; mark = { t: __game.time, x: hp.x, z: hp.z }; }
        __game.cam.yaw = Math.atan2(-(to.x - hp.x), -(to.z - hp.z));
        const left = Math.hypot(to.x - hp.x, to.z - hp.z);
        if (left < REACHED || stuck || __game.time - t0 > 90) done({ s: __game.time - t0, left, at: { x: +hp.x.toFixed(1), z: +hp.z.toFixed(1) } }); else requestAnimationFrame(f);
      };
      f();
    }), [to, REACHED]);
    await page.keyboard.up('KeyW');
    // the sound of nature of the land come to (src/worlds/reserve/land-sound.ts): its own set, `reserve:<land>`
    const sound = await page.evaluate(() => __game.nature().place);
    legs.push({ from: a, to: b, metres: +len.toFixed(1), byLength: +(len / speed).toFixed(1), walked: +run.s.toFixed(1), reached: run.left < REACHED, stopped: run.left < REACHED ? null : run.at, sound });
  }
  // from every land of the route: the next landmark seen, the draw, a picture
  const views = [];
  for (let i = 0; i < map.route.length - 1; i++) {
    const a = map.route[i], b = map.route[i + 1];
    if (views.some((v) => v.from === a && v.to === b)) continue;
    await stand(mid(a), mid(b)); await settle(1.2);
    const seen = await page.evaluate(([name]) => {
      const { THREE, scene, camera } = __game;
      const lm = scene.getObjectByName(name);
      if (!lm) return { hits: 0, of: 0, met: [`no object "${name}"`], metres: 0 };
      const named = (o) => { for (let x = o; x; x = x.parent) if (x.name === name) return true; return false; };
      const skip = (o) => { for (let x = o; x; x = x.parent) if (x === __game.hero.root || x === __game.cat.root) return true; return false; };
      const targets = scene.children.filter((o) => o.visible && !skip(o));
      const box = new THREE.Box3().setFromObject(lm), c = box.getCenter(new THREE.Vector3());
      const tops = [1, 0.75, 0.5, 0.3].map((k) => new THREE.Vector3(c.x, box.min.y + (box.max.y - box.min.y) * k, c.z));
      const ray = new THREE.Raycaster(), from = camera.position.clone();
      ray.camera = camera;      // a sprite in the scene (a star's label) reads the camera of the ray
      let hits = 0;
      const met = [];
      const nameOf = (o) => { for (let x = o; x; x = x.parent) if (x.name) return x.name; return o.type; };
      for (const p of tops) {
        const dir = p.clone().sub(from); const far = dir.length(); dir.normalize();
        ray.set(from, dir); ray.far = far + 8;
        const first = ray.intersectObjects(targets, true).find((h) => (h.object.isMesh || h.object.isInstancedMesh) && h.object.material?.visible !== false && !skip(h.object));
        const ndc = p.clone().project(camera), inside = Math.abs(ndc.x) <= 1 && Math.abs(ndc.y) <= 1 && ndc.z < 1;
        if (first && inside && named(first.object)) hits++;
        met.push(!inside ? 'off the picture' : first ? `${nameOf(first.object)}@${first.distance.toFixed(0)}` : 'nothing');
      }
      return { hits, of: tops.length, metres: +from.distanceTo(tops[0]).toFixed(0), met };
    }, [map.landmarks[b]]);
    const d = await draw();
    await shot({ path: join(out, `from-${a}-to-${b}.png`) });
    views.push({ from: a, to: b, seen: seen.hits > 0, rays: `${seen.hits}/${seen.of}`, metres: seen.metres, met: seen.met, ...d });
  }
  // the tour
  const tour = [];
  const points = await page.evaluate(() => __game.flyoverPoints.length);
  await page.evaluate(() => __game.flyover());
  await page.waitForFunction(() => __game.flyoverPlayer.active, null, { timeout: 10000 }); /* clock: ceiling */
  for (let i = 0; i < points; i++) {
    await page.evaluate((i) => __game.flyoverPlayer.hold(i), i);
    await settle(0.4);
    tour.push({ point: i + 1, ...(await draw()) });
    await shot({ path: join(out, `tour-${i + 1}.png`) });
  }
  await page.evaluate(() => { __game.flyoverPlayer.hold(null); __game.flyoverPlayer.skip(); });
  // the keeper's house after the finale: the world's part of the save marked final in memory (never stored: the page is
  // closed after it) - the fan on the roof; from the yard's south and from the middle of the forest
  const finale = [];
  await page.evaluate((id) => { __game.save.worlds[id].final = true; }, RESERVE);
  for (const [name, from] of [['yard', { x: 0, z: 9 }], ['forest', mid('forest')]]) {
    await stand(from, { x: 0, z: -5 }); await settle(1.5);
    finale.push({ at: name, ...(await draw()) });
    await shot({ path: join(out, `finale-${name}.png`) });
  }
  await ctx.close();
  const points4 = [...views.map((v) => ({ at: `${v.from} -> ${v.to}`, calls: v.calls, tris: v.tris })), ...tour.map((t) => ({ at: `tour ${t.point}`, calls: t.calls, tris: t.tris })), ...finale.map((f) => ({ at: `finale ${f.at}`, calls: f.calls, tris: f.tris }))];
  const heaviest = [...points4].sort((x, y) => y.tris - x.tris)[0], mostCalls = [...points4].sort((x, y) => y.calls - x.calls)[0];
  console.log(`[grey] top speed ${speed} m/s`);
  for (const l of legs) console.log(`[grey]   ${l.from} -> ${l.to}: ${l.metres} m, ${l.walked} s on foot (${l.byLength} s by its length)${l.reached ? '' : ` - NOT REACHED, stopped at ${l.stopped.x}, ${l.stopped.z}`}; its sound ${l.sound}${l.sound === soundOf(l.to) ? '' : ` - WRONG, ${soundOf(l.to)} expected`}`);
  const walked = legs.reduce((n, l) => n + l.walked, 0);
  console.log(`[grey]   the route ${map.route.join(' -> ')}: ${walked.toFixed(0)} s on foot`);
  for (const v of views) console.log(`[grey]   from ${v.from} the landmark of ${v.to} (${v.metres} m): ${v.seen ? 'seen' : `NOT seen - the rays meet ${v.met.join(', ')}`} (${v.rays} rays), ${v.calls} calls, ${Math.round(v.tris / 1000)}k`);
  console.log(`[grey]   the tour: ${tour.map((t) => `${t.calls}/${Math.round(t.tris / 1000)}k`).join(', ')}; after the finale: ${finale.map((f) => `${f.at} ${f.calls}/${Math.round(f.tris / 1000)}k`).join(', ')}`);
  console.log(`[grey]   the most triangles: ${heaviest.at}, ${heaviest.calls} calls, ${Math.round(heaviest.tris / 1000)}k; the most calls: ${mostCalls.at}, ${mostCalls.calls}`);
  const over = q === 2 ? overBudget(views, [...tour, ...finale.map((f) => ({ ...f, point: `finale ${f.at}` }))]) : [];
  if (q === 2) console.log(`[grey]   the budget (q2, ${BUDGET.tris / 1000}k triangles, ${BUDGET.calls} calls): ${over.length ? `OVER at ${over.map((p) => `${p.at} (${p.calls} calls, ${Math.round(p.tris / 1000)}k)`).join('; ')}` : 'every point within it'}`);
  const notReached = legs.filter((l) => !l.reached), wrongSound = legs.filter((l) => l.sound !== soundOf(l.to));
  return { speed, legs, route: map.route, walked: +walked.toFixed(0), views, tour, finale, heaviest, mostCalls, over, failed: over.length > 0 || notReached.length > 0 || wrongSound.length > 0 };
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) await main();
