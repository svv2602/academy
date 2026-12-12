// The final chapter at the Tree (WORLD-06; src/worlds/hub/final.ts, final-play.ts): the acceptance of its card - from a
// save of four artifacts and an almost done fifth to the free play after the chapter - in the published build, played
// by the part "tree-final" of tools/worlds.mjs (and alone: node tools/tree-final.mjs <url>).
//
//   1. the whole way: the Sky Islands with every chain, ray and secret done - the finale at the shrine (its button), its
//      cut-scene, the arch to the Great Tree; in the hub the chapter: the light of the Star, the residents of the five
//      worlds out of their arches (all 25 with their models, none a figure), the Tree in bloom, the thanks of the five
//      worlds, the walk home - its lines in their order; the draw calls of its frame with them all on the glade (a
//      line, for the claim: the hub's own 80 are not its limit); then the free play: the controls back, the five arches
//      open, the mark and the flag of the bloom kept, the achievement «Дерево розквітло» earned and its card closed;
//      the Queen's gift of the amulet «Колесо року» right after it (WORLD-31 step 3), the save keeping it;
//      after a reload - no chapter, the Tree still in bloom, no one on the glade.
//   2. a world's files not to be had: the save of five artifacts (the customer's), the forest's files refused - its
//      residents come as their figures, the others with their models, the chapter goes to its end.
// A page error or an error or warning of the console fails it (but the refused files' own failures in part 2). On a
// slow runner (`slow`) the chapter runs its walks and waits at once (`__game.final.quick`): its lines are said whole.
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { finalAlmost, finalDue, seenPrologue } from './e2e-saves.mjs';
import { hubNow, hubSettled } from './world-pass.mjs';
import { VIEWPORTS } from './chrome.mjs';
import { preloadWatch } from './preload-unused.mjs';

/** The lines of the chapter in their order (src/worlds/hub/final-play.ts). */
export const CHAPTER_LINES = ['hub_sky_home', 'hub_final_gather', 'hub_final_bloom', 'hub_queen_thanks', 'hub_mudrena_thanks', 'hub_bulk_thanks',
  'hub_tyanuchka_thanks', 'hub_lazur_thanks', 'hub_final_free'];
/** The residents who come (src/worlds/hub/final.ts RESIDENTS). */
export const RESIDENTS_N = 25;

/**
 * Plays both; returns { problems, told } - what is wrong (empty: passed) and what was seen. `browser`: a playwright
 * browser; `url`: the published build served; `shots`: where its pictures go. `phoneOpen` (on the phone, E2E_PHONE):
 * makes a run of tools/phone.mjs for each of the two, in place of a context of `browser` (null then) - the phone's one
 * context, behind the gate, our origin cleared at its start and its end, so the second starts from its own save; it
 * returns { ctx, close } and close() gives the gate's line.
 */
