// The prologue «Ліра» (src/game/prologue.ts, src/prologue/): the block `prologue` of the walkthrough, the piece of its
// pack. Two contexts of its own (fresh saves, their own service workers), whatever the piece's save:
//  1. a new save (the new heroine, the only one): no name asked; at "Play" the prologue - every frame by taps, in
//     2.5D, its lines from their clips (the storyteller's from his voice, in a world whose table knows him not) - then
//     the introduction of the first world; a reload has no prologue; the book shows it again and its skip button closes
//     it;
//  2. a first launch without network (the pack not here): the game goes on as it is, nothing marked; the network back,
//     the pack comes in the background, and the next launch - a save already played - shows the prologue once:
//     «Пропустити» closes it, and a reload has none.
//  3. a new game begun at home (?morning: a debug launch has its morning only so): "Play" opens the family room with no
//     prologue, marked begun at home; its parts come on her way out - the bridge as she leaves the glade, the Tree as
//     she arrives in the hub (its flyover not shown, marked seen), the arch as she leaves the hub - each by taps, in
//     2.5D; then the introduction of the first world.
// Its time: the frames gone through by taps, not their passes.

/**
 * The prologue «Ліра» at "Play" of a new game (src/game/prologue.ts; the piece prologue plays it whole): waits for it to
 * come or for the game to start without it (its pack not here - offline - or the save saw it), then closes it by its skip
 * button as a tap would. Resolves once nothing of it lies over the game - and the first world's introduction, which then
 * waits for the Crystal, has started (as it did right after the prologue before).
 */
export async function passPrologue(page, T = (ms) => Math.round(ms * Number(process.env.E2E_SLOW || 1))) {
  await closePrologue(page, T);
  // the first world's introduction then waits for the Crystal (src/game/intro-wait.ts; the pieces world1 and prologue
  // play that wait): here its 45 s are over at once, and it comes as it came right after the prologue before
  if (await page.evaluate(() => window.__game?.intro?.waiting === true)) {
    await page.evaluate(() => { __game.intro.seconds = 1e9; });
    await page.waitForFunction(() => !__game.intro.waiting, null, { timeout: T(60000), polling: 200 }) /* clock: page-load */
      .catch(() => { throw new Error('the waiting introduction of the first world did not start when its time was over'); });
  }
}

async function closePrologue(page, T) {
  // a game without the prologue (a stand-in page of the tests) has nothing of it to wait for
  if (!(await page.evaluate(() => !!window.__game?.prologue))) return;
  // a save that saw it never meets it again - but "seen" is also the mark of one just begun: with its pack brought by the
  // start screen (src/game/prologue.ts bringPrologueEarly) "Play" marks it and starts it at once, and that one is
  // closed below. Else the game waits up to PACK_WAIT_MS for its pack after "Play" - "Play" pressed is not yet its
  // answer: it comes, or its pack is absent (no network, a browser saving data), or the wait ran out
  if (await page.evaluate(() => __game.prologue.seen() && __game.prologue.player() === null)) return;
  await page.waitForFunction(() => {
    const t0 = (window.__prologueAsked ??= performance.now());
    if (__game.prologue.player()?.active === true) return true;
    return __game.prologuePack?.state() === 'absent' || performance.now() - t0 > 12000;
  }, null, { timeout: T(60000), polling: 200 }).catch(() => {}); /* clock: page-load */
  await page.evaluate(() => { delete window.__prologueAsked; });
  if (!(await page.evaluate(() => __game.prologue.player()?.active === true))) return;
  await page.waitForFunction(() => { const pl = __game.prologue.player(); return pl === null || (pl.index >= 0 && !pl.fading); }, null, { timeout: T(60000), polling: 200 }); /* clock: page-load */
  if (await page.evaluate(() => __game.prologue.player() !== null)) await page.locator('#storySkip').click(); /* clock: input-event */
  await page.waitForFunction(() => __game.prologue.player() === null, null, { timeout: T(60000), polling: 200 }) /* clock: input-event */
    .catch(() => { throw new Error('the prologue of a new game did not close on its skip button'); });
}

