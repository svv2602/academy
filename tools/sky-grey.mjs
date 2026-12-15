// The grey build of the Sky Islands (WORLD-05, WORLD-12, step 1): its walkthrough and its measurements, as
// tools/sweet-grey.mjs does for the Sweet Land - on foot over the islands and their cloud bridges.
//
//   node tools/sky-grey.mjs [--scales 1.6] [--q 2] [--no-pass] [--no-measure] [--out <dir>]
//   --q: the quality the measurements are made in (`?q=`, 0-2; 2 by default): the budget holds on q2
//
// 1. `vite build --mode grey --outDir dist-grey`: the registry lists the Sky Islands in that mode only (src/worlds/index.ts).
//    The build must fit the size budget (tools/dist-size.mjs).
// 2. dist-grey/ served on E2E_PORT (4183 by default).
// 3. The walkthrough every world shares, by the islands' description, from its entry to its finale
//    (tools/world-pass.mjs, E2E_WORLD=sky E2E_WORLD_NEED=grey, the phone size); pictures in shots-e2e/sky-grey/;
//    its report must show the chains, the tour and the finale done and the two rays in the world among its items
//    (`passProblems`; they are taken on the way, inside their chains - ray 4 after the airship's stand-in took her to
//    the far islet). --no-pass leaves it out. CI plays the same walkthrough as the part "sky-grey" of tools/worlds.mjs.
// 4. For every stretch of the map in --scales (`?scale=`, src/worlds/sky/layout.ts; 1.6 by default), the phone size:
//    - the time on foot of every bridge: she walks it with the key held, turned along the way at every frame, timed in
//      game seconds (docs/worlds/world-5.md: 15-25 s between neighbouring islands, the whole world ≈4 min); next to it,
//      the length of the way over her top speed;
//    - from every target of the route (src/worlds/sky/layout.ts ROUTE), whether the landmark of the next one is seen
//      (a ray from the camera behind her to points of the landmark - seen when the first thing it meets is the landmark
//      and the point is inside the picture) and the draw calls and the triangles there;
//    - the draw at every point of the tour; a picture from every target toward the next one and from every point of
//      the tour; the observatory after the finale (the Star over the dome, the clock going) - finale-*.png;
//    on q2 a point over BUDGET (triangles or draw calls) fails the run.
//    The numbers go to <out>/measures.json and to the log; <out> is shots-e2e/sky-grey by default.
import { execFileSync, spawn } from 'node:child_process';
import { passPrologue } from './shot-prologue.mjs';
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { VIEWPORTS, chromePath, GL_ARGS } from './chrome.mjs';
import { checkDistSize, sizeSummary } from './dist-size.mjs';
import { BUDGET, BUDGET_WARM_S, budgetSettle, liftCamera, lengthOf, overBudget, pathBetween, routeLegs } from './grey-route.mjs';
import { GREY_DIST, serveDir } from './hub-grey.mjs';
import { worldPassProblems } from './world-pass.mjs';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
/** The id of the world (src/worlds/sky/index.ts). */
export const SKY = 'sky';
/** m from the end of a way where she has come: the end of a way is the middle of its zone. */
export const REACHED = 3.5;
/**
 * The kinds of the items the walkthrough of the grey build must have done itself (tools/world-pass.mjs GREY_BUILD), and
 * the secrets (PLAY-07) and the pet (PLAY-09, Pushok), as the Sweet Land's (tools/sweet-grey.mjs). The rays that lie in
 * the world are done on the way, inside their chains (the pass takes them as the chain's step `part`), so they are not
 * in the report's `order`: the report must list PARTS_IN_WORLD of them, and a pass that came to its end has done every
 * item it lists. The cut-scenes too (WORLD-13, src/worlds/sky/story.ts), played frame by frame with taps.
 */
export const PASS_KINDS = ['chain', 'scene', 'flyover', 'secret', 'pet', 'finale'];
/** The Sky Islands' secrets (src/worlds/sky/secrets.ts SKY_SECRETS): the pass must have found each. */
export const SECRETS = ['sky_chest', 'rainbow_slide', 'cloud_shapes', 'dragon_nest'];
/** How many parts of the artifact lie in the world (src/worlds/sky/index.ts RAYS; GREY_BUILD.part). */
export const PARTS_IN_WORLD = 2;
/**
 * The tasks the Sky Islands play in the world ("<chain> <step>", tools/world-pass.mjs `worldTasks`) and the skill each
 * must have recorded once solved (the report's `worldSkills`; the customer's decisions of 2026-11-18): Lazur's cloud
 * bridge `add`; Mertsal's clock - each of its steps in its own skill, the report keeping the last: the hands set by an
 * addition, `add` (the gears' order recorded `pattern` on the way); Veterok's route of the winds none.
 */
