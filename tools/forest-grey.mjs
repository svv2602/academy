// The grey build of the forest (WORLD-12): its walkthrough and its measurements.
//
//   node tools/forest-grey.mjs [--scales 1.6] [--q 2] [--no-pass] [--no-way] [--no-measure] [--out <dir>]   (the chosen stretch is 1.6)
//   --q: the quality the measurements are made in (`?q=`, 0-2; 2 by default): a look is measured on q2 and q0
//
// 1. `vite build --mode grey --outDir dist-grey` (the forest is in every build since 2026-11-24; the grey one adds the
//    sea and the Sweet Land, src/worlds/index.ts). The build must fit the size budget (tools/dist-size.mjs): the
//    forest's own files (models/forest/…, from worlds-data/forest/ - tools/assets.mjs, vite.config.ts `worldFiles`) count
//    as a next world's, apart from the core.
// 2. dist-grey/ served on E2E_PORT (4183 by default).
// 3. The walkthrough every world shares, by the forest's description, from its entry to its finale (tools/world-pass.mjs,
//    E2E_WORLD=forest E2E_WORLD_NEED=grey, the phone size); pictures in shots-e2e/forest-grey/. --no-pass leaves it out.
//    The page itself must have asked for every file of the forest's own models (models/forest/…): a model the world
//    never loads would only weigh on the download of the world.
// 3b. The way between the hub and the forest (tools/hub-grey.mjs; CI plays it as the part "hub-grey" of tools/worlds.mjs;
//    --no-way leaves it out here), the phone size:
//    - the first world done: in the hub the forest's arch is open, the sea's asleep (src/worlds/hub/portals.ts
//      openArches: an arch wakes once the world before it is done), the cat's sparkles lead to the forest's arch;
//      through it by its action button into the forest, out of the arch of the Great Tree on its central glade
//      (src/worlds/forest/hub-way.ts FROM_HUB), back through that arch to the hub at the forest's arch, facing the tree;
//    - the forest done too: the sea's arch open as well;
//    - in both, the hub's draw calls at the arrival at the fairies' arch, q2: HUB_BUDGET.calls at most (./hub-grey.mjs, TECH-06);
//    - without network, the forest's files never cached (refused to the page from the start): the forest's arch
//      refuses - the game stays in the hub, the frame never closes, the cat says "need_net" (src/main.ts `refuse`).
//    Pictures shots-e2e/forest-grey/way-*.png.
// 4. For every stretch of the map in --scales (`?scale=`, src/worlds/forest/layout.ts), in the phone size:
//    - the time on foot of every path of the map: she runs it with the key held, turned along the path at every frame,
//      timed in game seconds; next to it, the length of the path over her top speed;
//    - from every target of the route (src/worlds/forest/layout.ts ROUTE), whether the landmark of the next one is seen:
//      the camera behind her, turned to it, a ray from the camera to points of the landmark - seen when the first thing
//      the ray meets is the landmark itself;
//    - the draw calls and the triangles at every target, at every point of the tour, by every secret and its find and
//      by the owlet (its heap, flying after her) - the secrets' within BUDGET or the run fails: the heaviest is the one to
//      measure on the S22 (TECH-06);
//    - a picture from every target toward the next one, and from every point of the tour;
//    all of it with the magic of the forest at 1 (WORLD-09, src/worlds/forest/magic.ts): the most it draws. On q2
//    a point over BUDGET (triangles or draw calls) fails the run;
//    - the magic (WORLD-09): from MAGIC_POINT of the tour, the world still, pictures at the magic 0, 0 again, 0.48
//      (three leaves) and 1 - 0 and 1 differ over the whole and over the sky by more than MAGIC_DIFF, and by more than
//      MAGIC_DIFF.same times two pictures of the same magic; else the run fails. Then from MAGIC_NEAR_POINT, over the
//      village, at 0, 0.48 and 1 for the eye alone (magic-near-*.png).
//    The numbers go to <out>/measures.json and to the log; <out> is shots-e2e/forest-grey by default.
import { execFileSync, spawn } from 'node:child_process';
import { passPrologue } from './shot-prologue.mjs';
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';
import { VIEWPORTS, chromePath, GL_ARGS } from './chrome.mjs';
import { checkDistSize, sizeSummary } from './dist-size.mjs';
import { MAGIC_DIFF, pictureDiffs } from './picture-diff.mjs';
import { greyWorldFiles } from './vite-worlds.mjs';
import { GREY_DIST, hubWay, serveDir } from './hub-grey.mjs';
import { BUDGET, BUDGET_WARM_S, budgetSettle, liftCamera, lengthOf, overBudget, pathBetween, routeLegs } from './grey-route.mjs';

