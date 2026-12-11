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
//   4. loaded again: the snowman stands by the fox in the pack of the winter (its mesh grows).
// The summer is pinned back at the end (from the next load); the save keeps what the block won.

import { blockerProblems } from './world-pass.mjs';

const KEY = 'fairy:winter';   // src/worlds/fairy/index.ts WINTER_KEY

export async function seasonsBlock(x) {
  const { page, g, gameFor, gameUntil, shot, calm, cameraRests, controlsBack, reload, errors, mode } = x;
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
  await g(() => __game.season.set(null));
  if (errors.length) console.log(`seasons: ${mode}: ${errors.length} problem(s) so far`);
  console.log(`seasons: the pack brought; the summer without snow; the winter pinned - ${s.snow} materials in snow, the cat's word said and kept; the fox's snowman of ${balls} balls - a wrong move (rung ${rung}), solved: +3 stars, the sticker kept; after a reload the snowman in the pack (${plain} -> ${made} vertices)`);
}
