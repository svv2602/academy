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
//   4. the next day: the fourth - his burrow, he lives by it; a later day gives no step more; a reload of the page keeps it.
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
  } finally {
    await g((s) => { if (s === null) localStorage.removeItem('amw-save'); else localStorage.setItem('amw-save', s); }, saved0).catch(() => {});
    await page.goto(base); await page.waitForSelector('#play', { state: 'visible', timeout: T(90000) }); /* clock: page-load */
  }
  console.log(`vushko: ${told.join('; ')}`);
}
