// The block "vushko" of the walkthrough (Вушко, the rabbit of «Моя галявина» and of the game's book; src/worlds/glade/vushko.ts,
// vushko-rules.ts; the customer's «ок, делаем так» of 2026-12-21). On the place itself (?debug&world=glade; online only, as
// the building - the place is a downloaded world), from the save of the piece with the rabbit among the guests and no story
// begun. In order:
//   1. the visit begins the story: the first step stored with today's day, the rabbit at the wicket's burdock, the cat's
//      word of it asked; she comes near - he sinks into the burdock (only his ears above it), a tap on him does not make him
//      glad; she goes off - he comes up;
//   2. a later day by the lever (`__game.vushko.nextDay()`, one visit of the next day): the second step, by the plot; the
//      same visit again gives no step; a tap by a finger on him - his hop of joy and the heart over him;
//   3. the next day: the third step - the glowing tracks and his gift under the burdock by his place; a later day before
//      the gift is taken gives no step; «Взяти» by a finger - three carrots in the store, the tracks gone;
//   4. the next day: the fourth - his burrow, he lives by it; a later day gives no step more; a reload of the page keeps it;
//   5. his asks (./ask-rules.ts of the glade; the card and the count - src/game/job-offer.ts): the card with him and the carrot
//      in the place of the nameless order, his ask said, «Так!» - a count of his ask, solved - the picture over him; fed -
//      the first thing by the burrow, the picture gone; no card more that day; the next day by the lever - the path ×3:
//      an old piece taken up takes the mark down, two new ones do not do, the third does once the building is closed: he
//      runs to it, the cat's word, the second thing; a reload keeps both.
// The save is taken whole before and given back whole after; the page is left at its start screen.