export const WORLD_SKILLS = { 'lazur 0': 'add', 'mertsal 0': 'add', 'veterok 0': null };
/** s: the target of the document for the time on foot between neighbouring islands (docs/worlds/world-5.md). */
export const LEG_TARGET = [15, 25];
/** The names of the objects that count as the landmark of a target (src/worlds/sky/scenery.ts, landmarks.ts). */
export const LANDMARK_NAMES = {
  castle: ['landmark-castle'], observatory: ['landmark-observatory', 'clock-hands', 'star-of-time'], dragon: ['landmark-dragon'],
  mills: ['landmark-mills', 'mill-sails'], pier: ['landmark-pier'], far: ['landmark-far'],
};

/** The seasons the islands are made for (src/game/season.ts READY), the summer first. */
export const SKY_SEASONS = ['summer', 'winter', 'spring', 'autumn'];
/** What the winter of the islands must show (src/worlds/sky/winter-look.ts): its pack, and its flowers and grass under the snow. */
export function skyWinterProblems(seen) {
  const out = [];
  if (!(seen.snow > 0)) out.push(`no material under the snow (${seen.snow})`);
  if (!seen.pack) out.push('no "winter-pack" in the scene');
  for (const n of seen.shown) out.push(`"${n}" shows in the winter`);
  return out;
}
/** What the spring of the islands must show (src/worlds/sky/spring-look.ts): its pack, and its pebbles hidden. */
export function skySpringProblems(seen) {
  const out = [];
  if (!seen.springPack) out.push('no "spring-pack" in the scene');
  if (seen.stones) out.push('"sky-stones" shows in the spring');
  return out;
}
/** What the autumn of the islands must show (src/worlds/sky/autumn-look.ts): its pack, and its flowers faded. */
export function skyAutumnProblems(seen) {
  const out = [];
  if (!seen.autumnPack) out.push('no "autumn-pack" in the scene');
  if (seen.shown.includes('sky-flowers')) out.push('"sky-flowers" shows in the autumn');
  return out;
}

/** The arguments: { scales, q, pass, measure, season, out } or { error }. */
export function readArgs(argv) {
  const o = { scales: [1.6], q: 2, pass: true, measure: true, budget: false, built: false, season: 'summer', out: join(root, 'shots-e2e', 'sky-grey') };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--no-pass') o.pass = false;
    // the CI job "budget" (tools/grey-route.mjs budgetSettle): the draw of the points, nothing else
    else if (a === '--budget') { o.budget = true; o.pass = false; }
    // the grey build made already (the part "budget" of tools/worlds.mjs builds it once for the four worlds)
    else if (a === '--built') o.built = true;
    else if (a === '--no-measure') o.measure = false;
    // the season the measurements are of (WORLD-31: the islands' winter hides their flowers and grass and lays its pack
    // in their place - the budget holds in each; tools/worlds.mjs BUDGET_SEASONS)
    else if (a === '--season') {
      const v = argv[++i];
      if (!SKY_SEASONS.includes(v)) return { error: `--season takes ${SKY_SEASONS.join(' or ')}` };
      o.season = v;
    }
    else if (a === '--scales') {
      const v = (argv[++i] ?? '').split(',').map(Number);
      if (!v.length || v.some((x) => !(x >= 0.5 && x <= 3))) return { error: '--scales takes numbers 0.5-3, e.g. 1,1.6' };
      o.scales = v;
    } else if (a === '--q') {
      const v = Number(argv[++i]);
      if (![0, 1, 2].includes(v)) return { error: '--q takes 0, 1 or 2' };
      o.q = v;
    } else if (a === '--out') { const v = argv[++i]; if (!v) return { error: '--out needs a folder' }; o.out = resolve(v); }
    else return { error: `unknown argument "${a}"` };
  }
  return o;
}

