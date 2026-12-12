// The block "seasons" of the walkthrough (WORLD-31, docs/worlds/seasons.md): the winter of the first world and its
// request, played from the pack of the seasons (src/seasons/, brought as the logic pack is - packs.json, the cache
// "packs"). Under ?debug the worlds keep the summer; the season is pinned through the lever `__game.season` and shows
// from the next load. In order:
//   1. the pack brought by the game itself and here (its lines can be said), the summer with no snow;
//   2. winter pinned, the page loaded again: the world in snow (materials took it), the cat's word of the snow said once
//      and kept in the save;
//   3. the fox asks for a snowman (the pack's lines, her own voice): the task in the world opens, a wrong move through the
//      door shows a rung, the rest is solved through the door; three stars, the sticker of the winter kept at once in the
//      page's storage;
//   4. loaded again: the snowman stands by the fox in the pack of the winter (its mesh grows);
//   5. the hub in its winter evening (18:00 pinned, the first world's artifact back): the first star, then the fox and the
//      deer walk round the Tree; both cards of the customs open; the book's «Карта року»: twenty cells, the winter's
//      sticker got, the cards pressed show their line;
//   6. the forest's winter (src/worlds/forest/winter-request.ts), the forest done: snow and the pack of its winter, the
//      cat's word of the snow kept; Shustrik's «Сліди на снігу» - his prints to the nuts, «скільки?» answered, then «чиї
//      сліди?» (cards in the world): +3 stars, the sticker kept; in again - his heap of nuts in the pack.
// The summer is pinned back at the end (from the next load); the save keeps what the block won.

import { blockerProblems } from './world-pass.mjs';
import { WORLD_DONE } from './e2e-saves.mjs';

const KEY = 'fairy:winter';   // src/worlds/fairy/index.ts WINTER_KEY

export async function seasonsBlock(x) {
  const { page, g, gameFor, gameUntil, shot, calm, cameraRests, controlsBack, reload, errors, mode, tapOn, closeBook } = x;
  const fail = (what) => { throw new Error(`seasons: ${what}`); };
  const state = () => g(() => __game.season.state);
  const packMesh = () => g(() => __game.scene.getObjectByName('winter-pack')?.geometry.attributes.position.count ?? 0);
  const rest = (what) => gameFor(() => !__game.busy && !__game.inTask && !__game.speaking && !__game.worldTask?.state, null, 60)
    .catch(async () => fail(`${what}: the game did not come to rest: ${JSON.stringify(await g(() => ({ busy: __game.busy, inTask: __game.inTask, speaking: __game.speaking, task: __game.worldTask?.state ?? null })))}`));

  // 1. the pack, by the game's own download (in the run without network it was brought before the network went off)
  const pack = await g(async () => (window.__game.seasonPack ? [await window.__game.seasonPack.ensure(), window.__game.seasonPack.why()] : ['no __game.seasonPack', null]));
  if (pack[0] !== 'ready') fail(`the pack of the seasons is not here: ${pack[0]}${pack[1] ? ` (${pack[1]})` : ''}`);
  let s = await state();
  if (!s.pack) fail('the pack is ready, but the game does not have its lines (seasonsHere)');
  if (s.now !== 'summer' || s.snow !== 0) fail(`under ?debug the world is to keep the summer: ${JSON.stringify(s)}`);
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
  if (map.got.join(' ') !== KEY) fail(`the stickers got on the map: "${map.got.join(' ')}", only ${KEY} expected`);
  if (map.customs.join(' ') !== 'koliadky:got sviatvechir:got') fail(`the cards of the customs: ${map.customs.join(' ')}`);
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

  // 6. the forest's winter
  const forest = await forestWinter({ ...x, fail, rest, state, packMesh });

  await g(() => __game.season.set(null));
  if (errors.length) console.log(`seasons: ${mode}: ${errors.length} problem(s) so far`);
  console.log(`seasons: the pack brought; the summer without snow; the winter pinned - ${s.snow} materials in snow, the cat's word said and kept; the fox's snowman of ${balls} balls - a wrong move (rung ${rung}), solved: +3 stars, the sticker kept; after a reload the snowman in the pack (${plain} -> ${made} vertices); the hub's winter evening - the first star, ${walk.of} carollers, both cards open; the map of the year - 20 cells, ${map.got.length} sticker, both cards; ${forest}`);
}

const FOREST_KEY = 'forest:winter';   // src/worlds/forest/winter-pack.ts WINTER_KEY