export async function vushkoBlock(x) {
  const { page, g, gameUntil, shot, calm, tapOn, T, touch } = x;
  const fail = (what) => { throw new Error(`vushko: ${what}`); };
  const base = page.url(), withPlot = base + (base.includes('?') ? '&' : '?') + 'world=glade';
  const tapAt = async (px, py) => { if (touch) await page.touchscreen.tap(px, py); else await page.mouse.click(px, py); }; /* clock: input-event */
  const center = (sel) => g((s) => { const e = document.querySelector(s); if (!e) return null; const r = e.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; }, sel);
  const label = () => g(() => { const b = document.getElementById('btnAct'); return b && !b.classList.contains('hidden') && getComputedStyle(b).display !== 'none' ? b.textContent.trim() : null; });
  const enter = async () => {
    await page.goto(withPlot); await page.waitForSelector('#play', { state: 'visible', timeout: T(90000) }); /* clock: page-load */
    await g(() => { __game.ach.hold(); });
    await g(() => { const s = document.createElement('style'); s.textContent = '#tuneBtn, #tune { display: none !important; }'; document.head.append(s); });
    await tapOn('#play');
    if (!(await gameUntil(() => !__game.busy && __game.world === 'glade' && !!__game.vushko && !!__game.build?.state().inScene, null, 60))) fail('the place did not come');
  };
  const state = () => g(() => __game.vushko.state());
  const rabbit = () => g(() => __game.guests.list().find((v) => v.id === 'rabbit') ?? null);
  const asked = (key) => g((k) => (__game.waiting ?? []).includes(k) || !!__game.save.worlds.glade.flags?.[`said_${k}`] || (window.__starts?.[k] ?? 0) > 0, key);
  const atHome = (r) => !!r && Math.hypot(r.at[0] - r.home[0], r.at[1] - r.home[1]) < 1.4;
  /** The rabbit's place on the screen (his body), from the game's camera. */
  const onScreen = () => g(() => {
    const v = __game.guests.list().find((x) => x.id === 'rabbit'), p = new __game.THREE.Vector3(v.at[0], 0.3, v.at[1]).project(__game.camera);
    return { x: (p.x * 0.5 + 0.5) * innerWidth, y: (-p.y * 0.5 + 0.5) * innerHeight };
  });
  const told = [];
  const saved0 = await g(() => localStorage.getItem('amw-save'));
  try {
    // the rabbit among the guests, no story begun (a player whose carrot brought him before this version)
    // (in the game's save and on the device both: leaving the page writes the game's over the device's)
    await g(() => {
      const fix = (s) => { const w = (s.worlds ??= {}).glade ??= { quests: {}, final: false, starsTaken: [], flags: {}, pos: null }; w.guests = ['rabbit']; delete w.vushko; delete w.crops; };
      fix(__game.save);
      const s = JSON.parse(localStorage.getItem('amw-save') || '{}'); fix(s); localStorage.setItem('amw-save', JSON.stringify(s));
    });
    await enter();
    // 1. the first step: at the wicket's burdock, shy
    let st = await state();
    if (st.step !== 1 || !st.day || !st.burdock) fail(`the visit did not begin the story at the wicket: ${JSON.stringify(st)}`);
    if ((await g(() => JSON.parse(localStorage.getItem('amw-save')).worlds.glade.vushko?.step)) !== 1) fail('the first step is not stored');
    let r = await rabbit();
    if (!atHome(r) || Math.hypot(r.home[0] - st.burdock[0], r.home[1] - st.burdock[1]) > 1.5) fail(`the rabbit is not by the wicket's burdock: ${JSON.stringify([r, st])}`);
    if (!(await asked('glade_vushko_1'))) fail('the cat\'s word of the first step was not asked');
    await g(([hx, hz]) => { __game.teleport(hx - 1.6, hz - 1.2); }, r.home);
    if (!(await gameUntil(() => __game.guests.list().find((v) => v.id === 'rabbit').sink > 0.9, null, 10))) fail(`he did not hide with her near: ${JSON.stringify(await rabbit())}`);
    await calm();
    await shot('vushko-shy');
    const joys0 = (await rabbit()).joys;
    const p0 = await onScreen();
    await tapAt(p0.x, p0.y);
    await calm();
    if ((await rabbit()).joys !== joys0) fail('a tap made the hiding rabbit glad');
    await g(([hx, hz]) => { __game.teleport(hx - 8, hz - 6); }, r.home);
    if (!(await gameUntil(() => __game.guests.list().find((v) => v.id === 'rabbit').sink === 0, null, 20))) fail('he did not come up with her gone');
    told.push('the first step at the wicket\'s burdock: he hides as she comes, a tap does not make him glad, comes up as she goes');
    // 2. a later day: by the plot; the same visit again - no step; a tap by a finger - joy and the heart
    await g(() => { __game.vushko.nextDay(); });
    st = await state(); r = await rabbit();
    if (st.step !== 2 || st.burdock !== null || !atHome(r)) fail(`a later day did not bring him by the plot: ${JSON.stringify([st, r])}`);
    if (!(await asked('glade_vushko_2'))) fail('the cat\'s word of the second step was not asked');
    await enter();
    if ((await state()).step !== 2) fail(`the same day again changed his step: ${JSON.stringify(await state())}`);
    r = await rabbit();
    await g(([hx, hz]) => { __game.teleport(hx - 2.2, hz + 1.6); }, r.home);
    await calm();
    const hearts0 = await g(() => __game.heart.count()), joys1 = (await rabbit()).joys;
    const p1 = await onScreen();
    await tapAt(p1.x, p1.y);
    if (!(await gameUntil((n) => __game.guests.list().find((v) => v.id === 'rabbit').joys > n && __game.heart.shown(), joys1, 5))) fail(`a tap by a finger did not make him glad with a heart: ${JSON.stringify([await rabbit(), await g(() => __game.heart.count())])}`);
    await shot('vushko-heart');
    if ((await g(() => __game.heart.count())) !== hearts0 + 1) fail('no heart over him');
    told.push('a later day: by the plot, the same day again no step; a finger on him - his hop of joy and the heart');
    // 3. the third: the tracks and the gift; no step before it is taken; «Взяти» by a finger
    await g(() => { __game.vushko.nextDay(); });
    st = await state();
    if (st.step !== 3 || !st.tracks || !st.gift || !st.giftAt) fail(`the third step shows no tracks and gift: ${JSON.stringify(st)}`);
    if (!(await asked('glade_vushko_3'))) fail('the cat\'s word of the third step was not asked');
    await g(() => { __game.vushko.nextDay(); });
    if ((await state()).step !== 3) fail('a later day before the gift is taken moved him on');
    await g(([gx, gz]) => { __game.teleport(gx - 0.8, gz + 0.6); }, st.giftAt);
    await calm();
    await shot('vushko-gift');
    if ((await label()) !== 'Взяти') fail(`no «Взяти» at his gift: ${await label()}`);
    const at = await center('#btnAct');
    await tapAt(at.x, at.y);
    if (!(await gameUntil(() => (__game.harvest.crops().carrot ?? 0) === 3 && !__game.vushko.state().gift, null, 10))) fail(`«Взяти» did not put his carrots in the store: ${JSON.stringify([await g(() => __game.harvest.crops()), await state()])}`);
    if ((await state()).tracks) fail('the tracks still glow with the gift taken');
    told.push('the third: the glowing tracks and his gift under the burdock, no step before it is taken; «Взяти» - three carrots');
    // 4. the fourth: his burrow; no step more; kept through a reload
    await g(() => { __game.vushko.nextDay(); });
    st = await state();
    if (st.step !== 4 || !st.burrow) fail(`the fourth step shows no burrow: ${JSON.stringify(st)}`);
    if (!(await asked('glade_vushko_4'))) fail('the cat\'s word of the fourth step was not asked');
    await g(() => { __game.vushko.nextDay(); });
    if ((await state()).step !== 4) fail('a step after the last');
    await enter();
    st = await state(); r = await rabbit();
    if (st.step !== 4 || !st.burrow || !atHome(r)) fail(`after a reload the burrow or the rabbit is not there: ${JSON.stringify([st, r])}`);
    await g(([hx, hz]) => { __game.teleport(hx - 2.4, hz + 1.2); }, r.home);
    await calm();
    await shot('vushko-burrow');
    told.push('the fourth: his burrow by the plot, no step after it, kept through a reload; the cat\'s four words asked');
    // 5. his asks. The orders held under ?debug: let go here, held after; away from the plot no action button holds the card
    const cardUp = () => !!document.querySelector('#trade:not(.hidden) #jobCard');
    const away = async () => { await g(() => { __game.teleport(8, 4); }); await calm(); };
    /** The card of his ask of `kind`, ×n; «Так!», its count solved: the ask hers, the picture over him. */
    const ask = async (kind, n) => {
      await away();
      await g(() => { __game.jobs.wait(1); __game.jobs.release(); });
      if (!(await gameUntil(cardUp, null, 40))) fail(`no card of his ask "${kind}": ${JSON.stringify([await g(() => __game.jobs.state()), await state()])}`);
      const c = await g(() => ({ who: document.querySelector('#jobCard .tr-who').textContent, what: document.querySelector('#jobCard .tr-what-asked')?.textContent ?? null, img: [...document.querySelectorAll('#jobCard .tr-what-asked img')].map((i) => i.getAttribute('src')), ask: __game.jobs.state().ask }));
      if (c.who !== '🐰' || c.ask !== kind || !c.what?.includes(`×${n}`)) fail(`the card is not his ask of ${kind} ×${n}: ${JSON.stringify(c)}`);
      if (!(await gameUntil((k) => window.__started.some((a) => window.__clip(a) === `glade/glade_ask_${k}`), kind, 15))) fail(`the cat did not say "glade_ask_${kind}" with the card`);
      await calm();
      await shot(`vushko-ask-${kind}`);
      await tapOn('#jobYes');
      if (!(await gameUntil((k) => !!document.querySelector(`#task:not(.hidden) .riddle-card[data-riddle^="job_ask_${k}_"]`), kind, 30))) fail(`«Так!» opened no count of "${kind}"`);
      await calm();
      await shot(`vushko-count-${kind}`);
      const solved = await g(() => { const s = __game.jobs.state().solved; __game.cheat(); return s; });
      if (!(await gameUntil((s) => __game.jobs.state().solved === s + 1 && !__game.jobs.state().playing && !__game.inTask && !__game.busy, solved, 40))) fail(`the count of "${kind}" was not solved: ${JSON.stringify(await g(() => __game.jobs.state()))}`);
      // the picture comes with the next frame of the place
      await gameUntil((k) => __game.vushko.state().picture === k, kind, 5);
      const s = await state(), kept = await g(() => JSON.parse(localStorage.getItem('amw-save')).worlds.glade.vushko.ask);
      if (s.ask?.kind !== kind || s.picture !== kind || kept?.on !== true) fail(`its count solved, "${kind}" is not hers with its picture over him: ${JSON.stringify([s, kept])}`);
      return s;
    };
    const near = async () => { const at = (await rabbit()).at; await g(([hx, hz]) => { __game.teleport(hx - 2.4, hz + 1.2); }, at); await calm(); };
    const bare = (await state()).points;
    const seeds0 = await g(() => __game.harvest.seeds().carrot ?? 0);
    st = await ask('carrot', 1);
    if (st.things !== 0) fail(`a thing by the burrow before any ask is done: ${JSON.stringify(st)}`);
    if ((await g(() => __game.harvest.seeds().carrot ?? 0)) !== seeds0) fail('the cat gave a seed though she has carrots');
    await near();
    await shot('vushko-picture');
    await g(() => { __game.guests.feed('rabbit'); });
    if (!(await gameUntil(() => { const s = __game.vushko.state(); return s.asked === 1 && !s.ask && s.picture === null; }, null, 10))) fail(`fed with the carrot he asked for, the ask is not done: ${JSON.stringify(await state())}`);
    st = await state();
    if (st.things !== 1 || st.points <= bare) fail(`no thing by the burrow after the first ask: ${JSON.stringify(st)}, ${bare} points before`);
    // the same day at a new visit: no ask more and no nameless order; a task of her plot may come (its lever `garden.set` is
    // not for here: it sends the guests away, the rabbit with them)
    await enter(); await away();
    await g(() => { __game.jobs.wait(1); __game.jobs.release(); });
    if (await gameUntil(cardUp, null, 6)) {
      const j = await g(() => __game.jobs.state());
      if (j.ask || !(await g(() => window.__started.some((a) => window.__clip(a) === 'glade/glade_garden_offer')))) fail(`a second ask or a nameless order the same day: ${JSON.stringify(j)}`);
      await tapOn('#jobNo');
    }
    // the path: one old piece stands; taken up, the mark goes down with it
    const build = async (what, f, arg) => {
      await g(() => { __game.build.open(); });
      if (!(await gameUntil(() => __game.build.isOpen, null, 20))) fail(`${what}: the building did not open`);
      const did = await g(f, arg);
      await calm();
      const open = await state();
      await g(() => { __game.build.close(); });
      if (!(await gameUntil(() => !__game.build.isOpen && !__game.busy, null, 20))) fail(`${what}: the building did not close`);
      if (did !== true) fail(`${what}: not done by the lever: ${JSON.stringify(did)}`);
      return open;
    };
    const free = await g(() => { const w = 8, c = __game.build.state().cols, out = []; for (let i = 0; i < c.length && out.length < 4; i++) if (!c[i].length) out.push([i % w, Math.floor(i / w)]); return out; });
    if (free.length < 4) fail('no four free cells on the plot');
    await build('an old piece of a path', ([x0, z0]) => __game.build.put(x0, z0, 'path'), free[0]);
    await enter();
    await g(() => { __game.vushko.nextDay(); });
    st = await ask('path', 3);
    if (st.ask.base !== st.ask.have || st.ask.base < 1) fail(`the mark is not what stood: ${JSON.stringify(st.ask)}`);
    const base0 = st.ask.base;
    // a finger's taps are frames apart, and the place looks at the plot each frame: the old piece up in a turn of its own
    await build('the old piece up', (o) => __game.build.erase(...o) !== false, free[0]);
    if ((await state()).ask?.base !== base0 - 1) fail(`the old piece taken up did not take the mark down from ${base0}: ${JSON.stringify(await state())}`);
    await build('two new pieces', ([, a, b]) => __game.build.put(...a, 'path') && __game.build.put(...b, 'path'), free);
    await calm();
    if ((await state()).asked !== 1) fail(`two new pieces did an ask of three: ${JSON.stringify(await state())}`);
    const inBuilding = await build('the third new piece', (c) => __game.build.put(...c, 'path'), free[3]);
    if (inBuilding.asked !== 1) fail('the ask was done with the building open');
    if (!(await gameUntil(() => __game.vushko.state().asked === 2, null, 10))) fail(`three new pieces, the building closed: not done: ${JSON.stringify(await state())}`);
    if (!(await gameUntil(() => { const v = __game.guests.list().find((x) => x.id === 'rabbit'); return Math.hypot(v.at[0] - v.home[0], v.at[1] - v.home[1]) > 1.5; }, null, 20))) fail(`he did not run to the new piece: ${JSON.stringify(await rabbit())}`);
    if (!(await gameUntil(() => window.__started.some((a) => window.__clip(a) === 'glade/glade_ask_done'), null, 40))) fail('the cat did not say "glade_ask_done"');
    await enter();
    st = await state();
    if (st.asked !== 2 || st.things !== 2 || st.ask || st.picture) fail(`after a reload his two things are not by the burrow: ${JSON.stringify(st)}`);
    await near();
    await shot('vushko-things');
    told.push('his asks: the card with him in the place of the order, its count, the picture over him; the carrot fed, the path of three new pieces (an old one taken up lowers the mark) done with the building closed, he runs there; two things by the burrow, kept through a reload');
  } finally {
    await g(() => { __game.jobs.hold(); __game.jobs.wait(null); }).catch(() => {});
    // in the game and on the device both: leaving the page writes the game's over the device's (the gifts of the two counts)
    await g((w) => {
      if (w === null) { localStorage.removeItem('amw-save'); return; }
      const s = __game.save, o = JSON.parse(w);
      for (const k of Object.keys(s)) if (!(k in o)) delete s[k];
      Object.assign(s, o);
      localStorage.setItem('amw-save', w);
    }, saved0).catch(() => {});
    await page.goto(base); await page.waitForSelector('#play', { state: 'visible', timeout: T(90000) }); /* clock: page-load */
  }
  console.log(`vushko: ${told.join('; ')}`);
}