/**
 * The limit of the islands' walkthrough in tools/worlds.mjs, ms: the Sweet Land's (tools/sweet-grey.mjs PASS_TIMEOUT_MS),
 * a world of as many chains and as long ways. Inside the job's 30 minutes with its setup (.github/workflows/ci.yml
 * "worlds", tools/ci-pieces.test.mjs).
 * 26 minutes since 2026-12-04, as the Sweet Land's: the most the job "worlds" of pages.yml holds with its setup (30
 * minutes, 4 kept for npm ci and the build). The parts were over 60 % of their 20 already (the runner, CI
 * 47204979411: forest 12.7, sea 12.3, sky 13.6 min) and the three deliberate mistakes of every task (LEARN-10) add
 * 0.2-1 min on a Mac (8:45 -> 8:59, 8:54 -> 9:23, 9:45 -> 10:45, forest / sea / sky): about 15 min of 26, 58 % on the runner now.
 * 35 minutes since 2026-12-04 evening (the lead: a walkthrough on the slowest runner, 1.65 times its longest seen,
 * within 80 % of its limit - tools/ci-pieces.mjs PASS_SECONDS, WORLDS_SHARE): the grey build's 1006 s (the published one's, tools/sky-pass.mjs, 894 s), some 27.7 min on the slowest, 79 % of 35; the part's limit (40) holds it
 * with the part's start. Since 2026-12-06 by the fast runner's shortest of 20 gates times 1.65 (the longest seen ran on
 * a slow runner already): the grey build's 802 s, some 22.1 min on the slowest, 63 % of 35 (the published one's 774 s,
 * 61 %; the longest seen 1014 and 1088 s).
 */
export const PASS_TIMEOUT_MS = 35 * 60000;

/** The limit of the islands' walkthrough: E2E_RUN_TIMEOUT_MS when it is set (a run asks its own), PASS_TIMEOUT_MS else. */
export function passTimeoutMs(env) {
  return env.E2E_RUN_TIMEOUT_MS ? Number(env.E2E_RUN_TIMEOUT_MS) : PASS_TIMEOUT_MS;
}

/**
 * The environment of the walkthrough of the Sky Islands by its description (tools/shot.mjs): `base` and the file of its report.
 * Its late steps (tools/sky-pass.mjs LATE_STEPS: the easel, the potion, the ask, the wings, the letter, the time of day,
 * the place to sit, the rounds) are left to the part "sky-late", as the part "sky" leaves them (2026-12-13: this part came
 * to 33-35.1 min of its 35 in the gates of f6312ed7 and a3c2060b, 9.1 of them those steps; the grey build differs from the
 * published one by «Заповідник» in the registry only, the islands' code is one).
 */
export function passEnv(base, out) {
  return { ...base, E2E_WORLD: SKY, E2E_WORLD_NEED: 'grey', E2E_WORLD_OUT: out, E2E_ONLY: '', E2E_MUTE: '0', E2E_WORLD_ONLY: '', E2E_WORLD_SKIP: 'late' };
}

/**
 * What is wrong with the report of the walkthrough (`report`: the parsed E2E_WORLD_OUT, null - none): [] when it came to
 * its end, online, every kind done, the two rays in the description, the four secrets found, every task of the world
 * played there and recorded as it must be.
 */
export function passProblems(report, size = 'mobile') {
  // the cloud bridge, the clock and the winds are played in the world (WORLD-25, 24, 23): the pass must have met them there
  const out = worldPassProblems(report, { world: SKY, kinds: PASS_KINDS, parts: PARTS_IN_WORLD, secrets: SECRETS, skills: WORLD_SKILLS }, size);
  // its late steps are the part "sky-late"'s (passEnv): none of them played here, or it costs their time twice
  if (report && report.skipped !== 'late') out.push('the walkthrough did not leave its late steps to the part "sky-late" (E2E_WORLD_SKIP=late)');
  if (report?.late?.length) out.push(`the walkthrough played the late steps ${report.late.join(', ')}: they are the part "sky-late"'s`);
  return out;
}

/** The time of the route from the legs walked: the route walks some ways twice, so it sums over the route, not the legs. */
export function routeSeconds(route, legs) {
  return route.slice(1).reduce((n, b, i) => {
    const l = legs.find((x) => (x.from === route[i] && x.to === b) || (x.to === route[i] && x.from === b));
    return n + (l ? l.walked : 0);
  }, 0);
}

