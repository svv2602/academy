// The block "seasons" of the walkthrough (WORLD-31, docs/worlds/seasons.md): the winter of the first world and its
// request, played from the pack of the seasons (src/seasons/, brought as the logic pack is - packs.json, the cache
// "packs"). Under ?debug the worlds keep the summer; the season is pinned through the lever `__game.season` and shows
// from the next load. In order:
//   1. the pack brought by the game itself and here (its lines can be said), the summer with no snow;
//   1b. the summer set: the unicorn's wreath of Kupala in the world, solved; it floats on the pond in the summer's pack at once;
//   1c. the spring set: the queen's pysanka in the world, solved; it stands aside in the spring's pack at once;
//   2. winter pinned, the page loaded again: the world in snow (materials took it), the cat's word of the snow said once
//      and kept in the save;
//   3. the fox asks for a snowman (the pack's lines, her own voice): the task in the world opens, a wrong move through the
//      door shows a rung, the rest is solved through the door; three stars, the sticker of the winter kept at once in the
//      page's storage;
//   4. loaded again: the snowman stands by the fox in the pack of the winter (its mesh grows);
//   5. the hub in its winter evening (18:00 pinned, the first world's artifact back): the first star, then the fox and the
//      deer walk round the Tree; both cards of the customs open; the book's «Карта року»: twenty cells, the winter's
//      stickers of the winter and the summer got, the cards pressed show their line;
//   6. the amulet «Колесо року» (step 3): the Tree marked in bloom, the hub entered again - the Queen gives it (the save
//      keeps it), the stones stand at the open arches; the fairies' autumn chosen by its stone - its leaves turned and its pack, a dark stone (if any) refused;
//      the fairies entered in the autumn while the winter is pinned;
//   7. there the deer asks for her leaves (a sort in the leaves look): seen whole, solved through the door, the sticker of
//      the autumn kept and the sorted heaps in the autumn's pack at once; back in the hub the choice is gone.
// The summer is pinned back at the end (from the next load); the save keeps what the block won.

import { blockerProblems } from './world-pass.mjs';

const KEY = 'fairy:winter';   // src/worlds/fairy/index.ts WINTER_KEY