/** ms the game is watched after "Play" for a prologue that must not come. */
const QUIET_MS = 8000;

export async function prologueBlock({ browser, ctxOptions, url, T, errors, mode, useFont, font, own, touch }) {
  const fail = (what) => { throw new Error(`prologue: ${what}`); };
  const q = process.env.Q ? `&q=${process.env.Q}` : '';
  const contexts = [];
  const open = async (name) => {
    const ctx = await browser.newContext(ctxOptions);
    contexts.push(ctx);
    // beside the walkthrough's own page (3-4 fps on the slow runner) a tap or a load takes longer than Playwright's 30 s
    ctx.setDefaultTimeout(T(90000)); /* clock: input-event */
    await useFont(ctx, font);
    await ctx.route((u) => !own(u.href), (route) => route.abort());
    const p = await ctx.newPage();
    const asked = [];
    p.on('request', (r) => asked.push(r.url()));
    // the requests of the page still under way (the heroine's folder is brought in the background after a load)
    const going = new Set();
    p.on('request', (r) => going.add(r));
    for (const ev of ['requestfinished', 'requestfailed']) p.on(ev, (r) => going.delete(r));
    /** Nothing asked for over a whole second: a cut of the network then fails no request under way. */
    const settled = async () => {
      let calm = 0;
      for (const t0 = Date.now(); calm < 4; ) { /* clock: helper */
        if (Date.now() - t0 > T(180000)) fail(`${name}: requests still under way: ${[...going].slice(0, 3).map((r) => r.url()).join(' ')}`); /* clock: helper */
        calm = going.size ? 0 : calm + 1;
        await p.waitForTimeout(250); /* clock: quiet-window */
      }
    };
    p.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') errors.push(`prologue (${name}): ${m.type()}: ${m.text()}`); });
    p.on('pageerror', (e) => errors.push(`prologue (${name}): pageerror: ${e.message}`));
    p.on('requestfailed', (r) => console.log(`prologue (${name}): request failed: ${r.url()} ${r.failure()?.errorText ?? ''}`));
    const until = (fn, arg, what, ms = 60000) => p.waitForFunction(fn, arg, { timeout: T(ms), polling: 200 }).catch(() => fail(`${name}: ${what}`)); /* clock: helper */
    let loads = 0;
    const load = async (more = '') => {
      loads++;
      await p.goto(`${url}?debug${q}${more}`, { waitUntil: 'domcontentloaded', timeout: T(90000) }); /* clock: page-load */
      await p.waitForSelector('#play', { state: 'visible', timeout: T(90000) }).catch(async () => { /* clock: page-load */
        // which load of the part, and what the page is: still loading, held by the service worker, the game's code run
        const at = await p.evaluate(() => ({ ready: document.readyState, sw: !!navigator.serviceWorker?.controller, online: navigator.onLine,
          game: typeof window.__game, play: document.querySelector('#play')?.className ?? null })).catch((e) => String(e));
        fail(`${name}: «Грати» not shown at load ${loads} of the part: ${JSON.stringify(at)}`);
      });
      await p.evaluate(() => { __game.ach.hold(); });
    };
    const play = () => p.click('#play');
    const tap = async () => {
      const vp = p.viewportSize();
      await (touch ? p.touchscreen.tap(vp.width / 2, vp.height / 2) : p.mouse.click(vp.width / 2, vp.height / 2));
    };
    /** No prologue comes: the game watched for QUIET_MS after "Play". */
    const none = async (what) => {
      const t0 = Date.now(); /* clock: log-time */
      while (Date.now() - t0 < T(QUIET_MS)) { /* clock: helper */
        if (await p.evaluate(() => __game.prologue.player() !== null)) fail(`${name}: ${what}: the prologue is shown`);
        await p.waitForTimeout(250); /* clock: quiet-window */
      }
    };
    return { ctx, p, asked, until, load, play, tap, none, settled };
  };
  /** The frame index on screen of the prologue's player, -1 when none. */

  try {
    // ---- 1. a new save ----
    {
      const s = await open('a new save');
      await s.load();
      if (!(await s.p.evaluate(() => document.querySelector('#name').closest('.row').classList.contains('hidden')))) fail('a new save: the name is asked on the start screen');
      // the pack brought before "Play" (as the background download of an earlier launch would have)
      const st = await s.p.evaluate(() => __game.prologuePack.ensure());
      if (st !== 'ready') fail(`a new save: the pack did not come (${st}, ${await s.p.evaluate(() => __game.prologuePack.why())})`);
      await s.play();
      await s.until(() => __game.prologue.player()?.active === true, null, 'no prologue after "Play"');
      const flags = await s.p.evaluate(() => ({ now: __game.save.worlds.fairy?.flags?.story_prologue, stored: JSON.parse(localStorage.getItem('amw-save') || '{}').worlds?.fairy?.flags?.story_prologue, busy: __game.busy }));
      if (flags.now !== true || flags.stored !== true) fail(`a new save: the prologue is not marked seen as it starts: ${JSON.stringify(flags)}`);
      if (!flags.busy) fail('a new save: the heroine is free to walk during the prologue');
      const n = await s.p.evaluate(() => __game.prologue.player().stories[0].shots.length);
      for (let i = 0; i < n; i++) {
        await s.until((i) => { const pl = __game.prologue.player(); return pl && pl.index === i && !pl.fading; }, i, `frame ${i + 1} did not come`, 120000);
        // the line of the frame starts before the tap (it is said from its clip)
        await s.until(() => { const l = __game.prologue.player()?.log.at(-1); return !!l && l.lineAt !== null; }, null, `the line of frame ${i + 1} did not start`, 120000);
        await s.tap();
      }
      await s.until(() => __game.prologue.player() === null, null, 'a tap on the last frame did not end the prologue', 120000);
      const shown = await s.p.evaluate(() => ({ log: __game.prologue.log(), ended: __game.prologue.ended() }));
      const left = [];
      if (shown.log.length !== n) left.push(`${shown.log.length} frames shown, not ${n}`);
      for (const f of shown.log) if (f.mode !== '25d') left.push(`frame ${f.index + 1} (${f.image}) shown ${f.mode === 'none' ? 'without its picture' : 'flat, its depth map did not load'}`);
      if (shown.ended !== 'end') left.push(`it ended by "${shown.ended}", not by the taps`);
      if (left.length) fail(`a new save: ${left.join('; ')}`);
      // then the introduction of the first world waits for the Crystal (src/game/intro-wait.ts): a reload while it waits
      // has no prologue, puts her at the spawn and counts its seconds anew; the first friend's approach starts it
      await s.until(() => __game.intro.waiting && !__game.story.active, null, 'a new save: the introduction does not wait for the Crystal after the prologue');
      await s.p.evaluate(() => { __game.intro.seconds = 30; });
      await s.load();
      await s.play();
      await s.none('a reload while the introduction waits');
      await s.until(() => __game.intro.waiting && !__game.busy, null, 'a reload while the introduction waits: it waits no more', 120000);
      const back = await s.p.evaluate(() => ({ x: __game.hero.root.position.x, z: __game.hero.root.position.z, seconds: __game.intro.seconds, on: __game.story.active }));
      if (Math.hypot(back.x, back.z - 14) > 2 || back.seconds > 15 || back.on) fail(`a reload while the introduction waits: ${JSON.stringify(back)}, not at the spawn with its seconds anew`);
      await s.p.evaluate(() => { const n = __game.npcs.find((x) => x.here); __game.teleport(n.pos.x + 1.4, n.pos.z + 1.4); });
      await s.until(() => __game.story?.active && __game.story.id === 'story_intro', null, 'a new save: the first friend\'s approach did not start the introduction');
      const why = await s.p.evaluate(() => ({ why: __game.intro.why, count: __game.story.count }));
      if (why.why !== 'character' || why.count !== 4) fail(`the first friend's approach: the introduction came by "${why.why}" with ${why.count} frames, not by the friend with 4`);
      // the new heroine's frame of the introduction, from the pack (src/worlds/fairy/story.ts `hers`), in 2.5D
      await s.until(() => __game.story.index === 0 && !__game.story.fading, null, 'a new save: the first frame of the introduction did not come', 120000);
      const first = await s.p.evaluate(() => __game.story.log.at(-1));
      if (first.image !== 'story/prologue/w1_intro_1' || first.mode !== '25d') fail(`a new save: the introduction showed ${first.image} (${first.mode}), not the new heroine's frame of the pack in 2.5D`);
      await s.p.evaluate(() => __game.story.skip());
      // its lines: from their clips, none left to the synthesizer
      const voice = await s.p.evaluate(() => ({ synth: [...new Set(__game.voice.synth)].filter((k) => k.startsWith('prologue_')), dropped: __game.dropped.filter((k) => k.startsWith('prologue_')) }));
      if (voice.synth.length) fail(`its lines left to the synthesizer: ${voice.synth.join(' ')}`);
      if (voice.dropped.length) fail(`its lines turned away: ${voice.dropped.join(' ')}`);
      console.log(`prologue: a new save sees no name to type, then the prologue - ${n} frames by taps, in 2.5D, every line from its clip - then the introduction waits for the Crystal (a reload: at the spawn, its seconds anew), the first friend's approach starts it, 4 frames in hers`);
      // a reload: no prologue; the book has it, its skip button closes it
      await s.load();
      await s.play();
      await s.none('a reload after it was seen');
      const book = await s.p.evaluate(() => __game.prologue.book()?.id ?? null);
      if (book !== 'story_prologue') fail(`the book offers no prologue once seen (${book})`);
      await s.until(() => !__game.busy, null, 'the game did not come to rest after the reload', 120000);
      await s.p.evaluate(() => { __game.prologue.book().play(); });
      await s.until(() => __game.prologue.player()?.active === true && !__game.prologue.player().fading, null, 'the book did not show the prologue');
      await s.p.locator('#storySkip').click(); /* clock: input-event */
      await s.until(() => __game.prologue.player() === null && __game.prologue.ended() === 'skip', null, 'the skip button did not close the prologue of the book', 120000);
      console.log('prologue: a reload has none; the book shows it again, «Пропустити» closes it');
    }

    // part 1's game no longer runs beside part 2's cold page (on swiftshader that page queued behind it: «Грати» not shown in
    // 90 s, CI 48965057368)
    for (const c of contexts.splice(0)) await c.close().catch(() => {});

    // ---- 2. a first launch without network, then a save already played ----
    {
      const s = await open('the first launch without network');
      // the game installed (its service worker holds the core: a launch without network is one of an installed game)
      await s.load();
      await s.p.evaluate(() => navigator.serviceWorker.ready.then(() => true));
      await s.load();
      if (!(await s.p.evaluate(() => !!navigator.serviceWorker.controller))) fail('the first launch without network: the service worker does not hold the page after a reload');
      // with network the start screen brings the pack of a save that has not seen it, before "Play" (src/game/prologue.ts
      // bringPrologueEarly)
      await s.until(() => __game.prologuePack.state() === 'ready', null, 'the start screen did not bring the pack of a save that has not seen it', 120000);
      // the network goes once the page asks for nothing: the background download of her folder, cut halfway, printed
      // «Failed to load resource» (a local swiftshader run, 2026-12-12) - a launch without network asks for none of it
      await s.settled();
      // a first launch without network: the installed game, its pack in no cache - its files taken out of every cache,
      // the network off, the page loaded again: the start screen asks for the pack and is refused at once, asking nothing
      await s.p.evaluate(async () => {
        for (const n of await caches.keys()) {
          const c = await caches.open(n);
          for (const r of await c.keys()) if (/\/(code|voice|story)\/prologue\//.test(new URL(r.url).pathname)) await c.delete(r);
        }
      });
      await s.ctx.setOffline(true);
      await s.load();
      await s.until(() => __game.prologuePack.state() === 'absent', null, 'without network the start screen did not end its ask for the pack');
      const early = await s.p.evaluate(() => __game.prologuePack.why());
      if (early !== 'network') fail(`without network the start screen's ask for the pack ended by "${early}", not "network"`);
      await s.play();
      await s.none('without network, its pack not here');
      const off = await s.p.evaluate(() => ({ seen: __game.prologue.seen(), state: __game.prologuePack.state(), why: __game.prologuePack.why(), played: __game.save.played }));
      if (off.seen) fail('without network the prologue is marked seen though not shown');
      if (off.state === 'ready') fail('without network the pack is here');
      if (!off.played) fail('without network the game did not go on');
      // the introduction of the new save without the pack: the frames of before, not the pack's
      await s.until(() => __game.story?.active && __game.story.id === 'story_intro' && __game.story.index === 0 && !__game.story.fading, null, 'without network: no introduction of the first world', 120000);
      const old = await s.p.evaluate(() => __game.story.log.at(-1));
      if (old.image !== 'story/w1_intro_1' || old.mode !== '25d') fail(`without network, its pack not here: the introduction showed ${old.image} (${old.mode}), not the frame of before in 2.5D`);
      await s.p.evaluate(() => __game.story.skip());
      // the network back: the pack comes in the background
      await s.ctx.setOffline(false);
      await s.until(() => __game.prologuePack.state() === 'ready', null, 'the network back, the pack did not come in the background', 60000);
      console.log(`prologue: a first launch without network goes on without it (the pack ${off.state}, ${off.why}), the introduction in the frames of before; the network back, the pack comes`);
      await s.load();
      await s.play();
      await s.until(() => __game.prologue.player()?.active === true, null, 'a save already played: no prologue at the next launch with the pack here');
      // index 0, not only «not fading»: before the first frame has loaded the player is active with index -1 and fade 1,
      // and a tap then is lost (a local swiftshader run, 2026-12-12)
      await s.until(() => { const pl = __game.prologue.player(); return pl && pl.index === 0 && !pl.fading; }, null, 'the first frame did not come', 120000);
      await s.tap();
      await s.until(() => { const pl = __game.prologue.player(); return pl && pl.index === 1 && !pl.fading; }, null, 'a save already played: a tap did not go on', 120000);
      await s.p.locator('#storySkip').click(); /* clock: input-event */
      await s.until(() => __game.prologue.player() === null, null, '«Пропустити» did not close the prologue', 120000);
      const after = await s.p.evaluate(() => ({ ended: __game.prologue.ended(), seen: __game.prologue.seen(), frames: __game.prologue.log().length, intro: __game.story?.active && __game.story.id === 'story_intro' }));
      if (after.ended !== 'skip' || !after.seen) fail(`«Пропустити»: ${JSON.stringify(after)}`);
      if (after.frames !== 2) fail(`«Пропустити»: ${after.frames} frames shown, not 2`);
      await s.p.waitForTimeout(T(1500)); /* clock: quiet-window */
      if (await s.p.evaluate(() => __game.story?.active && __game.story.id === 'story_intro')) fail('a save already played: the introduction follows the prologue');
      await s.load();
      await s.play();
      await s.none('a reload of a save already played');
      console.log('prologue: the save already played sees it once at the next launch, «Пропустити» closes it, a reload has none');
    }

    for (const c of contexts.splice(0)) await c.close().catch(() => {});

    // ---- 3. a new game begun at home (src/game/prologue.ts startPrologueAtHome, src/game/travel.ts PART_ON_WAY) ----
    {
      const s = await open('a new game begun at home');
      await s.load('&morning');
      const st = await s.p.evaluate(() => __game.prologuePack.ensure());
      if (st !== 'ready') fail(`a new game begun at home: the pack did not come (${st})`);
      await s.play();
      await s.until(() => !document.querySelector('#start') || document.querySelector('#start').classList.contains('hidden'), null, 'the start screen did not close', 90000);
      await s.none('the family room of a new game');
      const home = await s.p.evaluate(() => ({ world: __game.world?.id ?? __game.world, home: __game.prologue.home(), seen: __game.prologue.seen(),
        parts: __game.prologue.parts(), stored: JSON.parse(localStorage.getItem('amw-save') || '{}').worlds?.fairy?.flags?.prologue_home }));
      if (home.world !== 'glade') fail(`a new game begun at home: "Play" opened ${home.world}, not the glade`);
      if (!home.home || !home.seen || home.stored !== true) fail(`a new game begun at home: not marked begun at home: ${JSON.stringify(home)}`);
      if (Object.values(home.parts).some(Boolean)) fail(`a new game begun at home: parts seen before her way: ${JSON.stringify(home.parts)}`);
      /** One part of the prologue, every frame by taps: the frames shown, each in 2.5D. */
      const part = async (which, n) => {
        await s.until(() => __game.prologue.player()?.active === true, null, `the part "${which}" did not come`, 120000);
        for (let i = 0; i < n; i++) {
          await s.until((i) => { const pl = __game.prologue.player(); return pl && pl.index === i && !pl.fading; }, i, `the part "${which}": frame ${i + 1} did not come`, 120000);
          await s.tap();
        }
        await s.until(() => __game.prologue.player() === null, null, `the part "${which}": a tap on its last frame did not end it`, 120000);
        const log = await s.p.evaluate(() => __game.prologue.log());
        const left = [];
        if (log.length !== n) left.push(`${log.length} frames shown, not ${n}`);
        for (const f of log) if (f.mode !== '25d') left.push(`frame ${f.index + 1} (${f.image}) shown ${f.mode}`);
        if (left.length) fail(`the part "${which}": ${left.join('; ')}`);
        const seen = await s.p.evaluate((w) => __game.prologue.parts()[w], which);
        if (!seen) fail(`the part "${which}" is not marked seen`);
      };
      await s.until(() => !__game.busy, null, 'the family room did not come to rest', 120000);
      const toHub = s.p.evaluate(() => __game.travel('hub'));
      await part('bridge', 2);
      if ((await toHub) !== true) fail('the way to the hub after the bridge did not end in the hub');
      await part('tree', 3);
      await s.until(() => !__game.busy, null, 'the hub did not come to rest after the Tree', 120000);
      const tour = await s.p.evaluate(() => ({ on: !!__game.flyoverPlayer?.active, marked: __game.save.worlds.hub?.flags?.toured ?? null }));
      if (tour.on || tour.marked !== true) fail(`the hub after the Tree: its flyover ${JSON.stringify(tour)}, not marked seen without a showing`);
      const toFairy = s.p.evaluate(() => __game.travel('fairy'));
      await part('arch', 2);
      if ((await toFairy) !== true) fail('the way to the first world after the arch did not end in it');
      await s.until(() => __game.intro?.waiting || (__game.story?.active && __game.story.id === 'story_intro'), null, 'a new game begun at home: no introduction of the first world after the arch', 120000);
      const book = await s.p.evaluate(() => __game.prologue.book()?.id ?? null);
      if (book !== 'story_prologue') fail(`a new game begun at home: the book offers no prologue (${book})`);
      console.log('prologue: a new game begun at home opens the family room with no prologue; on her way out the bridge (2 frames), the Tree in the hub (3, its flyover marked seen), the arch (2), each by taps in 2.5D; then the introduction of the first world');
    }
  } finally {
    for (const c of contexts) await c.close().catch(() => {});
  }
  return mode;
}