async function main() {
  const args = readArgs(process.argv.slice(2));
  if (args.error) { console.error(`[grey] ${args.error}\nUsage: node tools/sky-grey.mjs [--scales 1.6] [--q 2] [--no-pass] [--no-measure] [--budget] [--built] [--season summer|winter|spring|autumn] [--out <dir>]`); process.exit(2); }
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
    const shots = join('shots-e2e', 'sky-grey');
    mkdirSync(join(root, shots), { recursive: true });
    const out = join(root, shots, 'pass-mobile.json');
    rmSync(out, { force: true });
    const code = await new Promise((r) => spawn(process.execPath, [join(root, 'tools/shot.mjs'), url, shots, 'mobile'], { cwd: root, stdio: 'inherit', env: passEnv(process.env, out) }).on('exit', r));
    const wrong = code === 0 ? passProblems(existsSync(out) ? JSON.parse(readFileSync(out, 'utf8')) : null) : [];
    console.log(`[grey] the walkthrough of the Sky Islands by its description (phone): ${code !== 0 ? `FAILED (code ${code})` : wrong.length ? `FAILED - ${wrong.join('; ')}` : 'ok, to its finale'}`);
    if (code !== 0 || wrong.length) failed = true;
  }
  // ---- 4. the measurements ----
  if (!args.measure) { server.close(); process.exit(failed ? 1 : 0); }
  mkdirSync(args.out, { recursive: true });
  const { chromium } = await import('playwright-core');
  const gl = process.env.E2E_GL === 'swiftshader' ? GL_ARGS.swiftshader : GL_ARGS.gl;
  const browser = await chromium.launch({ executablePath: chromePath(), headless: true, args: [...gl, '--ignore-gpu-blocklist', '--mute-audio'] });
  const all = [];
  try {
    for (const scale of args.scales) all.push(await measure(browser, url, scale, args.out, args.q, args.budget, args.season));
  } finally { await browser.close(); server.close(); }
  writeFileSync(join(args.out, 'measures.json'), JSON.stringify(all, null, 1));
  if (all.some((m) => m.failed)) failed = true;
  console.log(`[grey] the numbers: ${join(args.out, 'measures.json')}`);
  process.exit(failed ? 1 : 0);
}

