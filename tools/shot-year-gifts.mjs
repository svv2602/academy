// The block "year-gifts" of the walkthrough (WORLD-31, the gifts of the seasons: src/game/build/season-gifts.ts,
// src/game/gifts.ts paySeasonGifts, the card src/game/gift-card.ts): on the plot of «Моя галявина» (?debug&world=glade;
// online only, as the building - the place is a downloaded world). In order:
//   1. three requests done before the gifts came (the stickers of the winter of the first world and of the forest, and
//      of the spring of the first world, in the save on the device, no piece given): loaded, each gift given once; at the
//      first entry to the glade, on a calm screen, a card for each - «Подарунок для галявини!» with its name and its
//      picture (public/build-icons) -, the tap on it shuts it; the glade keeps each told; with them the piece of the
//      reserve a baby saved before the pieces came brings (the seal pup: the floe, src/game/build/reserve-gifts.ts) - its
//      card the same way;
//   2. loaded again: no card;
//   3. the building: the tab «Рік», the families «Зима» and «Весна» (no summer nor autumn: none of theirs given); «Зима»
//      holds all five - the two given with their 1, the three not given dim with no number, a finger on one (the ice
//      lantern) tells the request it is for -; the sled put on an empty cell, its number on the bar 0 after; ✅; the save
//      on the device still holds one sled given.
// The page is taken back to its start screen with the save as the blocks before left it (the plot emptied for the block:
// the block "build" fills it to its most kinds).