export async function seasonsBlock(x) {
  const { page, g, gameFor, gameUntil, shot, calm, cameraRests, controlsBack, reload, errors, mode, tapOn, closeBook } = x;
  const fail = (what) => { throw new Error(`seasons: ${what}`); };
  const state = () => g(() => __game.season.state);
  const packMesh = () => g(() => __game.scene.getObjectByName('winter-pack')?.geometry.attributes.position.count ?? 0);
  const rest = (what) => gameFor(() => !__game.busy && !__game.inTask && !__game.speaking && !__game.worldTask?.state, null, 60)
    .catch(async () => fail(`${what}: the game did not come to rest: ${JSON.stringify(await g(() => ({ busy: __game.busy, inTask: __game.inTask, speaking: __game.speaking, task: __game.worldTask?.state ?? null })))}`));

  // her season things drawn (src/game/wardrobe.ts wearPlaceSeason, told on entering a place): the parts of her one
  // skinned mesh shown, 50 and up (src/game/hero-season.ts: 50 the helmet, 54 the jacket)
  const SEASON_PARTS = (want) => {
    const m = __game.hero.model.getObjectByProperty('isSkinnedMesh', true), p = m.geometry.getAttribute('_part'), ix = m.geometry.index.array, seen = new Set();
    for (let i = 0; i < ix.length; i++) { const n = Math.round(p.getX(ix[i])); if (n >= 50 && n < 70) seen.add(n); }
    return want === undefined ? [...seen].sort().join(',') : want.every(([n, on]) => seen.has(n) === on);
  };
  const wears = async (want, what) => {
    if (!(await gameUntil(SEASON_PARTS, want, 30))) fail(`${what}: her season things drawn are [${await g(SEASON_PARTS)}]`);
  };

  // 1. the pack, by the game's own download (in the run without network it was brought before the network went off)
  const pack = await g(async () => (window.__game.seasonPack ? [await window.__game.seasonPack.ensure(), window.__game.seasonPack.why()] : ['no __game.seasonPack', null]));
  if (pack[0] !== 'ready') fail(`the pack of the seasons is not here: ${pack[0]}${pack[1] ? ` (${pack[1]})` : ''}`);
  let s = await state();
  if (!s.pack) fail('the pack is ready, but the game does not have its lines (seasonsHere)');
  // the summer of the first world has its own leaves (src/game/season.ts SUMMER_LOOK): its materials take the season's
  // shader as well, so the summer is told by no winter's pack in the scene, not by no material covered
  const winterPack = await g(() => !!window.__game.scene.getObjectByName('winter-pack'));
  if (s.now !== 'summer' || winterPack) fail(`under ?debug the world is to keep the summer: ${JSON.stringify({ ...s, winterPack })}`);

  // 1b. the unicorn's wreath of Kupala (src/worlds/fairy/year-requests.ts): a request comes only in a season the
  // walkthrough set (seasonAsked), so the summer is set and loaded; the piece's save has the fox's chain done only, the
  // unicorn's is finished here (her two steps). The wreath in the world, seen whole, solved through the door; made, it
  // floats on the pond in the summer's pack at once
  await g(() => __game.season.set('summer'));
  await reload('the summer set');
  const summer0 = await g(() => __game.scene.getObjectByName('summer-pack')?.geometry.attributes.position.count ?? 0);
  if (!summer0) fail('no pack of the summer ("summer-pack") once the summer is set');
  if (!(await gameUntil(() => !__game.speaking && !__game.busy, null, 40))) fail('the game kept speaking 40 s after the summer was set');
  await g(() => { __game.save.worlds.fairy.quests.unicorn = 2; });
  await g(() => { const u = __game.npcs.find((n) => n.def.id === 'unicorn'); __game.teleport(u.pos.x + 2, u.pos.z + 2); });
  await g(() => __game.talk('unicorn'));
  await gameFor(() => __game.worldTask?.state?.kind === 'wreath', null, 60)
    .catch(async () => fail(`talking to the unicorn in the summer opened no wreath in 60 s of game time: ${JSON.stringify(await g(() => ({ task: __game.worldTask?.state ?? null, line: __game.line, panel: !document.querySelector('#task').classList.contains('hidden') })))}`));
  await gameFor(() => __game.worldTask.state?.phase === 'input', null, 30).catch(() => {});
  await cameraRests(); await calm(); await shot('season-wreath');
  for (const b of blockerProblems(await g(() => __game.worldTask.blockers?.() ?? null))) errors.push(`seasons: ${mode}: the wreath not seen whole: ${b}`);
  const woven = await g(() => __game.cheat());
  if (woven !== 'world task') fail(`__game.cheat() did "${woven}" for the wreath, not the task in the world`);
  await controlsBack(60, 'the wreath made');
  await rest('the wreath made');
  const wreath = await g(() => ({ pack: __game.scene.getObjectByName('summer-pack')?.geometry.attributes.position.count ?? 0, packs: __game.scene.children.filter((o) => o.name === 'summer-pack').length, sticker: __game.save.year?.stickers?.['fairy:summer'] ?? null }));
  if (wreath.sticker !== true) fail(`the sticker of the fairies' summer after the wreath: ${JSON.stringify(wreath)}`);
  if (!(wreath.pack > summer0) || wreath.packs !== 1) fail(`the wreath made is not in the one pack of the summer at once: ${JSON.stringify(wreath)} (${summer0} vertices before)`);
  // seen from behind her toward the middle: the wreath floats FLOAT_IN in from her shore and FLOAT_TURN round it, beside her (the pond at 15, -19: src/worlds/fairy/layout.ts POND)
  await g(() => { const u = __game.npcs.find((n) => n.def.id === 'unicorn'), dx = 15 - u.pos.x, dz = -19 - u.pos.z, d = Math.hypot(dx, dz); __game.teleport(u.pos.x - (dx / d) * 1.5, u.pos.z - (dz / d) * 1.5); __game.cam.yaw = Math.atan2(-dx, -dz); });
  await cameraRests(); await calm(); await shot('season-wreath-made');

  // 1c. the queen's pysanka (src/worlds/fairy/year-requests.ts): the spring set and loaded; her chain (one step) is
  // finished here. The halves in the world, seen whole, solved through the door; made, the pysanka stands aside of the
  // place of the task in the spring's pack at once
  await g(() => __game.season.set('spring'));
  await reload('the spring set');
  const spring0 = await g(() => __game.scene.getObjectByName('spring-pack')?.geometry.attributes.position.count ?? 0);
  if (!spring0) fail('no pack of the spring ("spring-pack") once the spring is set');
  if (!(await gameUntil(() => !__game.speaking && !__game.busy, null, 40))) fail('the game kept speaking 40 s after the spring was set');
  await g(() => { __game.save.worlds.fairy.quests.queen = 1; });
  // the first world goes in order (src/game/in-order.ts): a chain finished out of turn shows every friend - from the next frame
  if (!(await gameUntil((id) => __game.npcs.find((n) => n.def.id === id).here, 'queen', 5))) fail('the queen is not in the world once her chain is finished');
  await g(() => { const q = __game.npcs.find((n) => n.def.id === 'queen'); __game.teleport(q.pos.x + 2, q.pos.z + 2); });
  await g(() => __game.talk('queen'));
  await gameFor(() => __game.worldTask?.state?.kind === 'half', null, 60)
    .catch(async () => fail(`talking to the queen in the spring opened no pysanka in 60 s of game time: ${JSON.stringify(await g(() => ({ task: __game.worldTask?.state ?? null, line: __game.line, panel: !document.querySelector('#task').classList.contains('hidden') })))}`));
  await gameFor(() => __game.worldTask.state?.phase === 'input', null, 30).catch(() => {});
  await cameraRests(); await calm(); await shot('season-egg');
  for (const b of blockerProblems(await g(() => __game.worldTask.blockers?.() ?? null))) errors.push(`seasons: ${mode}: the pysanka not seen whole: ${b}`);
  const painted = await g(() => __game.cheat());
  if (painted !== 'world task') fail(`__game.cheat() did "${painted}" for the pysanka, not the task in the world`);
  await controlsBack(60, 'the pysanka made');
  await rest('the pysanka made');
  const egg = await g(() => ({ pack: __game.scene.getObjectByName('spring-pack')?.geometry.attributes.position.count ?? 0, packs: __game.scene.children.filter((o) => o.name === 'spring-pack').length, sticker: __game.save.year?.stickers?.['fairy:spring'] ?? null }));
  if (egg.sticker !== true) fail(`the sticker of the fairies' spring after the pysanka: ${JSON.stringify(egg)}`);
  if (!(egg.pack > spring0) || egg.packs !== 1) fail(`the pysanka made is not in the one pack of the spring at once: ${JSON.stringify(egg)} (${spring0} vertices before)`);
  await g(() => { const q = __game.npcs.find((n) => n.def.id === 'queen'), h = q.def.heading; __game.teleport(q.pos.x + Math.sin(h) * 6, q.pos.z + Math.cos(h) * 6); __game.cam.yaw = h; });
  await cameraRests(); await calm(); await shot('season-egg-made');
  const stars0 = await g(() => __game.save.stars);

  // 2. the winter, from the next load
  await g(() => __game.season.set('winter'));
  await reload('the winter pinned');
  s = await state();
  if (s.now !== 'winter' || s.pinned !== 'winter') fail(`after the reload the world shows "${s.now}" (pinned "${s.pinned}"), the winter expected`);
  if (!(s.snow > 0)) fail(`a winter with no snow: ${s.snow} materials took it`);
  if (!s.pack) fail('after the reload the pack of the seasons is not here');
  const plain = await packMesh();
  if (!plain) fail('no pack of the winter (drifts and the sled, "winter-pack") in the scene');
  if (!(await gameUntil((k) => __game.save.year?.said?.[k] === true, KEY, 40))) fail(`the cat's word of the snow (fairy_winter) was not said in 40 s of game time: ${JSON.stringify((await state()).year)}`);
  await rest('the cat\'s word of the snow');
  await cameraRests(); await calm(); await shot('season-winter');
  // with no season things she is in her dress in the winter too; the jacket bought and the helmet taken off in the shop
  // (`wardrobe.off`) are put on - and the helmet left off - at the next entry, the hub's below
  if ((await g(SEASON_PARTS)) !== '') fail(`with no season things bought she wears [${await g(SEASON_PARTS)}] in the winter`);
  await g(() => { __game.wardrobe.give(['season-jacket', 'season-hat']); __game.save.wardrobe = { ...__game.save.wardrobe, off: ['season-hat'] }; });
  // her footprints in the winter's snow (src/game/hero-prints.ts): a run on the spawn meadow leaves them, the feet one
  // after the other; aged by the lever they melt away
  {
    const from = await g(() => { __game.heroPrints.age(1e4); const p = __game.hero.root.position; return { x: p.x, z: p.z, snow: __game.heroPrints.ground(p.x, p.z) }; });
    if (from.snow !== 'snow') errors.push(`seasons: ${mode}: the winter's spawn meadow keeps no print: "${from.snow}"`);
    await page.keyboard.down('KeyW');
    try { await gameUntil((f) => Math.hypot(__game.hero.root.position.x - f.x, __game.hero.root.position.z - f.z) > 4, from, 6); } finally { await page.keyboard.up('KeyW'); }
    const st = await g(() => __game.heroPrints.state());
    const hers = st.prints.filter((p) => p.who === 'hero'), paws = st.prints.filter((p) => p.who === 'cat');
    const sides = hers.map((p) => p.side).join('');
    if (hers.length < 2 || !st.prints.every((p) => p.ground === 'snow') || !st.shown) errors.push(`seasons: ${mode}: a run in the snow left ${hers.length} print(s) (${[...new Set(st.prints.map((p) => p.ground))].join(', ')}), the mesh ${st.shown ? 'shown' : 'hidden'}`);
    if (paws.length < 4) errors.push(`seasons: ${mode}: the cat beside her left ${paws.length} paw print(s) in the snow`);
    await g(() => __game.heroPrints.age(120));
    // the old ones only: the cat still coming up to her may lay a fresh paw after the lever
    const gone = (await g(() => __game.heroPrints.state())).prints.filter((p) => p.age >= 100);
    if (gone.length) errors.push(`seasons: ${mode}: the prints in the snow did not melt in 120 s: ${gone.length} lie`);
    console.log(`seasons: her prints in the snow - ${hers.length}, the feet ${sides}; the cat's paws ${paws.length}; melted away`);
  }

  // 3. the fox's snowman
  await g(() => { const f = __game.npcs.find((n) => n.def.id === 'fox'); __game.teleport(f.pos.x + 2, f.pos.z + 2); });
  await g(() => __game.talk('fox'));
  await gameFor(() => __game.worldTask?.state?.kind === 'snowman', null, 60)
    .catch(async () => fail(`talking to the fox opened no snowman in 60 s of game time: ${JSON.stringify(await g(() => ({ task: __game.worldTask?.state ?? null, line: __game.line, panel: !document.querySelector('#task').classList.contains('hidden') })))}`));
  await gameFor(() => __game.worldTask.state?.phase === 'input', null, 30).catch(() => {});
  const balls = await g(() => __game.worldTask.targets()?.all?.length ?? 0);
  if (balls < 3) fail(`the snowman has ${balls} balls to lay, at least 3 expected`);
  await cameraRests(); await calm(); await shot('season-snowman');
  // seen whole, as every task in the world: nothing of the winter (a bush in snow) stands between the camera and the balls
  for (const b of blockerProblems(await g(() => __game.worldTask.blockers?.() ?? null))) errors.push(`seasons: ${mode}: the snowman not seen whole: ${b}`);
  if (!(await g(() => __game.worldTask.wrong()))) fail('the door made no wrong move');
  await gameFor(() => __game.worldTask.state?.wrongs === 1, null, 5).catch(async () => fail(`a wrong move through the door was not counted: ${JSON.stringify(await g(() => __game.worldTask.state))}`));
  await gameFor(() => __game.worldTask.state?.phase === 'input', null, 30).catch(() => {});
  const rung = await g(() => __game.worldTask.state?.rung ?? 0);
  if (rung < 1) fail(`a wrong move showed no rung of the hint: ${JSON.stringify(await g(() => __game.worldTask.state))}`);
  const how = await g(() => __game.cheat());
  if (how !== 'world task') fail(`__game.cheat() did "${how}", not the task in the world`);
  await controlsBack(60, 'the snowman made');
  await rest('the snowman made');
  const won = await g((k) => ({ stars: __game.save.stars, mem: __game.save.year?.stickers?.[k] ?? null, stored: JSON.parse(localStorage.getItem('amw-save') || '{}').year?.stickers?.[k] ?? null }), KEY);
  if (won.stars - stars0 !== 3) fail(`the snowman gave ${won.stars - stars0} stars, 3 expected`);
  if (won.mem !== true || won.stored !== true) fail(`the sticker of the winter: ${JSON.stringify(won)}, kept in the save and the page's storage expected`);

  // 4. loaded again: the snowman in the pack, no second request
  await reload('the snowman made');
  const made = await packMesh();
  if (!(made > plain)) fail(`after the reload the pack of the winter has ${made} vertices, as many as with no snowman (${plain})`);
  await g(() => { const f = __game.npcs.find((n) => n.def.id === 'fox'); const h = f.def.heading ?? 0; __game.teleport(f.pos.x + Math.sin(h) * 6, f.pos.z + Math.cos(h) * 6); });
  await cameraRests(); await calm(); await shot('season-snowman-kept');

  // 5. the hub's winter evening: the customs (src/worlds/hub/carols.ts)
  await g(() => { __game.save.worlds.fairy.final = true; __game.daytime.set(18); });
  if ((await g(() => __game.travel('hub'))) !== true) fail('the change of world to the hub was refused');
  if (!(await gameUntil(() => { const x = __game; if (x.story?.active) x.story.skip?.(); if (x.flyoverPlayer?.active) x.flyoverPlayer.skip();
    return x.world === 'hub' && !x.transitioning && !x.story?.active && !x.flyoverPlayer?.active; }, null, 90))) fail('not in the hub after 90 s of game time');
  await wears([[54, true], [50, false]], 'the hub entered in the winter: her jacket on, the helmet taken off in the shop left off');
  const c0 = await g(() => __game.hub.customs());
  if (!c0) fail('the hub\'s winter evening has no customs');
  if (c0.of !== 2) fail(`${c0.of} carollers, the fox and the deer of the first world expected`);
  await g(() => __game.hub.customsQuick(true));
  if (!(await gameUntil(() => { const x = __game; if (x.flyoverPlayer?.active) x.flyoverPlayer.skip(); return __game.hub.customs()?.walking > 0; }, null, 120)))
    fail(`the carollers did not come out in 120 s of game time: ${JSON.stringify(await g(() => __game.hub.customs()))}`);
  const walk = await g(() => __game.hub.customs());
  if (!walk.star) fail('the carollers walk, the first star is not in the sky');
  await shot('season-hub-carols');
  if (!(await gameUntil(() => __game.hub.customs()?.step === 'done' && !!__game.save.year?.customs?.koliadky && !!__game.save.year?.customs?.sviatvechir, null, 120)))
    fail(`the customs did not end with both cards open: ${JSON.stringify(await g(() => ({ c: __game.hub.customs(), year: __game.save.year })))}`);
  const said = (await g(() => __game.hub.customs())).said.join(' ');
  if (said !== 'hub_first_star hub_carols') fail(`the cat said "${said}", the first star and the carollers expected`);
  await g(() => __game.daytime.set(null));
  // the book's map of the year
  await rest('the customs');
  await tapOn('#btnBook'); await calm();
  await tapOn('#shelfPages [data-page=year]').catch((e) => fail(`no page «Карта року» on the shelf: ${e.message}`)); await calm();
  const map = await g(() => ({ cells: document.querySelectorAll('#year [data-cell]').length, got: [...document.querySelectorAll('#year [data-cell][data-state=got]')].map((b) => b.dataset.cell),
    customs: [...document.querySelectorAll('#year [data-custom]')].map((b) => `${b.dataset.custom}:${b.dataset.state}`) }));
  if (map.cells !== 20) fail(`the map of the year has ${map.cells} cells, 20 expected`);
  if ([...map.got].sort().join(' ') !== ['fairy:spring', 'fairy:summer', KEY].sort().join(' ')) fail(`the stickers got on the map: "${map.got.join(' ')}", only ${KEY}, fairy:summer (the wreath) and fairy:spring (the pysanka) expected`);
  // the hub's two open; every other card of a custom (the Oak in the spring and in the autumn, src/game/year-map.ts CUSTOMS) is met
  // elsewhere, not on this evening: a silhouette
  const customs = Object.fromEntries(map.customs.map((c) => c.split(':')));
  if (customs.koliadky !== 'got' || customs.sviatvechir !== 'got' || Object.entries(customs).some(([id, st]) => !['koliadky', 'sviatvechir'].includes(id) && st !== 'sil'))
    fail(`the cards of the customs: ${map.customs.join(' ')}, koliadky and sviatvechir open, the rest silhouettes expected`);
  await shot('season-year-map');
  // a card: its picture large and its first fact at the first tap, the second fact at the next (one fact a time: the
  // line under the page has room for two lines on a phone on its side)
  const sayNow = () => g(() => document.querySelector('#shelfSay')?.textContent?.trim() ?? '');
  for (const id of ['koliadky', 'sviatvechir']) {
    await tapOn(`#year [data-custom=${id}]`); await calm();
    if (await g(() => !!document.querySelector('#drawingView:not(.hidden)'))) { await tapOn('#drawingView'); await calm(); }
    const first = await sayNow();
    if (first.length < 20) fail(`the card ${id} pressed shows the line "${first}"`);
    await shot(`season-year-card-${id}`);
    await tapOn(`#year [data-custom=${id}]`); await calm();
    if (await g(() => !!document.querySelector('#drawingView:not(.hidden)'))) fail(`the card ${id} pressed again shows its picture again, not its next fact`);
    const second = await sayNow();
    if (second === first || second.length < 20) fail(`the card ${id} pressed again: "${second}" after "${first}"`);
    await shot(`season-year-card-${id}-2`);
  }
  // a phone on its side shows one season's row: the button of another season shows its row
  if (await g(() => !!document.querySelector('#year .yr-season')?.offsetParent)) {
    await tapOn('#year .yr-season[data-season=spring]'); await calm();
    const rows = await g(() => [...document.querySelectorAll('#year [data-cell]')].filter((b) => b.offsetParent).map((b) => b.dataset.season));
    if (rows.length !== 5 || rows.some((x) => x !== 'spring')) fail(`the button of the spring shows the cells ${rows.join(' ')}`);
    await shot('season-year-spring');
    await tapOn('#year .yr-season[data-season=winter]'); await calm();
  }
  await closeBook();

  // 6. the amulet (src/game/amulet.ts, src/worlds/hub/amulet-gift.ts, amulet-stones.ts)
  await g(() => { const h = __game.save.worlds.hub; h.flags = { ...(h.flags ?? {}), bloomed: true }; delete __game.save.amulet; });
  if ((await g(() => __game.travel('fairy'))) !== true) fail('the change of world to the fairies was refused');
  if (!(await gameUntil(() => __game.world === 'fairy' && !__game.transitioning, null, 90))) fail('not in the fairies after 90 s of game time');
  if ((await g(() => __game.travel('hub'))) !== true) fail('the change of world back to the hub was refused');
  if (!(await gameUntil(() => { const x = __game; if (x.story?.active) x.story.skip?.(); if (x.flyoverPlayer?.active) x.flyoverPlayer.skip();
    return x.world === 'hub' && !x.transitioning; }, null, 90))) fail('not in the hub after 90 s of game time');
  const a0 = await g(() => __game.hub.amulet());
  if (!a0.gift) fail('the Tree in bloom and no amulet: no gift in the hub');
  if (a0.shown) fail('the stones stand at the arches before the gift');
  await g(() => __game.hub.amuletQuick(true));
  if (!(await gameUntil(() => { const x = __game; if (x.flyoverPlayer?.active) x.flyoverPlayer.skip(); return __game.hub.amulet().gift?.phase === 'give'; }, null, 120)))
    fail(`the Queen did not come to give the amulet in 120 s of game time: ${JSON.stringify(await g(() => __game.hub.amulet().gift))}`);
  await cameraRests(); await shot('season-amulet-gift');
  if (!(await gameUntil(() => __game.hub.amulet().gift?.phase === 'done', null, 120))) fail(`the gift did not end: ${JSON.stringify(await g(() => __game.hub.amulet().gift))}`);
  const a1 = await g(() => ({ a: __game.hub.amulet(), save: __game.save.amulet ?? null, stored: JSON.parse(localStorage.getItem('amw-save') || '{}').amulet ?? null }));
  if (a1.save !== true || a1.stored !== true) fail(`after the gift the save has amulet ${a1.save}, the page's storage ${a1.stored}`);
  if (a1.a.gift.said.join(' ') !== 'queen_amulet') fail(`the gift said "${a1.a.gift.said.join(' ')}"`);
  if (!a1.a.shown || !a1.a.stones?.length || a1.a.stones.length % 4) fail(`the stones after the gift: ${JSON.stringify(a1.a.stones?.length)} shown ${a1.a.shown}`);
  const fairyStones = a1.a.stones.filter((x) => x.world === 'fairy').map((x) => `${x.season}:${x.lit ? 'lit' : 'dark'}`).join(' ');
  // the first world is made for every season (src/game/season.ts READY, WORLD-31 part b): its four stones are lit
  if (fairyStones !== 'winter:lit spring:lit summer:lit autumn:lit') fail(`the stones of the fairies' arch: ${fairyStones}`);
  const darkStone = a1.a.stones.find((x) => !x.lit);
  await rest('the gift');
  // the word of the stones: owed by the gift, said once she is by an arch of them (src/worlds/hub/amulet-word.ts)
  const owed = () => g(() => __game.save.worlds.hub.flags.amulet_word_due === true);
  if (!(await owed())) fail('after the gift the word of the stones is not owed');
  await g(() => { const p = __game.hub.portals().find((x) => x.world === 'fairy'), k = 1 - 4 / Math.hypot(p.x, p.z); __game.teleport(p.x * k, p.z * k); });
  if (!(await gameUntil(() => [...__game.later.said, ...__game.later.atOnce].includes('hub_amulet'), null, 60))) fail('by an arch with its stones the cat did not say "hub_amulet" in 60 s of game time');
  if (await owed()) fail('"hub_amulet" is said and still owed');
  await rest('the word of the stones');
  // seen from the glade: the fairies' arch ahead of her
  await g(() => { __game.teleport(0, 6.5); __game.cam.yaw = Math.PI; });
  await cameraRests(); await calm(); await shot('season-amulet-stones');
  if (darkStone && (await g(([w, s]) => __game.hub.choose(w, s), [darkStone.world, darkStone.season]))) fail(`the dark stone of ${darkStone.world} ${darkStone.season} was chosen`);
  if (!(await g(() => __game.hub.choose('fairy', 'autumn')))) fail('the lit stone of the autumn was refused');
  if ((await g(() => __game.travel('fairy'))) !== true) fail('the change of world to the fairies was refused');
  if (!(await gameUntil(() => __game.world === 'fairy' && !__game.transitioning, null, 90))) fail('not in the fairies after 90 s of game time');
  const chosen = await state();
  if (chosen.now !== 'autumn' || chosen.pinned !== 'winter') fail(`the fairies chosen in the autumn show "${chosen.now}" (the real season pinned "${chosen.pinned}")`);
  await wears([[54, false], [50, false]], 'the fairies entered in the autumn: none of her winter things');
  // the autumn of the first world: its leaves turned (the leafy materials covered) and its things in one pack
  const autumn = await g(() => {
    let leafy = 0;
    __game.scene.traverse((o) => { if (o.isMesh) for (const m of [o.material].flat()) if (m.userData.leafy && /leaf1/.test(m.customProgramCacheKey?.() ?? '')) leafy++; });
    const pack = __game.scene.getObjectByName('autumn-pack');
    return { leafy, pack: pack?.geometry.attributes.position.count ?? 0, snow: !!__game.scene.getObjectByName('winter-pack') };
  });
  if (!(autumn.leafy > 0) || !(autumn.pack > 0) || autumn.snow) fail(`the fairies' autumn: ${JSON.stringify(autumn)} (leafy materials turned, the autumn's pack, no winter's)`);
  await cameraRests(); await calm(); await shot('season-amulet-autumn');
  // 7. the deer's request of the autumn, «Листя» (src/worlds/fairy/year-requests.ts): the leaves to their heaps in the
  // world, seen whole, solved through the door; the sorted heaps join the pack of the autumn at once, with no reload
  // the cat's word of the autumn comes first, on the entry (a talk while she speaks is not taken)
  if (!(await gameUntil((k) => __game.save.year?.said?.[k] === true, 'fairy:autumn', 40))) fail('the cat\'s word of the autumn (fairy_autumn) was not said in 40 s of game time');
  await rest('the cat\'s word of the autumn');
  // the piece's save has the fox's chain done only (tools/e2e-saves.mjs foxDone): the deer's is finished here, as a
  // request of a season comes once its resident's chain is (src/game/dialogue.ts) - her two steps, «stars» and «tale»
  await g(() => { __game.save.worlds.fairy.quests.deer = 2; });
  if (!(await gameUntil((id) => __game.npcs.find((n) => n.def.id === id).here, 'deer', 5))) fail('the deer is not in the world once her chain is finished');
  await g(() => { const d = __game.npcs.find((n) => n.def.id === 'deer'); __game.teleport(d.pos.x + 2, d.pos.z + 2); });
  await g(() => __game.talk('deer'));
  await gameFor(() => __game.worldTask?.state?.kind === 'sort', null, 60)
    .catch(async () => fail(`talking to the deer in the autumn opened no leaves in 60 s of game time: ${JSON.stringify(await g(() => ({ task: __game.worldTask?.state ?? null, line: __game.line, panel: !document.querySelector('#task').classList.contains('hidden') })))}`));
  await gameFor(() => __game.worldTask.state?.phase === 'input', null, 30).catch(() => {});
  await cameraRests(); await calm(); await shot('season-leaves');
  for (const b of blockerProblems(await g(() => __game.worldTask.blockers?.() ?? null))) errors.push(`seasons: ${mode}: the leaves not seen whole: ${b}`);
  const sorted = await g(() => __game.cheat());
  if (sorted !== 'world task') fail(`__game.cheat() did "${sorted}" for the leaves, not the task in the world`);
  await controlsBack(60, 'the leaves sorted');
  await rest('the leaves sorted');
  const leaves = await g(() => ({ pack: __game.scene.getObjectByName('autumn-pack')?.geometry.attributes.position.count ?? 0, packs: __game.scene.children.filter((o) => o.name === 'autumn-pack').length, sticker: __game.save.year?.stickers?.['fairy:autumn'] ?? null }));
  if (leaves.sticker !== true) fail(`the sticker of the fairies' autumn after the leaves: ${JSON.stringify(leaves)}`);
  if (!(leaves.pack > autumn.pack) || leaves.packs !== 1) fail(`the heaps made are not in the one pack of the autumn at once: ${JSON.stringify(leaves)} (${autumn.pack} vertices before)`);
  // seen from before them, the camera behind her: the heaps lie 3 m to the deer's left (src/worlds/fairy/year-requests.ts heapsMadeAt)
  await g(() => {
    const d = __game.npcs.find((n) => n.def.id === 'deer'), h = d.def.heading ?? 0, sx = Math.cos(h), sz = -Math.sin(h);
    const hx = d.pos.x - sx * 3 + Math.sin(h) * 0.6, hz = d.pos.z - sz * 3 + Math.cos(h) * 0.6;
    __game.teleport(hx + Math.sin(h) * 3.5, hz + Math.cos(h) * 3.5); __game.cam.yaw = h;
  });
  await cameraRests(); await calm(); await shot('season-leaves-made');
  await g(() => __game.season.set('summer'));
  if ((await g(() => __game.travel('hub'))) !== true) fail('the change of world back to the hub was refused');
  if (!(await gameUntil(() => __game.world === 'hub' && !__game.transitioning, null, 90))) fail('not in the hub after 90 s of game time');
  if ((await state()).now !== 'summer') fail(`the hub entered in the summer shows "${(await state()).now}"`);
  await wears([[54, false], [50, false]], 'the hub entered in the summer: none of her winter things');
  const left = await g(() => __game.hub.amulet().chosen);
  if (left.world !== null) fail(`the choice is kept after the entry: ${JSON.stringify(left)}`);
  await g(() => __game.season.set(null));

  // 7. the parent's «Пора року» and «Час доби» apply at once (the customer's word of 2026-12-19; src/game/season-apply.ts):
  // no pin, a device calendar of the winter - the hub entered in the summer is built anew in the winter as the book is
  // closed, «Завжди літо» builds it back in the summer, with no reload of the page and she where she stood; «Завжди
  // день» is noon at the next frame, «Як на годиннику» the device's hour. The pins as they were after.
  const page0 = await g(() => (window.__pageMark ??= Math.random()));
  const closed = async (what) => {
    await tapOn('#btnBook'); await calm(); await closeBook();
    if (!(await gameUntil(() => { const s = __game.season.state; return s.now === s.wants && !__game.transitioning && !__game.busy; }, null, 90))) fail(`${what}: the place does not show the season it wants in 90 s of game time: ${JSON.stringify(await state())}`);
    return state();
  };
  const at0 = await g(() => [__game.hero.root.position.x, __game.hero.root.position.z]);
  await g(() => __game.season.calendar('winter'));
  const w1 = await closed('the calendar of the winter, the book closed');
  if (w1.now !== 'winter' || w1.place !== 'hub') fail(`the hub is not built anew in the winter: ${JSON.stringify(w1)}`);
  await wears([[54, true], [50, false]], 'the hub built anew in the winter: her jacket on again (the helmet left off in the shop stays off)');
  await g(() => { __game.save.season = 'summer'; });
  const w2 = await closed('«Завжди літо», the book closed');
  if (w2.now !== 'summer') fail(`«Завжди літо» did not build the hub back in the summer: ${JSON.stringify(w2)}`);
  await wears([[54, false], [50, false]], 'the hub built anew in the summer: none of her winter things');
  const page1 = await g(() => window.__pageMark ?? null);
  if (page1 !== page0) fail('the page was loaded anew: the season is to apply without it');
  const at1 = await g(() => [__game.hero.root.position.x, __game.hero.root.position.z]);
  if (Math.hypot(at1[0] - at0[0], at1[1] - at0[1]) > 1) fail(`she is not where she stood after the place was built anew: ${at0.map((v) => v.toFixed(1))} -> ${at1.map((v) => v.toFixed(1))}`);
  const dayWas = await g(() => __game.save.daytime ?? null);
  await g(() => { __game.daytime.free(); __game.save.daytime = 'day'; });
  if (!(await gameUntil(() => __game.daytime.state.hour === 12 && __game.daytime.state.pinned === null, null, 5))) fail(`«Завжди день» is not noon at once: ${JSON.stringify(await g(() => __game.daytime.state))}`);
  await g(() => { __game.save.daytime = 'clock'; });
  const clockOk = await gameUntil(() => { const d = new Date(), h = d.getHours() + d.getMinutes() / 60; return Math.abs(__game.daytime.state.hour - h) < 0.1; }, null, 5);
  if (!clockOk) fail(`«Як на годиннику» is not the device's hour at once: ${JSON.stringify(await g(() => __game.daytime.state))}`);
  await g((d) => { if (d === null) delete __game.save.daytime; else __game.save.daytime = d; delete __game.save.season; __game.persist?.(); __game.daytime.set(null); __game.season.set(null); }, dayWas);
  const w3 = await closed('the pins back, the book closed');
  if (w3.now !== 'summer') fail(`the hub is not back in the summer of the pin: ${JSON.stringify(w3)}`);
  console.log(`seasons: the parent's choice applies at once - the hub built anew in the winter and back in the summer as the book was closed, no reload, she ${Math.hypot(at1[0] - at0[0], at1[1] - at0[1]).toFixed(2)} m from where she stood; «Завжди день» noon and «Як на годиннику» the device's hour at the next frames`);
  if (errors.length) console.log(`seasons: ${mode}: ${errors.length} problem(s) so far`);
  console.log(`seasons: the pack brought; the summer without snow; the unicorn's wreath on the pond (${summer0} -> ${wreath.pack} vertices); the queen's pysanka aside (${spring0} -> ${egg.pack} vertices); the winter pinned - ${s.snow} materials in snow, the cat's word said and kept; the fox's snowman of ${balls} balls - a wrong move (rung ${rung}), solved: +3 stars, the sticker kept; after a reload the snowman in the pack (${plain} -> ${made} vertices); the hub's winter evening - the first star, ${walk.of} carollers, both cards open; the map of the year - 20 cells, ${map.got.length} sticker, both cards; the amulet given (${a1.a.stones.length} stones), the fairies entered in the autumn by its stone (${autumn.leafy} leafy materials turned, ${autumn.pack} vertices in its pack); the deer's leaves sorted, the heaps in the pack at once (${autumn.pack} -> ${leaves.pack} vertices)`);
}