export async function treeFinal(browser, url, shots, { slow = false, phoneOpen = null } = {}) {
  mkdirSync(shots, { recursive: true });
  const problems = [], told = [];
  /** ms of a wait: on the runners' software rendering four times as long. */
  const T = (ms) => (slow ? ms * 4 : ms);
  const open = async (name, save, { refuse = null } = {}) => {
    const phone = phoneOpen ? await phoneOpen() : null;
    const ctx = phone ? phone.ctx : await browser.newContext({ viewport: { ...VIEWPORTS.mobile }, deviceScaleFactor: 1, hasTouch: true, isMobile: true });
    const close = async () => { if (phone) told.push(`${name}: ${await phone.close()}`); else await ctx.close(); };
    await ctx.addInitScript((s) => { if (!localStorage.getItem('amw-save')) localStorage.setItem('amw-save', s); for (const k of ['amw-gift-hold', 'amw-deal-hold', 'amw-break-hold', 'amw-mystery-hold']) sessionStorage.setItem(k, '1'); }, JSON.stringify(seenPrologue(save)));
    if (refuse) await ctx.route((u) => refuse.test(u.pathname), (r) => r.abort());
    const page = await ctx.newPage();
    // on the phone the page's requests go through its service worker, which the gate keeps out of Playwright's sight
    // (tools/phone.mjs): a route never sees them, and the refused files would come. The page asks the network itself
    // then - what a context of this machine does for the route on its own
    if (phone && refuse) { const s = await phone.sessionOf(page); await s.send('Network.enable'); await s.send('Network.setBypassServiceWorker', { bypass: true }); }
    page.on('pageerror', (e) => problems.push(`${name}: pageerror: ${e.message}`));
    // an unused preload: one line a resource and a document, its repeats counted, and what the page knew of its preloads
    const preloads = preloadWatch(page, problems, `${name}: `);
    page.on('console', (m) => {
      if (m.type() !== 'error' && m.type() !== 'warning') return;
      const where = m.location()?.url ?? '';
      if (refuse && refuse.test(new URL(where || 'http://x/').pathname)) return;
      if (refuse && /Failed to load resource/.test(m.text())) return;
      // the refused world's pet that walks after her (the forest's owlet, a file of its world) stays at home
      if (refuse && /^the pet "\w+" did not load, it stays at home/.test(m.text())) return;
      if (preloads.take(m.text(), `${name}: console ${m.type()}: ${m.text()}`)) return;
      problems.push(`${name}: console ${m.type()}: ${m.text()}`);
    });
    const g = (fn, arg) => page.evaluate(fn, arg);
    const until = (fn, arg, what, ms = 120000) => page.waitForFunction(fn, arg, { timeout: T(ms), polling: 200 }).catch(async () => { /* clock: helper */
      await page.screenshot({ path: join(shots, `stuck-${name.replace(/\W+/g, '-')}.png`) }).catch(() => {});
      throw new Error(`${name}: ${what}: ${JSON.stringify(await g(() => ({ world: __game.world, busy: __game.busy, transitioning: __game.transitioning, line: __game.line, button: document.querySelector('#btnAct')?.classList.contains('hidden') ? null : document.querySelector('#btnAct')?.textContent, at: [+__game.hero.root.position.x.toFixed(1), +__game.hero.root.position.z.toFixed(1)], notice: document.querySelector('#notice:not(.hidden), .notice:not(.hidden)')?.textContent ?? null, final: __game.final?.state?.() ?? null, amulet: { gift: __game.hub?.amulet?.().gift ?? null, why: __game.hub?.amulet?.().freeWhy ?? null, saved: __game.save.amulet ?? null, fanfare: !document.querySelector('#fanfare')?.classList.contains('hidden'), ach: !!__game.ach?.scene } })).catch(() => null))}`);
    });
    // a world's scene and tour are skipped, an achievement's card closed, as the measurements do; on a slow runner the
    // chapter runs at once as soon as it is there
    const settle = (w, quick) => until(([id, q]) => {
      if (__game.story?.active) __game.story.skip();
      if (__game.flyoverPlayer?.active) __game.flyoverPlayer.skip();
      if (!document.querySelector('#fanfare').classList.contains('hidden')) document.querySelector('#fanfareOk')?.click();
      if (q && __game.final?.due?.()) __game.final.quick(true);
      if (q) __game.hub?.amuletQuick?.(true);   // the gift of the amulet after the chapter (src/worlds/hub/amulet-gift.ts): its walks at once
      return __game.world === id && !__game.transitioning;
    }, [w, quick], `not in the world "${w}"`);
    const act = async (x, z, what) => {
      await g(([px, pz]) => { __game.teleport(px, pz); }, [x, z]);
      await until(() => {
        if (__game.story?.active) __game.story.skip();
        if (__game.flyoverPlayer?.active) __game.flyoverPlayer.skip();
        if (!document.querySelector('#fanfare').classList.contains('hidden')) document.querySelector('#fanfareOk')?.click();
        return !document.querySelector('#btnAct').classList.contains('hidden');
      }, null, `no action button ${what}`, 30000);
      await page.locator('#btnAct').dispatchEvent('pointerdown');
    };
    const start = async (world) => {
      await page.goto(`${url}?debug&world=${world}&q=2`);
      await page.locator('#play').waitFor({ state: 'visible', timeout: T(240000) }); /* clock: page-load */
      await page.click('#play');
      await settle(world, slow);
    };
    return { ctx, page, g, until, settle, act, start, close };
  };

  /** The chapter from its start to the free play, checked; returns what was seen. */
  const chapter = async (p, name, { figures }) => {
    const seen = {};
    // the cards of achievements this save brings unshown come first, at the points of "play" (closed as a child would)
    const close = () => { if (!document.querySelector('#fanfare').classList.contains('hidden')) document.querySelector('#fanfareOk')?.click(); };
    await p.until(`(${close})(), __game.final?.state?.() && __game.final.state().phase !== 'due'`, null, 'the chapter did not start once she was free', 180000);
    // all of them on the glade, before the thanks: the picture and the draw calls of the frame
    await p.until(() => ['bloom', 'thanks', 'home', 'done'].includes(__game.final.state().phase), null, 'the residents did not all come out', 180000);
    const out = await p.g(() => __game.final.state());
    // the meter of the quality held through the chapter (src/core/quality.ts sceneHold): no drop under the child's eyes
    if (!out.held) problems.push(`${name}: the meter of the quality is not held as the Tree blooms`);
    const onGlade = out.residents.filter((r) => r.shown).length;
    if (out.phase === 'bloom' && onGlade !== out.residents.length) problems.push(`${name}: ${onGlade} of ${out.residents.length} residents on the glade as the Tree blooms`);
    if (out.residents.length !== RESIDENTS_N) problems.push(`${name}: ${out.residents.length} residents, not ${RESIDENTS_N}`);
    const asFigures = out.residents.filter((r) => r.figure).map((r) => `${r.world}/${r.id}`);
    const wantFigures = out.residents.filter((r) => figures(r.world)).map((r) => `${r.world}/${r.id}`);
    if (JSON.stringify(asFigures) !== JSON.stringify(wantFigures)) problems.push(`${name}: drawn as their figures ${JSON.stringify(asFigures)}, not ${JSON.stringify(wantFigures)}`);
    seen.calls = await p.g(() => __game.renderer.info.render.calls);
    seen.figures = asFigures;
    await p.page.screenshot({ path: join(shots, `${name.replace(/\W+/g, '-')}-gathered.png`) });
    await p.until(() => __game.final.state().phase === 'thanks', null, 'the thanks did not begin', 120000);
    await p.page.screenshot({ path: join(shots, `${name.replace(/\W+/g, '-')}-bloom.png`) });
    // an achievement earned before and waiting for its point may come in at the chapter's end: its card closed
    await p.until(() => {
      if (!document.querySelector('#fanfare').classList.contains('hidden')) document.querySelector('#fanfareOk')?.click();
      return __game.final.state().phase === 'done' && !__game.busy;
    }, null, 'the chapter did not come to its end', 240000);
    const end = await p.g(() => ({ said: __game.final.state().said, left: __game.final.state().residents.filter((r) => r.shown).map((r) => r.id) }));
    if (JSON.stringify(end.said) !== JSON.stringify(CHAPTER_LINES)) problems.push(`${name}: the chapter said ${JSON.stringify(end.said)}, not ${JSON.stringify(CHAPTER_LINES)}`);
    if (end.left.length) problems.push(`${name}: still on the glade after the chapter: ${end.left.join(', ')}`);
    if (await p.g(() => __game.final.state().held)) problems.push(`${name}: the meter of the quality still held after the chapter`);
    // the free play: the mark and the flag kept, the achievement's card shown and closed, the five arches open
    // granted at the chapter's end (its stop point); its card shows at a point - one card a point, so one earned before
    // and still waiting (this save brings some) may take the chapter's own: the next points are called until it is shown
    await p.until(() => 'tree_bloom' in __game.save.achievements, null, 'the achievement «Дерево розквітло» was not granted as the chapter ended', 20000).catch((e) => problems.push(e.message));
    await p.until(() => {
      if (!document.querySelector('#fanfare').classList.contains('hidden')) { document.querySelector('#fanfareOk')?.click(); return false; }
      const shown = (__game.save.achShown ?? []).includes('tree_bloom');
      if (!shown && !__game.busy && !__game.ach.scene) void __game.ach.stop('book');
      return shown && !__game.busy;
    }, null, 'the card of the achievement «Дерево розквітло» was not shown', 120000);
    // the amulet «Колесо року» (WORLD-31 step 3, src/worlds/hub/amulet-gift.ts): the Queen gives it right after the chapter
    // on a slow runner its walks and waits go at once, as the chapter's (`quick`): the part may have begun in another
    // world, whose settle had no hub to tell (red 2026-12-12: at about a frame a second its game time outlasted the wait)
    await p.until((q) => {
      if (!document.querySelector('#fanfare').classList.contains('hidden')) document.querySelector('#fanfareOk')?.click();
      if (q) __game.hub.amuletQuick?.(true);
      const gift = __game.hub.amulet?.().gift;
      return (!gift || gift.phase === 'done') && !__game.busy;
    }, slow, 'the gift of the amulet after the chapter did not end', 180000);
    if (await p.g(() => __game.save.amulet !== true)) problems.push(`${name}: after the chapter the amulet was not given (save.amulet ${await p.g(() => __game.save.amulet ?? null)})`);
    const free = await p.g(() => ({ mark: __game.save.worlds.hub?.marks?.tree?.v ?? null, flag: __game.save.worlds.hub?.flags?.bloomed ?? null, arches: __game.hub.portals().map((a) => a.world), stage: __game.final.stage(), busy: __game.busy }));
    if (free.mark !== 'bloomed' || free.flag !== true) problems.push(`${name}: the hub keeps ${JSON.stringify({ mark: free.mark, flag: free.flag })}, not the mark tree: bloomed and the flag`);
    if (free.arches.some((w) => w === null)) problems.push(`${name}: the arches after the chapter lead to ${JSON.stringify(free.arches)}: not all five open`);
    if (free.stage !== 5) problems.push(`${name}: the Tree's look is ${free.stage}, not the fifth`);
    seen.free = free;
    return seen;
  };

  try {
    // ---- 1. the whole way from the Sky Islands' finale ----
    {
      const name = 'four artifacts and the fifth almost';
      const p = await open(name, finalAlmost());
      await p.start('sky');
      const finale = await p.g(() => __game.items.find((i) => i.kind === 'finale'));
      if (!finale?.at) throw new Error(`${name}: the Sky Islands describe no finale with its place: ${JSON.stringify(finale)}`);
      await p.act(finale.at.x, finale.at.z, 'at the shrine of the finale');
      // its cut-scene (story_star) is skipped as the world's way in is, an achievement's card closed
      await p.until(() => {
        if (__game.story?.active) __game.story.skip();
        if (!document.querySelector('#fanfare').classList.contains('hidden')) document.querySelector('#fanfareOk')?.click();
        return __game.save.worlds.sky.final === true && !__game.busy && !__game.story?.active;
      }, null, 'the finale of the Sky Islands did not end', 240000);
      const { TREE_ARCH } = await import('../src/worlds/sky/layout.ts');
      // its button «До Дерева» (src/worlds/sky/hub-way.ts): pressed once it is that one, again if the world did not change
      for (let tries = 0; ; tries++) {
        await p.act(TREE_ARCH.x, TREE_ARCH.z, 'at the arch to the Great Tree');
        const went = await p.page.waitForFunction(() => __game.world === 'hub' || __game.transitioning, null, { timeout: T(15000), polling: 200 }).then(() => true, () => false); /* clock: helper */
        if (went) break;
        if (tries >= 2) throw new Error(`${name}: the arch to the Great Tree took her nowhere: its button "${await p.g(() => document.querySelector('#btnAct').textContent)}"`);
      }
      await p.settle('hub', slow);
      const seen = await chapter(p, name, { figures: () => false });
      told.push(`${name}: the finale of the Sky Islands, the arch to the Tree, the chapter: ${RESIDENTS_N} residents with their models, ${seen.calls} draw calls with them all on the glade, its ${CHAPTER_LINES.length} lines in their order, the Tree in bloom, the mark and the achievement kept, the five arches open`);
      // after a reload: the Tree in bloom, no chapter, no one on the glade - the page as a child opens it again, with no
      // world in its address: the game opens where she stopped, the hub
      await p.page.goto(`${url}?debug&q=2`);
      await p.page.locator('#play').waitFor({ state: 'visible', timeout: T(240000) }); /* clock: page-load */
      await p.page.click('#play');
      await p.settle('hub', false);
      // settled, not a frame between the scenes of its entry (tools/world-pass.mjs hubSettled)
      await p.until(hubSettled, null, 'the hub did not settle after the reload', 120000).catch(async (e) => { throw new Error(`${e.message}: ${JSON.stringify(await p.g(hubNow))}`); });
      const again = await p.g(() => ({ due: __game.final.due(), state: __game.final.state(), stage: __game.final.stage() }));
      if (again.due || again.state !== null || again.stage !== 5) problems.push(`${name}: after a reload ${JSON.stringify(again)}: not the Tree in bloom with no chapter`);
      await p.page.screenshot({ path: join(shots, 'tree-in-bloom.png') });
      told.push(`${name}: after a reload the Tree in bloom (the fifth look), no chapter`);
      await p.close();
    }
    // ---- 2. the forest's files not to be had: its residents as their figures ----
    {
      const name = 'five artifacts, the forest refused';
      const p = await open(name, finalDue(), { refuse: /\/models\/forest\// });
      await p.start('hub');
      const seen = await chapter(p, name, { figures: (w) => w === 'forest' });
      told.push(`${name}: the forest's ${seen.figures.length} residents as their figures (${seen.figures.join(', ')}), the others with their models, the chapter to its end`);
      await p.close();
    }
  } catch (e) {
    problems.push(e.message);
  }
  return { problems, told };
}

// alone: node tools/tree-final.mjs <url of a served published build> [shots folder]
if (import.meta.url === `file://${process.argv[1]}`) {
  const [url, shots = 'shots-e2e/tree-final'] = process.argv.slice(2);
  if (!url) { console.error('usage: node tools/tree-final.mjs <url> [shots]'); process.exit(2); }
  const { chromium } = await import('playwright-core');
  const { chromePath, GL_ARGS } = await import('./chrome.mjs');
  const browser = await chromium.launch({ executablePath: chromePath(), headless: true, args: [...GL_ARGS[process.env.E2E_GL || 'gl'], '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required', '--mute-audio'] });
  const { problems, told } = await treeFinal(browser, url, shots, { slow: process.env.E2E_GL === 'swiftshader' });
  await browser.close();
  for (const t of told) console.log(`[tree-final] ${t}`);
  for (const p of problems) console.error(`[tree-final] FAIL: ${p}`);
  process.exit(problems.length ? 1 : 0);
}