export async function yearGiftsBlock(x) {
  const { page, g, gameFor, gameUntil, shot, calm, tapOn, T, touch } = x;
  const fail = (what) => { throw new Error(`year-gifts: ${what}`); };
  const base = page.url(), withPlot = base + (base.includes('?') ? '&' : '?') + 'world=glade';
  const tapAt = async (px, py) => { if (touch) await page.touchscreen.tap(px, py); else await page.mouse.click(px, py); }; /* clock: input-event */
  const center = (sel) => g((s) => { const e = document.querySelector(s); if (!e) return null; const r = e.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; }, sel);
  const cardUp = () => !!document.querySelector('#trade:not(.hidden) #seasonGiftCard');
  const open = async () => {
    await page.goto(withPlot); await page.waitForSelector('#play', { state: 'visible', timeout: T(90000) }); /* clock: page-load */
    await g(() => { __game.ach.hold(); __game.gifts.wait(1); });
    await g(() => { const s = document.createElement('style'); s.textContent = '#tuneBtn, #tune { display: none !important; }'; document.head.append(s); });
    await tapOn('#play');
    if (!(await gameUntil(() => !__game.busy && !!__game.build?.state().origin && __game.build.state().inScene, null, 60))) fail('the plot did not come');
    return (await g(() => __game.build.state())).origin;
  };
  // away from the plot's button «Будувати» (an action button holds a card back) and from the wicket
  const calmSpot = (o) => g((o) => { __game.teleport(o.x + 7, o.z + 8); }, o);
  let saved0 = null;
  try {
    // 1. the stickers of two requests of the winter, done before the gifts came
    // in the save the game holds: the page writes it over the device's on its way out (pagehide, src/game/start.ts);
    // the plot emptied - the block "build" filled it to MAX_KINDS kinds (../src/game/build/grid.ts), a new kind is refused
    saved0 = await g(() => JSON.stringify(__game.save));
    await g(() => {
      const s = __game.save;
      if (s.worlds?.glade) { delete s.worlds.glade.build; delete s.worlds.glade.beds; }
      s.year = { ...(s.year ?? {}), stickers: { ...(s.year?.stickers ?? {}), 'fairy:winter': true, 'forest:winter': true, 'fairy:spring': true } };
      if (s.parts) { delete s.parts.snowman; delete s.parts.sled; delete s.parts.pysanka; delete s.parts.floe; }
      s.worlds.reserve = { quests: {}, final: false, starsTaken: [], flags: {}, pos: null, ...(s.worlds.reserve ?? {}), rescued: ['seal'] };
      if (s.worlds?.glade?.flags) for (const k of Object.keys(s.worlds.glade.flags)) if (k.startsWith('gift_told_')) delete s.worlds.glade.flags[k];
      localStorage.setItem('amw-save', JSON.stringify(s));
    });
    let o = await open();
    const given = await g(() => ({ snowman: __game.save.parts?.snowman ?? 0, sled: __game.save.parts?.sled ?? 0, pysanka: __game.save.parts?.pysanka ?? 0, floe: __game.save.parts?.floe ?? 0, other: (__game.save.parts?.icelamp ?? 0) + (__game.save.parts?.cactus ?? 0) }));
    if (given.snowman !== 1 || given.sled !== 1 || given.pysanka !== 1 || given.floe !== 1 || given.other !== 0) fail(`loaded, the gifts given: ${JSON.stringify(given)} - the snowman, the sled, the pysanka and the floe once each, nothing else`);
    await calmSpot(o); await calm();
    await g(() => __game.gifts.release());
    const shown = [];
    for (let i = 0; i < 4; i++) {
      if (!(await gameUntil(cardUp, null, 30))) fail(`card ${i + 1} of the gifts of the seasons did not come in 30 s of game time: ${JSON.stringify(await g(() => __game.gifts.state()))}`);
      const card = await g(() => ({ gift: document.querySelector('#seasonGiftCard [data-gift]')?.dataset.gift, text: document.querySelector('#seasonGiftCard')?.textContent ?? '',
        src: document.querySelector('#seasonGiftCard [data-gift] .ic img')?.getAttribute('src') ?? null }));
      if (!card.text.includes('Подарунок для галявини')) fail(`the card of a gift says "${card.text}"`);
      // its picture, not an emoji the phone's font draws its own way
      if (!card.src?.endsWith(`build-icons/${card.gift}.webp`)) fail(`the card of ${card.gift} shows no picture of it: ${card.src}`);
      if (!(await gameUntil(() => { const i = document.querySelector('#seasonGiftCard [data-gift] .ic img'); return !!i && i.complete && i.naturalWidth > 0; }, null, 10))) fail(`the picture of ${card.gift} on its card did not load`);
      shown.push(card.gift);
      await shot(`year-gift-${card.gift}`);
      await tapOn('#season_gift_0');
      await gameFor(() => !document.querySelector('#trade:not(.hidden) #seasonGiftCard'), null, 5).catch(() => fail(`the card of ${card.gift} did not go at its tap`));
    }
    if (shown.slice().sort().join(' ') !== 'floe pysanka sled snowman') fail(`the cards showed ${shown.join(', ')}, the snowman, the sled, the pysanka and the floe expected`);
    const told = await g(() => ({ flags: Object.keys(__game.save.worlds.glade?.flags ?? {}).filter((k) => k.startsWith('gift_told_')).sort(), left: __game.gifts.state().season }));
    if (told.flags.join(' ') !== 'gift_told_floe gift_told_pysanka gift_told_sled gift_told_snowman' || told.left.length) fail(`after the cards: ${JSON.stringify(told)}`);

    // 2. loaded again: no card
    o = await open();
    await calmSpot(o); await calm();
    await g(() => __game.gifts.release());
    if (await gameUntil(cardUp, null, 8)) fail('loaded again, a card of a gift of the winter came again');

    // 3. the tab «Рік» on the bar of the building: the sled by a finger onto a cell
    await g((o) => { __game.teleport(o.x, o.z + 5.5); }, o); await calm();
    if (!(await gameUntil(() => { const b = document.getElementById('btnAct'); return !!b && !b.classList.contains('hidden'); }, null, 10))) fail('no action button «Будувати» by the plot');
    const hammer = await center('#btnAct');
    await tapAt(hammer.x, hammer.y);
    if (!(await gameUntil(() => __game.build.isOpen && __game.busy, null, 10))) fail('«Будувати» did not open the building');
    await calm();
    const tab = await center('#buildBar [data-group="year"]');
    if (!tab) fail(`no tab «Рік» on the bar: ${await g(() => [...document.querySelectorAll('#buildBar .grp')].map((b) => b.textContent).join(', '))}`);
    if ((await g(() => document.querySelector('#buildBar [data-group="year"]').textContent)) !== 'Рік') fail('the tab of the gifts of the seasons is not «Рік»');
    await tapAt(tab.x, tab.y);
    const fam = await g(() => [...document.querySelectorAll('#buildBar [data-family]')].map((b) => `${b.dataset.family}:${b.dataset.kinds}`));
    // a family a season she has a gift of: the winter's five, the spring's five (the pysanka given), no summer nor autumn
    const famOf = (f) => fam.find((x) => x.startsWith(`${f}:`))?.slice(f.length + 1).split(' ').sort().join(' ');
    if (fam.length !== 2 || famOf('winter') !== 'birdtable icelamp sled snowman sugarflake' || famOf('spring') !== 'lollyflowers pond pysanka snowdrops starlinghouse') fail(`the families of «Рік»: ${fam.join(', ')} - «Зима» and «Весна» with their five gifts each expected`);
    if ((await g(() => document.querySelector('#buildBar [data-family="spring"]')?.title)) !== 'Весна') fail('the family of the spring is not titled «Весна»');
    const famAt = await center('#buildBar [data-family="winter"]');
    await tapAt(famAt.x, famAt.y);
    const sled = await center('#buildSwatch [data-kind="sled"]');
    if (!sled) fail('the sled is not in the row of «Зима»');
    // every gift of the winter in the row: the two given with their 1, the three not given yet dim with no number
    const row = await g(() => [...document.querySelectorAll('#buildSwatch [data-kind]')].map((b) => ({ kind: b.dataset.kind, n: b.querySelector('.n')?.textContent ?? null, dim: b.classList.contains('none') })));
    const rowWrong = row.filter((r) => (['sled', 'snowman'].includes(r.kind) ? r.n !== '1' || r.dim : r.n !== null || !r.dim));
    if (row.length !== 5 || rowWrong.length) fail(`the row of «Зима»: ${JSON.stringify(row)} - the sled and the snowman with 1, the other three dim with no number`);
    await shot('year-gifts-row');
    // a finger on one not given: the note says the request it comes for, and it is not chosen
    const lamp = await center('#buildSwatch [data-kind="icelamp"]');
    await tapAt(lamp.x, lamp.y);
    const hinted = await g(() => ({ note: document.querySelector('#buildNote:not(.hidden)')?.textContent ?? '', row: !!document.querySelector('#buildSwatch:not(.hidden) [data-kind="icelamp"]') }));
    if (!hinted.note.includes('Вогники під кригою') || !hinted.row) fail(`a finger on the ice lantern not given: ${JSON.stringify(hinted)} - the note of its request, the row still open`);
    await shot('year-gifts-hint');
    await tapAt(sled.x, sled.y);
    // an empty cell (the blocks before built on the plot) that a finger reaches - no row of the bar, button or side
    // over it -, the nearest to the middle of the view
    const before = await g(() => __game.build.state().cols);
    const view = await g(() => ({ w: innerWidth, h: innerHeight }));
    const reach = await g((list) => list.filter((q) => { const e = document.elementFromPoint(q.sx, q.sy); return !!e && !e.closest('#buildSwatch, #buildBar, #buildSide, button, .hud, #hud'); }), (await g(() => __game.build.cells())).filter((q) => before[q.x + q.z * 8]?.length === 0));
    const cell = reach.sort((a, b) => Math.hypot(a.sx - view.w / 2, a.sy - view.h / 2) - Math.hypot(b.sx - view.w / 2, b.sy - view.h / 2))[0];
    if (!cell) fail('no empty cell of the plot in reach of a finger');
    await tapAt(cell.sx, cell.sy);
    const built = await g(() => __game.build.state());
    if (!built.cols[cell.x + cell.z * 8].includes('sled')) fail(`the sled was not put by a tap on the empty cell ${cell.x},${cell.z}: ${JSON.stringify(built.cols[cell.x + cell.z * 8])}`);
    const left = await g(() => { const b = document.querySelector('#buildBar [data-family="winter"]'); return { kind: b?.dataset.kind, n: b?.querySelector('.n')?.textContent ?? null, none: !!b?.classList.contains('none') }; });
    if (left.kind !== 'sled' || left.n !== '0' || !left.none) fail(`the sled put, its button says ${JSON.stringify(left)} - 0 left and dim expected`);
    await shot('year-gifts-put');
    const done = await center('#buildSide .end');
    await tapAt(done.x, done.y);
    if (!(await gameUntil(() => !__game.build.isOpen && !__game.busy, null, 10))) fail('✅ did not close the building');
    const stored = await g(() => { const s = JSON.parse(localStorage.getItem('amw-save') || '{}'); return { sled: s.parts?.sled ?? 0, snowman: s.parts?.snowman ?? 0 }; });
    if (stored.sled !== 1 || stored.snowman !== 1) fail(`the save on the device after the sled put: ${JSON.stringify(stored)} - one of each given`);
    console.log(`year-gifts: three requests done before (two of the winter, one of the spring): the snowman, the sled and the pysanka given once each, their cards (${shown.join(', ')}) with their pictures at the first entry to the glade, none after a reload; the tab «Рік», the families «Зима» and «Весна» with five each, «Зима» - the three not given dim, a finger on the ice lantern tells its request -, the sled put by a finger, 0 left, still one given in the save`);
  } finally {
    // the save as the blocks before left it, put back in the game's own (its way out writes it to the device)
    if (saved0) await g((t) => { const s = __game.save; for (const k of Object.keys(s)) delete s[k]; Object.assign(s, JSON.parse(t)); localStorage.setItem('amw-save', t); }, saved0);
    await page.goto(base); await page.waitForSelector('#play', { state: 'visible', timeout: T(90000) }); /* clock: page-load */
  }
}