/** The measurements of one stretch of the map (see the head of the file). */
async function measure(browser, url, scale, out, q = 2, budget = false, season = 'summer') {
  const ctx = await browser.newContext({ viewport: { ...VIEWPORTS.mobile }, deviceScaleFactor: 1, hasTouch: true, isMobile: true });
  const page = await ctx.newPage();
  page.on('pageerror', (e) => console.error('[grey] pageerror', e.message));
  // the mysterious stars (src/game/mystery-stars.ts): held for the pictures; for --budget a star at every place of the
  // world (the lever `all`, the worst case of their draw call - drawn by her within the world's showR)
  // the season pinned before the load (src/game/season.ts SEASON_KEY): the islands are built in it
  await page.addInitScript(([budget, season]) => { for (const k of ['amw-gift-hold', 'amw-break-hold', budget ? 'amw-mystery-all' : 'amw-mystery-hold']) sessionStorage.setItem(k, '1'); sessionStorage.setItem('amw-season', season); }, [budget, season]);
  await page.goto(`${url}?debug&q=${q}&world=${SKY}&scale=${scale}`, { waitUntil: 'networkidle' });
  await page.waitForSelector('#play', { state: 'visible', timeout: 120000 }); /* clock: page-load */
  await page.click('#play');
  await passPrologue(page);
  await page.waitForFunction(() => { const g = window.__game; if (!g) return false; if (g.story?.active) { g.story.skip(); return false; } if (g.flyoverPlayer?.active) { g.flyoverPlayer.skip(); return false; } return !g.busy; }, null, { timeout: 180000, polling: 300 }); /* clock: ceiling */
  await page.evaluate(() => { for (const s of ['#debug', '#fps', '.debug', '#bubble']) document.querySelectorAll(s).forEach((e) => (e.style.visibility = 'hidden')); });
  const seen = await page.evaluate(() => ({ ...__game.season.state, year: undefined, pack: !!__game.scene.getObjectByName('winter-pack'), autumnPack: !!__game.scene.getObjectByName('autumn-pack'), springPack: !!__game.scene.getObjectByName('spring-pack'), stones: !!__game.scene.getObjectByName('sky-stones')?.visible, shown: ['sky-flowers', 'sky-grass'].filter((n) => __game.scene.getObjectByName(n)?.visible) }));
  if (seen.now !== season) throw new Error(`the islands show the season "${seen.now}", not "${season}"`);
  if (season === 'winter') { const wrong = skyWinterProblems(seen); if (wrong.length) throw new Error(`the winter of the islands: ${wrong.join('; ')}`); }
  if (season === 'spring') { const wrong = skySpringProblems(seen); if (wrong.length) throw new Error(`the spring of the islands: ${wrong.join('; ')}`); }
  if (season === 'autumn') { const wrong = skyAutumnProblems(seen); if (wrong.length) throw new Error(`the autumn of the islands: ${wrong.join('; ')}`); }
  console.log(`[grey]   the season: ${season}${season === 'winter' ? ` (${seen.snow} materials under the snow)` : ''}`);
  const map = await page.evaluate(() => JSON.parse(JSON.stringify(__game.skyMap)));
  if (Math.abs(map.scale - scale) > 1e-9) throw new Error(`the page plays the scale ${map.scale}, not ${scale}`);
  const tag = `x${String(scale).replace('.', '_')}`;
  // the ways are measured over every bridge: the gap of the cloud bridge (WORLD-25) is built first, as once Lazur's
  // chain has built it (before that the way to the dragon island ends at the gap: src/worlds/sky/layout.test.ts)
  if (!(await page.evaluate(() => { __game.skyBridge.build(); return __game.skyBridge.built(); }))) throw new Error('the cloud bridge could not be built by the debug door');
  /** Seconds of game time, waited for frame by frame. */
  const gameSettle = (s) => page.evaluate((s) => new Promise((r) => { const t0 = __game.time; const f = () => (__game.time - t0 >= s ? r() : requestAnimationFrame(f)); f(); }), s);
  // --budget (tools/grey-route.mjs): a few frames, the camera snapped; no pictures
  const settle = budget ? (s) => budgetSettle(page, s) : gameSettle;
  if (budget) await settle(BUDGET_WARM_S);
  await liftCamera(page);
  const shot = budget ? async () => Buffer.alloc(0) : (o) => page.screenshot(o);
  /** She stands at `a`, faced toward `b` (the camera behind her). */
  const stand = (a, b) => page.evaluate(([a, b]) => { __game.teleport(a.x, a.z); const yaw = Math.atan2(-(b.x - a.x), -(b.z - a.z)); __game.cam.yaw = yaw; __game.hero.heading = yaw + Math.PI; }, [a, b]);
  const draw = () => page.evaluate(() => ({ calls: __game.renderer.info.render.calls, tris: __game.renderer.info.render.triangles }));
  const speed = await page.evaluate(() => __game.tuning.speed);

  // the ways on foot
  const legs = [];
  for (const [a, b] of budget ? [] : routeLegs(map.route)) {
    const line = pathBetween(map.paths, map.zones, a, b);
    if (!line) throw new Error(`no path of the map from "${a}" to "${b}"`);
    const len = lengthOf(line);
    await stand(line[0], line[1]); await settle(0.5);
    await page.keyboard.down('KeyW');
    const run = await page.evaluate(([line, REACHED]) => new Promise((done) => {
      const t0 = __game.time, hp = __game.hero.root.position;
      let i = 1, mark = { t: t0, x: hp.x, z: hp.z }, stuck = false;
      const f = () => {
        // stuck: less than half a metre in 3 s of game time (a tower, a tree, a character on the way)
        if (__game.time - mark.t > 3) { stuck = Math.hypot(hp.x - mark.x, hp.z - mark.z) < 0.5; mark = { t: __game.time, x: hp.x, z: hp.z }; }
        while (i < line.length - 1 && Math.hypot(line[i].x - hp.x, line[i].z - hp.z) < 2) i++;
        const p = line[i];
        __game.cam.yaw = Math.atan2(-(p.x - hp.x), -(p.z - hp.z));
        const end = line[line.length - 1], left = Math.hypot(end.x - hp.x, end.z - hp.z);
        if (left < REACHED || stuck || __game.time - t0 > 90) done({ s: __game.time - t0, left, at: { x: +hp.x.toFixed(1), z: +hp.z.toFixed(1) } }); else requestAnimationFrame(f);
      };
      f();
    }), [line, REACHED]);
    await page.keyboard.up('KeyW');
    legs.push({ from: a, to: b, metres: +len.toFixed(1), byLength: +(len / speed).toFixed(1), walked: +run.s.toFixed(1), reached: run.left < REACHED, stopped: run.left < REACHED ? null : run.at });
    console.log(`[grey]   ${a} -> ${b}: ${run.left < REACHED ? `${run.s.toFixed(1)} s` : `stopped at ${run.at.x}, ${run.at.z}, ${run.left.toFixed(1)} m short`}`);
  }
  // from every target: the next landmark seen, the draw, a picture
  const views = [];
  for (let i = 0; i < map.route.length - 1; i++) {
    const a = map.route[i], b = map.route[i + 1];
    if (views.some((v) => v.from === a && v.to === b)) continue;
    const line = pathBetween(map.paths, map.zones, a, b);
    await stand(map.zones[a], line[1]); await settle(1.2);
    const seen = await page.evaluate(([names, lm, zone]) => {
      const { THREE, scene, camera } = __game;
      const named = (o, name) => { for (let x = o; x; x = x.parent) if (x.name === name) return true; return false; };
      const skip = (o) => { for (let x = o; x; x = x.parent) if (x === __game.hero.root || x === __game.cat.root) return true; return false; };
      const targets = scene.children.filter((o) => o.visible && !skip(o));
      const ray = new THREE.Raycaster(), from = camera.position.clone();
      ray.camera = camera;      // a sprite in the scene (a star's label) reads the camera of the ray
      let hits = 0;
      const met = [];
      const nameOf = (o) => { for (let x = o; x; x = x.parent) if (x.name) return x.name; return o.type; };
      // points up the whole landmark (a near tall one shows its body, not its top), and the middle of the zone at the height of a roof
      const tops = [1, 0.75, 0.5, 0.3].map((k) => new THREE.Vector3(lm.x, (lm.base ?? __game.skyMap.ground(lm.x, lm.z)) + lm.top * k, lm.z));
      tops.push(new THREE.Vector3(zone.x, __game.skyMap.ground(zone.x, zone.z) + 3.3, zone.z));
      for (const p of tops) {
        const dir = p.clone().sub(from); const far = dir.length(); dir.normalize();
        ray.set(from, dir); ray.far = far + 8;
        const first = ray.intersectObjects(targets, true).find((h) => (h.object.isMesh || h.object.isInstancedMesh) && h.object.material?.visible !== false && !skip(h.object));
        // a point of the landmark counts only inside the picture: one past its edge is not seen however clear the way
        const ndc = p.clone().project(camera), inside = Math.abs(ndc.x) <= 1 && Math.abs(ndc.y) <= 1 && ndc.z < 1;
        if (first && inside && names.some((n) => named(first.object, n))) hits++;
        met.push(!inside ? 'off the picture' : first ? `${nameOf(first.object)}@${first.distance.toFixed(0)}` : 'nothing');
      }
      const f = scene.fog, d = from.distanceTo(tops[0]);
      const fog = f ? +Math.min(1, Math.max(0, (d - f.near) / (f.far - f.near))).toFixed(2) : 0;
      return { hits, of: tops.length, metres: +d.toFixed(0), met, fog };
    }, [LANDMARK_NAMES[b], map.landmarks[b], map.zones[b]]);
    const d = await draw();
    await shot({ path: join(out, `${tag}-from-${a}-to-${b}.png`) });
    views.push({ from: a, to: b, seen: seen.hits > 0, rays: `${seen.hits}/${seen.of}`, metres: seen.metres, met: seen.met, fog: seen.fog, ...d });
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
    await shot({ path: join(out, `${tag}-tour-${i + 1}.png`) });
  }
  await page.evaluate(() => { __game.flyoverPlayer.hold(null); __game.flyoverPlayer.skip(); });
  // the airship's flight (WORLD-05): timed in game time without a tap (20-40 s, docs/worlds/world-5.md), the frame
  // measured at a quarter, a half and three quarters of it, a picture at the half; it lands at the far islet
  const flight = { seconds: 0, plan: 0, draws: [] };
  flight.plan = await page.evaluate(() => { window.__flight = null; void __game.skyShip.fly(true).then((t) => { window.__flight = t; }); return __game.skyShip.flySeconds; });
  for (const k of [0.25, 0.5, 0.75]) {
    // --budget: the ship put at the point of its way (src/worlds/sky/ship.ts seek), not flown there in game time
    if (budget) { await page.evaluate((k) => __game.skyShip.seek(k), k); await settle(1.2); } else await settle(flight.plan * 0.25);
    flight.draws.push({ at: k, ...(await draw()) });
    if (k === 0.5) await shot({ path: join(out, `${tag}-flight.png`) });
  }
  if (budget) await page.evaluate(() => __game.skyShip.seek(1));
  await page.waitForFunction(() => window.__flight !== null, null, { timeout: 180000, polling: 200 }); /* clock: ceiling */
  flight.seconds = +(await page.evaluate(() => window.__flight)).toFixed(1);
  flight.far = await page.evaluate(() => __game.skyShip.far());
  // the observatory after the finale: the world's part of the save marked final in memory (never stored: the page is
  // closed after it) - the Star over the dome, the clock going; from 22 m before its shrine and from the castle
  const finale = [];
  await page.evaluate((id) => { __game.save.worlds[id].final = true; }, SKY);
  const before = { x: map.zones.observatory.x, z: map.zones.observatory.z + 22 };
  for (const [name, from, to] of [['observatory', before, map.landmarks.observatory], ['castle', map.zones.castle, map.landmarks.observatory]]) {
    await stand(from, to); await settle(1.5);
    finale.push({ at: name, ...(await draw()) });
    await shot({ path: join(out, `${tag}-finale-${name}.png`) });
  }
  // Pip, his grandpa and the airship on the castle island (WORLD-27, WORLD-28; a visit of PLAY-44 the same): the grandpa
  // met, the map not whole, in memory only (the page is closed after it) - the world entered again to build them; the
  // heaviest views of the tour, across the island and back. Chirika's chain done and her letter carried (PLAY-51,
  // src/worlds/sky/letter.ts): the mailboxes, and the post of pictures at the crossing while she is on the castle island
  const withPip = [];
  await page.evaluate((id) => { __game.save.worlds[id].quests.chirika = 3; }, SKY);
  // her fullest: the winged shoes, their wings at the heels (src/game/hero-feet.ts) - they must cost no call here
  if (!(await page.evaluate(() => { const W = __game.wardrobe; W.give('all'); return W.wear('winged'); }))) throw new Error('the winged shoes could not be worn');
  await page.evaluate(() => { const p = __game.save.pip; p.met = true; p.grandpa = { ...(p.grandpa ?? {}), met: true }; if (!p.pieces.length) p.pieces = [1]; });
  for (const w of ['hub', SKY]) {
    if ((await page.evaluate((w) => __game.travel(w), w)) !== true) throw new Error(`the change of world to "${w}" was refused`);
    await page.waitForFunction((w) => { const x = __game; if (x.story?.active) x.story.skip?.(); if (x.flyoverPlayer?.active) x.flyoverPlayer.skip();
      return x.world === w && !x.transitioning && !x.story?.active && !x.flyoverPlayer?.active && !x.busy; }, w, { timeout: 180000, polling: 300 }); /* clock: ceiling */
  }
  await page.waitForFunction(() => { const p = __game.pip?.(), gp = __game.grandpa?.(); return p?.shown && gp?.shown && gp.airship; }, null, { timeout: 180000, polling: 300 }); /* clock: ceiling */
  if (!(await page.evaluate(() => __game.letter().carry()))) throw new Error('Chirika\'s letter could not be carried by the debug door');
  await page.evaluate(() => { __game.skyBridge.build(); for (const s of ['#debug', '#fps', '.debug', '#bubble']) document.querySelectorAll(s).forEach((e) => (e.style.visibility = 'hidden')); });
  for (const [a, b] of [['mills', 'castle'], ['castle', 'mills']]) {
    const line = pathBetween(map.paths, map.zones, a, b);
    await stand(map.zones[a], line[1]); await settle(1.2);
    withPip.push({ point: `${a} -> ${b} with Pip, his grandpa, the airship and the letter`, ...(await draw()) });
    await shot({ path: join(out, `${tag}-pip-from-${a}-to-${b}.png`) });
  }
  // the ledge by the pier (PLAY-62, src/worlds/sky/ledge-play.ts): Veterets' chain done - its cloud thinned from the edge,
  // the flag seen; shown, the sail spread on the airship - the pier's view to the castle with it
  const ledgePts = [];
  await page.evaluate((id) => { __game.save.worlds[id].quests.veterok = __game.npcs.find((n) => n.def.id === 'veterok').def.steps.length; }, SKY);
  const ledge = await page.evaluate(() => { const e = __game.episodes.find((x) => x.id === 'ledge'); return { meet: e.meet, look: e.look }; });
  await stand(ledge.meet, ledge.look); await settle(2.6);
  if (!(await page.evaluate(() => __game.episodes.find((x) => x.id === 'ledge').state().open))) throw new Error(`the ledge did not open: ${JSON.stringify(await page.evaluate(() => __game.episodes.find((x) => x.id === 'ledge').state()))}`);
  ledgePts.push({ point: 'the ledge open', ...(await draw()) });
  await shot({ path: join(out, `${tag}-ledge-open.png`) });
  await page.evaluate(() => __game.episodes.find((x) => x.id === 'ledge').showNow());
  await settle(1.6);
  await stand(map.zones.pier, map.landmarks.castle); await settle(1.2);
  ledgePts.push({ point: 'pier -> castle with the sail', ...(await draw()) });
  await shot({ path: join(out, `${tag}-ledge-sail.png`) });
  await ctx.close();
  const total = { metres: +legs.reduce((n, l) => n + l.metres, 0).toFixed(0), byLength: +legs.reduce((n, l) => n + l.byLength, 0).toFixed(0), walked: +legs.reduce((n, l) => n + l.walked, 0).toFixed(0) };
  const routeTime = routeSeconds(map.route, legs);
  const points4 = [...views.map((v) => ({ at: `${v.from} -> ${v.to}`, calls: v.calls, tris: v.tris })), ...tour.map((t) => ({ at: `tour ${t.point}`, calls: t.calls, tris: t.tris }))];
  const heaviest = [...points4].sort((x, y) => y.tris - x.tris)[0], mostCalls = [...points4].sort((x, y) => y.calls - x.calls)[0];
  console.log(`[grey] scale ${scale}: top speed ${speed} m/s`);
  for (const l of legs) {
    const inTarget = l.walked >= LEG_TARGET[0] && l.walked <= LEG_TARGET[1];
    console.log(`[grey]   ${l.from} -> ${l.to}: ${l.metres} m, ${l.walked} s on foot (${l.byLength} s by its length)${inTarget ? '' : ` - outside ${LEG_TARGET[0]}-${LEG_TARGET[1]} s`}${l.reached ? '' : ` - NOT REACHED, stopped at ${l.stopped.x}, ${l.stopped.z}`}`);
  }
  console.log(`[grey]   the route ${map.route.join(' -> ')}: ${routeTime.toFixed(0)} s on foot; the ways once: ${total.metres} m, ${total.walked} s`);
  console.log(`[grey]   the airship's flight: ${flight.seconds} s (planned ${flight.plan.toFixed(1)}, 20-40)${flight.far ? ', landed at the far islet' : ', NOT landed'}; the frame on the way: ${flight.draws.map((d) => `${d.calls}/${Math.round(d.tris / 1000)}k`).join(', ')}`);
  for (const v of views) console.log(`[grey]   from ${v.from} the landmark of ${v.to} (${v.metres} m): ${v.seen ? 'seen' : `NOT seen - the rays meet ${v.met.join(', ')}`} (${v.rays} rays, the haze ${Math.round(v.fog * 100)} %), ${v.calls} calls, ${Math.round(v.tris / 1000)}k`);
  console.log(`[grey]   the tour: ${tour.map((t) => `${t.calls}/${Math.round(t.tris / 1000)}k`).join(', ')}; the most triangles: ${heaviest.at}, ${heaviest.calls} calls, ${Math.round(heaviest.tris / 1000)}k; the most calls: ${mostCalls.at}, ${mostCalls.calls}`);
  console.log(`[grey]   after the finale: ${finale.map((f) => `${f.at} ${f.calls}/${Math.round(f.tris / 1000)}k`).join(', ')}`);
  console.log(`[grey]   with Pip, his grandpa, the airship and the letter carried: ${withPip.map((p) => `${p.point.split(' with')[0]} ${p.calls}/${Math.round(p.tris / 1000)}k`).join(', ')}`);
  console.log(`[grey]   the ledge by the pier: ${ledgePts.map((p) => `${p.point} ${p.calls}/${Math.round(p.tris / 1000)}k`).join(', ')}`);
  // the flight's frame counts with the tour's: points of the world seen from above; Pip's with them
  const over = q === 2 ? overBudget(views, [...tour, ...flight.draws.map((d) => ({ ...d, point: `the flight at ${d.at * 100} %` })), ...withPip, ...ledgePts]) : [];
  if (q === 2) console.log(`[grey]   the budget (q2, ${BUDGET.tris / 1000}k triangles, ${BUDGET.calls} calls): ${over.length ? `OVER at ${over.map((p) => `${p.at} (${p.calls} calls, ${Math.round(p.tris / 1000)}k)`).join('; ')}` : 'every point within it'}`);
  const notReached = legs.filter((l) => !l.reached);
  // its time is not measured in --budget (the ship is put along its way)
  const flightOff = !flight.far || (!budget && (flight.seconds < 20 || flight.seconds > 40));
  return { scale, speed, legs, route: map.route, routeSeconds: +routeTime.toFixed(0), total, views, tour, finale, withPip, flight, heaviest, mostCalls, over, failed: over.length > 0 || notReached.length > 0 || flightOff };
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) await main();