// The pure helpers of the routes live in ./grey-route.mjs (no browser in it); the forest's test and tools import them
// from here too.
export { BUDGET, lengthOf, overBudget, pathBetween, routeLegs };

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const DIST = GREY_DIST;
/** m from a secret's middle: where she stands to look at it as she comes. */
const SECRET_LOOK = 7;

/** The arguments: { scales, q, pass, measure, out } or { error }. */
export function readArgs(argv) {
  const o = { scales: [1.6], q: 2, pass: true, way: true, measure: true, budget: false, built: false, season: 'summer', out: join(root, 'shots-e2e', 'forest-grey') };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--no-pass') o.pass = false;
    else if (a === '--no-measure') o.measure = false;
    else if (a === '--no-way') o.way = false;
    else if (a === '--budget') { o.budget = true; o.pass = false; o.way = false; }
    // the grey build made already (the part "budget" of tools/worlds.mjs builds it once for the four worlds)
    else if (a === '--built') o.built = true;
    // the season the measurements are of (WORLD-31 step 4: the forest's winter draws other things - the budget holds in each)
    else if (a === '--season') {
      const v = argv[++i];
      if (!['summer', 'winter'].includes(v)) return { error: '--season takes summer or winter' };
      o.season = v;
    } else if (a === '--scales') {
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
 * m from the end of a path where she has come: the end of a path is the middle of its zone - the Oak's is its trunk
 * (its radius 2.1 m and hers 0.4 keep her 2.5 m away).
 */
export const REACHED = 3.5;

/** The point of the tour (0-based) the pictures of the magic are taken from: over the central glade to the Oak - the sky, the paths and the glades in the frame. */
export const MAGIC_POINT = 0;
/** The magic of the pictures (the third - three leaves given back) and the names of their files. */
export const MAGIC_PICTURES = [[0, 'magic-0'], [0, 'magic-0-again'], [0.48, 'magic-0_48'], [1, 'magic-1']];
/** The point of the tour (0-based) pictured once more at 0, 0.48 and 1 for the eye alone: over the village, its windows and lanterns near. */
export const MAGIC_NEAR_POINT = 2;

async function main() {
  const args = readArgs(process.argv.slice(2));
  if (args.error) { console.error(`[grey] ${args.error}\nUsage: node tools/forest-grey.mjs [--scales 1,1.6] [--q 2] [--no-pass] [--no-way] [--no-measure] [--budget] [--built] [--season summer|winter] [--out <dir>]`); process.exit(2); }
  const port = Number(process.env.E2E_PORT || 4183);
  const dist = join(root, DIST);
  // ---- 1. the grey build ----
  if (args.built && existsSync(join(dist, 'index.html'))) console.log(`[grey] the grey build made already: ${dist}`);
  else {
    rmSync(dist, { recursive: true, force: true });
    execFileSync(process.execPath, [join(root, 'node_modules/vite/bin/vite.js'), 'build', '--mode', 'grey', '--outDir', DIST], { cwd: root, stdio: 'inherit' });
  }
  let failed = false;
  const size = checkDistSize(dist);
  console.log(`[grey] the size of the build: ${sizeSummary(size)}`);
  if (size.problems.length) { console.log(`[grey] over the budget:\n  ${size.problems.join('\n  ')}`); failed = true; }
  // ---- 2. served ----
  const server = await serveDir(dist, port);
  const url = `http://127.0.0.1:${port}/`;
  console.log(`[grey] ${DIST}/ served on ${url}`);
  // ---- 3. the walkthrough ----
  if (args.pass) {
    const shots = join('shots-e2e', 'forest-grey');
    mkdirSync(join(root, shots), { recursive: true });
    const modelsOut = join(root, shots, 'models-requested-mobile.json');
    rmSync(modelsOut, { force: true });
    const env = { ...process.env, E2E_WORLD: 'forest', E2E_WORLD_NEED: 'grey', E2E_WORLD_OUT: join(root, shots, 'pass-mobile.json'), E2E_MODELS_OUT: modelsOut, E2E_ONLY: '', E2E_MUTE: '0' };
    const code = await new Promise((r) => spawn(process.execPath, [join(root, 'tools/shot.mjs'), url, shots, 'mobile'], { cwd: root, stdio: 'inherit', env }).on('exit', r));
    console.log(`[grey] the walkthrough of the forest by its description (phone): ${code === 0 ? 'ok' : `FAILED (code ${code})`}`);
    if (code !== 0) failed = true;
    // every file of the forest's own models asked for by the page in the walkthrough
    const own = Object.keys(greyWorldFiles(['forest'], {}, root)).filter((p) => p.startsWith('models/forest/'));
    const asked = existsSync(modelsOut) ? new Set(JSON.parse(readFileSync(modelsOut, 'utf8'))) : new Set();
    const never = own.filter((p) => !asked.has(p));
    console.log(`[grey] the forest's own models: ${own.length - never.length} of ${own.length} asked for by the page${never.length ? `; never: ${never.join(', ')}` : ''}`);
    if (!own.length || never.length) failed = true;
  }
  const gl = process.env.E2E_GL === 'swiftshader' ? GL_ARGS.swiftshader : GL_ARGS.gl;
  const launch = () => chromium.launch({ executablePath: chromePath(), headless: true, args: [...gl, '--ignore-gpu-blocklist', '--mute-audio'] });
  // ---- 3b. the way between the hub and the forest ----
  if (args.way) {
    const b = await launch();
    try {
      const problems = await hubWay(b, url, join(root, 'shots-e2e', 'forest-grey'));
      if (problems.length) { console.log(`[grey] the way between the hub and the forest: FAILED\n  ${problems.join('\n  ')}`); failed = true; }
    } finally { await b.close(); }
  }
  // ---- 4. the measurements ----
  if (!args.measure) { server.close(); process.exit(failed ? 1 : 0); }
  mkdirSync(args.out, { recursive: true });
  const browser = await launch();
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
  // the season pinned before the load (src/game/season.ts SEASON_KEY): the forest is built in it
  await page.addInitScript(([budget, season]) => { for (const k of ['amw-gift-hold', 'amw-break-hold', budget ? 'amw-mystery-all' : 'amw-mystery-hold']) sessionStorage.setItem(k, '1'); sessionStorage.setItem('amw-season', season); }, [budget, season]);
  await page.goto(`${url}?debug&q=${q}&world=forest&scale=${scale}`, { waitUntil: 'networkidle' });
  await page.waitForSelector('#play', { state: 'visible', timeout: 120000 });
  await page.click('#play');
  await passPrologue(page);
  await page.waitForFunction(() => { const g = window.__game; if (!g) return false; if (g.story?.active) { g.story.skip(); return false; } if (g.flyoverPlayer?.active) { g.flyoverPlayer.skip(); return false; } return !g.busy; }, null, { timeout: 180000, polling: 300 });
  await page.evaluate(() => { for (const s of ['#debug', '#fps', '.debug', '#bubble']) document.querySelectorAll(s).forEach((e) => (e.style.visibility = 'hidden')); });
  const map = await page.evaluate(() => JSON.parse(JSON.stringify(__game.forestMap)));
  const shown = await page.evaluate(() => __game.season?.state?.now ?? null);
  if (shown !== season) throw new Error(`the forest shows the season "${shown}", not "${season}"`);
  console.log(`[grey]   the season: ${season}`);
  // all the magic: the most the forest draws (the rays, the butterflies, every firefly) - the frame to measure
  await page.evaluate(() => __game.setMagic(1));
  if (Math.abs(map.scale - scale) > 1e-9) throw new Error(`the page plays the scale ${map.scale}, not ${scale}`);
  const tag = `x${String(scale).replace('.', '_')}`;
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

  // the paths on foot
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
        // stuck: less than half a metre in 3 s of game time (a trunk, a character, a house on the way)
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
    // she stands where a child stands in the zone: on the central glade not in the middle - the arch of the Great Tree
    // stands there and filled the frame - but where she comes out of it (forestMap.arrival)
    await stand(a === 'center' ? map.arrival : map.zones[a], line[1]); await settle(1.2);
    const seen = await page.evaluate(([b, lm]) => {
      const { THREE, scene, camera } = __game;
      const named = (o, name) => { for (let x = o; x; x = x.parent) if (x.name === name) return true; return false; };
      // what counts as the landmark of the target: the village is its tower and its red caps
      const names = { center: ['landmark-center'], oak: ['landmark-oak'], village: ['landmark-village', 'house-caps'], owl: ['landmark-owl'], maze: ['landmark-maze'], stream: ['landmark-ash'], grove: ['landmark-grove', 'crowns-grove'], ash: ['landmark-ash'] }[b];
      const skip = (o) => { for (let x = o; x; x = x.parent) if (x === __game.hero.root || x === __game.cat.root) return true; return false; };
      const targets = scene.children.filter((o) => o.visible && !skip(o));
      const ray = new THREE.Raycaster(), from = camera.position.clone();
      let hits = 0;
      const met = [];
      const nameOf = (o) => { for (let x = o; x; x = x.parent) if (x.name) return x.name; return o.type; };
      const tops = [lm.top, lm.top - 1, lm.top - 2].map((y) => new THREE.Vector3(lm.x, __game.forestMap.ground(lm.x, lm.z) + y, lm.z));
      // and the middle of the zone at the height of a roof (the village's caps, the arches)
      const z = __game.forestMap.zones[b];
      tops.push(new THREE.Vector3(z.x, __game.forestMap.ground(z.x, z.z) + 3.3, z.z));
      for (const p of tops) {
        const dir = p.clone().sub(from); const far = dir.length(); dir.normalize();
        ray.set(from, dir); ray.far = far + 8;
        const first = ray.intersectObjects(targets, true).find((h) => (h.object.isMesh || h.object.isInstancedMesh) && h.object.material?.visible !== false);
        if (first && names.some((n) => named(first.object, n))) hits++;
        met.push(first ? `${nameOf(first.object)}@${first.distance.toFixed(0)}` : 'nothing');
      }
      return { hits, of: tops.length, metres: +from.distanceTo(tops[0]).toFixed(0), met };
    }, [b, map.landmarks[b]]);
    const d = await draw();
    await shot({ path: join(out, `${tag}-from-${a}-to-${b}.png`) });
    views.push({ from: a, to: b, seen: seen.hits > 0, rays: `${seen.hits}/${seen.of}`, metres: seen.metres, met: seen.met, ...d });
  }
  // the tour
  const tour = [];
  const points = await page.evaluate(() => __game.flyoverPoints.length);
  await page.evaluate(() => __game.flyover());
  await page.waitForFunction(() => __game.flyoverPlayer.active, null, { timeout: 10000 });
  for (let i = 0; i < points; i++) {
    await page.evaluate((i) => __game.flyoverPlayer.hold(i), i);
    await settle(0.4);
    tour.push({ point: i + 1, ...(await draw()) });
    await shot({ path: join(out, `${tag}-tour-${i + 1}.png`) });
  }
  let magic = { skipped: true, ok: true };
  if (!budget) {
    // the magic: the camera on its point, the world still (no game time: the fireflies and the butterflies stand), so two
    // pictures of the same magic differ by nothing that lives in the frame
    await page.evaluate((i) => __game.flyoverPlayer.hold(i), MAGIC_POINT);
    await settle(0.6);
    const frames = () => page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(() => requestAnimationFrame(r)))));
    const pics = [];
    await page.evaluate(() => __game.still(true));
    try {
      for (const [m, name] of MAGIC_PICTURES) {
        await page.evaluate((m) => __game.setMagic(m), m);
        await frames();
        pics.push((await shot({ path: join(out, `${tag}-${name}.png`) })).toString('base64'));
      }
      await page.evaluate((i) => __game.flyoverPlayer.hold(i), MAGIC_NEAR_POINT);
      await page.evaluate(() => __game.still(false));
      await settle(0.6);
      await page.evaluate(() => __game.still(true));
      for (const m of [0, 0.48, 1]) {
        await page.evaluate((m) => __game.setMagic(m), m);
        await frames();
        await shot({ path: join(out, `${tag}-magic-near-${String(m).replace('.', '_')}.png`) });
      }
    } finally { await page.evaluate(() => { __game.still(false); __game.setMagic(null); }); }
    const [all, sky, same, half] = await pictureDiffs(page, pics, [[0, 3, 1], [0, 3, 0.2], [0, 1, 1], [0, 2, 1]]);
    magic = { point: MAGIC_POINT + 1, all: +all.toFixed(4), sky: +sky.toFixed(4), same: +same.toFixed(4), half: +half.toFixed(4) };
    magic.ok = all > MAGIC_DIFF.all && sky > MAGIC_DIFF.sky && all > same * MAGIC_DIFF.same;
  }
  await page.evaluate(() => { __game.flyoverPlayer.hold(null); __game.flyoverPlayer.skip(); });
  // after the tour and the magic (they are measured in the save as it was): the secrets and the owlet at the magic of 1,
  // the heaviest, as the route
  await page.evaluate(() => __game.setMagic(1));
  // the secrets (src/worlds/forest/secrets.ts): from SECRET_LOOK m away, turned to it as she comes, and at its find -
  // their draw calls and triangles within the budget like every point of the route (TECH-06), a picture of each
  const secrets = [];
  // the door of the room in Shustrik's tree is there once his chain is done: done, so that it is drawn
  await page.evaluate(() => { const q = __game.save.worlds.forest.quests; q.shustrik = __game.npcs.find((n) => n.def.id === 'shustrik').def.steps.length; });
  const sec = await page.evaluate(() => JSON.parse(JSON.stringify({ at: __game.forestSecrets.at, middle: __game.forestSecrets.middle, look: __game.forestSecrets.look, trampoline: __game.forestSecrets.trampoline, hollow: __game.forestSecrets.hollow })));
  for (const id of Object.keys(sec.at)) {
    // the roof's find is up on the house: she is pictured on the trampoline beside it
    const m = sec.middle[id], f = id === 'bounce' ? sec.trampoline : sec.at[id];
    // a find in its very middle (the ring): she comes from the side of the central glade; the roof from the middle of
    // the village (the way to the trampoline round the house is among the trees)
    const far = Math.hypot(f.x - m.x, f.z - m.z) > 0.5 && id !== 'bounce';
    const toward = id === 'bounce' ? map.zones.village : map.zones.center;
    const dx = far ? f.x - m.x : toward.x - m.x, dz = far ? f.z - m.z : toward.z - m.z, d = Math.hypot(dx, dz) || 1;
    // the way she comes: out of its middle through its find, SECRET_LOOK m on
    const from = { x: m.x + (dx / d) * SECRET_LOOK, z: m.z + (dz / d) * SECRET_LOOK };
    // at its find she faces what she finds (the chest), else its middle
    for (const [where, a, b] of [['near', from, m], ['at', f, sec.look[id] ?? m]]) {
      await stand(a, b); await settle(1.2);
      const dr = await draw();
      await shot({ path: join(out, `${tag}-secret-${id}-${where}.png`) });
      secrets.push({ id, where, ...dr });
    }
  }
  // in the room in Shustrik's tree (src/worlds/forest/tree-room.ts): inside its door, turned to its middle - the forest
  // far off, not drawn (the camera's short sight there)
  await stand(sec.hollow.in, sec.hollow.middle); await settle(1.2);
  if (!(await page.evaluate(() => __game.forestSecrets.hollow.inside()))) throw new Error('the room in the tree: she is not in it at its door inside');
  secrets.push({ id: 'hollow', where: 'in', ...(await draw()) });
  await page.screenshot({ path: join(out, `${tag}-secret-hollow-in.png`) });
  // the owlet (PLAY-09): its heap of leaves in the grove, then found and flying after her
  const heap = await page.evaluate(() => __game.forestSecrets.heap);
  await page.evaluate(() => { const q = __game.save.worlds.forest.quests; q.mudrena = __game.npcs.find((n) => n.def.id === 'mudrena').def.steps.length; });
  await stand({ x: heap.x + 3.2, z: heap.z + 1.5 }, heap); await settle(1.2);
  secrets.push({ id: 'owlet', where: 'heap', ...(await draw()) });
  await shot({ path: join(out, `${tag}-owlet-heap.png`) });
  await page.evaluate(() => { const s = __game.save; s.worlds.forest.flags.pet = true; s.pets = [...new Set([...(s.pets ?? []), 'owlet'])]; s.pet = 'owlet'; });
  await settle(0.6);
  await page.keyboard.down('KeyW'); await settle(0.9); await page.keyboard.up('KeyW');
  secrets.push({ id: 'owlet', where: 'flying', ...(await draw()) });
  await shot({ path: join(out, `${tag}-owlet-flying.png`) });
  await settle(1.5);
  await shot({ path: join(out, `${tag}-owlet-standing.png`) });
  // hide-and-seek with the owlet (PLAY-60, src/worlds/forest/owlet-play.ts): a game at each of its places, seen from where
  // a child sees its sign; then the fork of the way to the grove (./fork.ts) with the forest's wonder up, and the way from
  // the maze to the grove with the fork in sight (Mudrena's chain done: the fork is there)
  const owlet = await page.evaluate(() => JSON.parse(JSON.stringify({ places: __game.episodes.find((e) => e.id === 'owlet_hide').places, fork: { at: __game.fork.at, feather: __game.fork.feather } })));
  for (const p of owlet.places) {
    await page.evaluate((id) => __game.episodes.find((e) => e.id === 'owlet_hide').hideAt(id), p.id);
    await stand(p.view, p.mark); await settle(1.6);
    secrets.push({ id: 'owlet hide', where: p.id, ...(await draw()) });
    await shot({ path: join(out, `${tag}-owlet-hide-${p.id}.png`) });
    await stand(map.zones.maze, map.zones.grove); await settle(0.6);
  }
  await stand({ x: owlet.fork.at.x - (owlet.fork.feather.x - owlet.fork.at.x), z: owlet.fork.at.z - (owlet.fork.feather.z - owlet.fork.at.z) }, owlet.fork.feather); await settle(3.2);
  if (!(await page.evaluate(() => __game.fork.state().lantern))) throw new Error(`the fork's wonder did not come: ${JSON.stringify(await page.evaluate(() => __game.fork.state()))}`);
  secrets.push({ id: 'fork', where: 'wonder', ...(await draw()) });
  await shot({ path: join(out, `${tag}-fork-wonder.png`) });
  await stand(map.zones.maze, map.landmarks.grove); await settle(1.2);
  secrets.push({ id: 'fork', where: 'from the maze', ...(await draw()) });
  await shot({ path: join(out, `${tag}-fork-from-maze.png`) });
  if (!budget) {
    // and as a child sees it best: on the light path of the grove, flying beside her, the camera at her side and close
    const grove = map.zones.grove, along = map.zones.ash;
    // the camera turned a quarter and close; she runs sideways to it (the stick to the side): it is seen from the side
    await stand(grove, along); await settle(0.6);
    await page.evaluate(() => { __game.cam.yaw += Math.PI / 2; __game.closeup(3.2); });
    await page.keyboard.down('KeyD'); await settle(1.4);
    await shot({ path: join(out, `${tag}-owlet-side.png`) });
    await page.keyboard.up('KeyD');
    await page.evaluate(() => { __game.closeup(null); });
  }
  console.log(`[grey]   the secrets: ${secrets.map((x) => `${x.id} ${x.where} ${x.calls}/${Math.round(x.tris / 1000)}k`).join(', ')}`);
  await page.evaluate(() => __game.setMagic(null));
  await ctx.close();
  const total = { metres: +legs.reduce((n, l) => n + l.metres, 0).toFixed(0), byLength: +legs.reduce((n, l) => n + l.byLength, 0).toFixed(0), walked: +legs.reduce((n, l) => n + l.walked, 0).toFixed(0) };
  // the route walks some paths twice (there and back): its time is the sum over the route, not over the legs
  const routeTime = map.route.slice(1).reduce((n, b, i) => { const l = legs.find((x) => (x.from === map.route[i] && x.to === b) || (x.to === map.route[i] && x.from === b)); return n + (l?.walked ?? 0); }, 0);
  const heaviest = [...views.map((v) => ({ at: `${v.from} -> ${v.to}`, calls: v.calls, tris: v.tris })), ...tour.map((t) => ({ at: `tour ${t.point}`, calls: t.calls, tris: t.tris })), ...secrets.map((x) => ({ at: `secret ${x.id} ${x.where}`, calls: x.calls, tris: x.tris }))].sort((x, y) => y.tris - x.tris)[0];
  console.log(`[grey] scale ${scale}: top speed ${speed} m/s`);
  for (const l of legs) console.log(`[grey]   ${l.from} -> ${l.to}: ${l.metres} m, ${l.walked} s run (${l.byLength} s by its length)${l.reached ? '' : ` - NOT REACHED, stopped at ${l.stopped.x}, ${l.stopped.z}`}`);
  console.log(`[grey]   the route ${map.route.join(' -> ')}: ${routeTime.toFixed(0)} s run; the paths once: ${total.metres} m, ${total.walked} s`);
  for (const v of views) console.log(`[grey]   from ${v.from} the landmark of ${v.to} (${v.metres} m): ${v.seen ? 'seen' : `NOT seen - the rays meet ${v.met.join(', ')}`} (${v.rays} rays), ${v.calls} calls, ${Math.round(v.tris / 1000)}k`);
  console.log(`[grey]   the tour: ${tour.map((t) => `${t.calls}/${Math.round(t.tris / 1000)}k`).join(', ')}; the heaviest: ${heaviest.at}, ${heaviest.calls} calls, ${Math.round(heaviest.tris / 1000)}k triangles (the magic at 1)`);
  // the budget holds on q2 only: q0 draws less, and is measured for what it saves
  const over = q === 2 ? [...overBudget(views, tour), ...secrets.filter((x) => x.tris > BUDGET.tris || x.calls > BUDGET.calls).map((x) => ({ at: `secret ${x.id} ${x.where}`, calls: x.calls, tris: x.tris }))] : [];
  if (q === 2) console.log(`[grey]   the budget (q2, ${BUDGET.tris / 1000}k triangles, ${BUDGET.calls} calls): ${over.length ? `OVER at ${over.map((p) => `${p.at} (${p.calls} calls, ${Math.round(p.tris / 1000)}k)`).join('; ')}` : 'every point within it'}`);
  if (magic.skipped) console.log('[grey]   the magic: not measured (--budget)');
  else console.log(`[grey]   the magic, point ${magic.point} of the tour: 0 vs 1 differ by ${magic.all} (the sky ${magic.sky}), 0 vs 0.48 by ${magic.half}, two pictures at 0 by ${magic.same}: ${magic.ok ? 'ok' : `FAILED - the threshold is ${MAGIC_DIFF.all} (the sky ${MAGIC_DIFF.sky}) and ${MAGIC_DIFF.same} times the same magic`} (${tag}-magic-0.png, ${tag}-magic-0_48.png, ${tag}-magic-1.png)`);
  return { scale, speed, legs, route: map.route, routeSeconds: +routeTime.toFixed(0), total, views, tour, secrets, heaviest, over, magic, failed: over.length > 0 || !magic.ok };
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) await main();