/** Step 6: the forest's winter and Shustrik's request, the forest done (its chains finished); back to the first world. */
async function forestWinter(x) {
  const { g, gameFor, gameUntil, shot, calm, cameraRests, controlsBack, fail, rest, state, packMesh } = x;
  const go = async (w) => {
    if ((await g((w) => __game.travel(w), w)) !== true) fail(`the change of world to "${w}" was refused`);
    if (!(await gameUntil((w) => { const x = __game; if (x.story?.active) x.story.skip?.(); if (x.flyoverPlayer?.active) x.flyoverPlayer.skip();
      return x.world === w && !x.transitioning && !x.busy && !x.story?.active && !x.flyoverPlayer?.active; }, w, 90))) fail(`not in "${w}" after 90 s of game time`);
  };
  const forest = WORLD_DONE.forest().worlds.forest;
  await g((f) => { __game.save.worlds.forest = f; }, forest);
  await go('forest');
  const s = await state();
  if (s.now !== 'winter' || !(s.snow > 0)) fail(`the forest in the winter pinned: ${JSON.stringify(s)}`);
  const plain = await packMesh();
  if (!plain) fail('no pack of the forest\'s winter ("winter-pack") in the scene');
  if (!(await gameUntil((k) => __game.save.year?.said?.[k] === true, FOREST_KEY, 40))) fail(`the cat's word of the forest's snow (forest_winter) was not said in 40 s of game time: ${JSON.stringify((await state()).year)}`);
  await rest('the cat\'s word of the forest\'s snow');
  const stars0 = await g(() => __game.save.stars);
  const near = () => g(() => { const n = __game.npcs.find((n) => n.def.id === 'shustrik'); const h = n.def.heading ?? 0; __game.teleport(n.pos.x + Math.sin(h) * 6, n.pos.z + Math.cos(h) * 6); });
  await near(); await cameraRests(); await calm(); await shot('season-forest-winter');

  // the first talk: the prints over the snow to the nuts
  await g(() => __game.talk('shustrik'));
  await gameFor(() => __game.winterTracks?.state.searching === true, null, 60)
    .catch(async () => fail(`talking to Shustrik began no search of the nuts in 60 s of game time: ${JSON.stringify(await g(() => ({ w: __game.winterTracks?.state ?? null, line: __game.line })))}`));
  await rest('the search of the nuts begun');
  await shot('season-forest-tracks');
  // every nut found as she would, by standing at it; the last brings the question «скільки?» on the panel
  if (!(await gameUntil(() => { if (__game.inTask) return true; __game.winterTracks.cheat(); return false; }, null, 90)))
    fail(`the nuts found, no question of counting in 90 s of game time: ${JSON.stringify(await g(() => __game.winterTracks.state))}`);
  await calm();
  const how = await g(() => __game.cheat());
  if (how !== 'panel') fail(`__game.cheat() did "${how}" on the question of counting, not the panel`);
  await gameFor(() => __game.winterTracks.state.counted === true && !__game.winterTracks.state.searching, null, 30)
    .catch(async () => fail(`the nuts counted, the search not over: ${JSON.stringify(await g(() => __game.winterTracks.state))}`));
  await controlsBack(60, 'the nuts counted');
  await rest('the nuts counted');
  const counted = await g(() => ({ stars: __game.save.stars, sticker: __game.save.year?.stickers?.['forest:winter'] ?? null }));
  if (counted.stars !== stars0 || counted.sticker) fail(`the first talk already gave the request: ${JSON.stringify(counted)} (${stars0} stars before)`);

  // the second: whose prints, three cards in the world before him
  await near();
  await g(() => __game.talk('shustrik'));
  await gameFor(() => __game.worldTask?.state?.kind === 'whose', null, 60)
    .catch(async () => fail(`the second talk to Shustrik opened no «чиї сліди?» in 60 s of game time: ${JSON.stringify(await g(() => ({ task: __game.worldTask?.state ?? null, line: __game.line })))}`));
  await gameFor(() => __game.worldTask.state?.phase === 'input', null, 30).catch(() => {});
  await cameraRests(); await calm(); await shot('season-forest-whose');
  for (const b of blockerProblems(await g(() => __game.worldTask.blockers?.() ?? null))) x.errors.push(`seasons: ${x.mode}: the cards of «чиї сліди?» not seen whole: ${b}`);
  const done = await g(() => __game.cheat());
  if (done !== 'world task') fail(`__game.cheat() did "${done}", not the task in the world`);
  await controlsBack(60, 'whose prints');
  await rest('whose prints');
  const won = await g((k) => ({ stars: __game.save.stars, mem: __game.save.year?.stickers?.[k] ?? null, stored: JSON.parse(localStorage.getItem('amw-save') || '{}').year?.stickers?.[k] ?? null }), FOREST_KEY);
  if (won.stars - stars0 !== 3) fail(`Shustrik's request gave ${won.stars - stars0} stars, 3 expected`);
  if (won.mem !== true || won.stored !== true) fail(`the sticker of the forest's winter: ${JSON.stringify(won)}, kept in the save and the page's storage expected`);

  // in again: his heap of nuts in the pack, no second request
  await go('hub'); await go('forest');
  const heap = await packMesh();
  if (!(heap > plain)) fail(`in the forest again the pack of its winter has ${heap} vertices, as many as with no heap of nuts (${plain})`);
  await near(); await cameraRests(); await calm(); await shot('season-forest-nuts');
  await go('fairy');
  return `the forest's winter - snow, the cat's word kept; Shustrik's nuts found and counted, whose prints solved: +3 stars, the sticker kept; in again the heap of nuts in the pack (${plain} -> ${heap} vertices)`;
}
