import * as THREE from 'three';
import { rockTops } from './hiding';
import { setCast } from '../../core/audio';
import { updateRanged } from '../../core/instancing';
import { createRng } from '../../core/rng';
import { createStage, type Game } from '../../game/context';
import { dayKey } from '../../game/playtime';
import { talkSpot } from '../../game/talk-spot';
import { worldPip } from '../../game/pip-world';
import { EN_GIVEN, EN_PLACES, PIP_PLACE } from './en-places';
import { READ_PLACES } from './read-places';
import { worldNotes } from '../../game/notes-world';
import { NOTE_PLACES } from './notes';
import { createDialogue } from '../../game/dialogue';
import { marked } from '../../game/describe';
import { setTour, tour } from '../../game/flyover';
import { playStory, setStories, storyOf } from '../../game/story';
import { standFor } from '../../game/final-party';
import type { DebugExtras } from '../../game/debug';
import type { WorldFrame } from '../../game/loop';
import type { Spot } from '../../game/player';
import type { WorldScope } from '../../game/scope';
import { levelFor } from '../../game/skills';
import { playScene } from '../../game/stage';
import { generate as generateSort, type SortSpec } from '../../game/tasks/sort';
import { worldTaskDoor } from '../../game/worldtasks/core';
import { worldTaskPlayer, worldTaskProblems } from '../../game/worldtasks/play';
import { showSortInWorld } from '../../game/worldtasks/sort';
import { showStonesInWorld } from '../../game/worldtasks/stones';
import { AHEAD as SNOWMAN_AHEAD, showSnowmanInWorld } from '../../game/worldtasks/snowman';
import { SNOWMAN_AT, buildWinterPack } from './winter-pack';
import { AUTUMN_KEY, SPRING_KEY, SUMMER_KEY, createYearRequests, eggMadeAt, heapsMadeAt, wreathMadeAt } from './year-requests';
import { seasonsHere } from '../../game/season-pack';
import type { SpokenKey } from '../../ui/strings';
import { createBridge } from './bridge';
import type { WorldTaskShow } from '../../game/worldtasks/core';
import { generate as generateOrder } from '../../game/tasks/order';
import { DIGITS, generate as generateCompare } from '../../game/tasks/compare';
import { showGladesInWorld } from '../../game/worldtasks/glades';
import { typeOf } from '../../game/tasks';
import type { BookInfo, BuiltWorld, CharacterDef, MusicParams, Npc, WorldDef, WorldGround, WorldItem, WorldLines, WorldTask } from '../../game/world';
import { openShop } from '../../ui/shop';
import { el } from '../../ui/ui';
import { createBed } from './bed';
import { createEarlyBed } from './early-bed';
import { createDrawing } from './drawing';
import { createNiche } from './niche';
import { createFirefly } from './firefly';
import { createCaterpillar } from './caterpillar-play';
import { createCrown } from './crown-play';
import { createStarFlower } from './star-flower-play';
import { AFTER_FINALE, FLOWER } from './star-flower';
import { createGates } from './gates-play';
import { capSupport, springAt } from './mushrooms';
import { createCastleDoor } from './castle-door';
import { createStones } from './stones-play';
import { createButterfliesTask } from './butterflies-task';
import { FRIENDS, createCharacters } from './characters';
import { moveAll } from '../../game/chains';
import { TRADES } from './trade';
import { createChestStars } from './chest-stars';
import { createStarLanes } from '../../game/star-lanes';
import { createCatRace } from './cat-race-play';
import { LANES } from './lanes';
import { createCreatures } from './creatures';
import { createPond } from './pond';
import { createFairyLanterns } from './lanterns';
import { FAIRY_FLYOVER } from './flyover-path';
import { HOUSE, MYSTERY_SPOTS, ROOM, SHOP_SIGN, EASEL, FROM_GLADE, GLADE_WICKET } from './layout';
import { createErrands, npcHost } from '../../game/errand-play';
import { createJam } from './jam';
import { ERRANDS } from './errands';
import { buildWicket } from '../../game/meadow/wicket';
import { loadFairy, type FairyLoads, type FairyOwnLoads } from './load';
import { createMagic } from './magic';
import { uSway } from '../../core/materials';
import { QUESTS, TASK_STEPS, WORLD_TASKS, chainDone, OLD_STEPS, SHRINE, type QuestDef } from './quests';
import { introWaits } from '../../game/intro-wait';

/**
 * The friends one at a time (WorldDef.inOrder; the customer's words of 2026-12-14 «Строго по одному»): in a game that
 * goes in order only the unicorn at first, the next as each chain is done (./characters.ts).
 */
const IN_ORDER = true;
import { buildShrine, createFinale, shardCount } from './shrine';
import { FROM_HUB, HUB, TREE_WAY_OPEN, createTreeWay, treeCalls, treeFirst } from './tree-way';
import { travel } from '../../game/travel';
import { SIGN_H } from './scenery';
import { SKY_RADIUS, VALLEY_FAR, buildSky } from './sky';
import { GLADE_FLAG, HOUSE_FLAG, createSecrets } from './secrets';
import { HIDDEN_PARTS, createParts, settleOldParts, throughTheDoor } from './parts';
import { createStarSearch } from './star-search';
import { FAIRY_STORIES } from './story';
import { prologueHere } from '../../game/prologue';
import { strings } from './strings';
import { CRYSTAL, PATCH, POND, SPAWN, WATER_Y, colliders, height, inRoom, pathDist, printAt, raycastGround, resolve } from './terrain';
import { isWinter, season as seasonNow, seasonAsked } from '../../game/season';
import { coverScene } from '../../game/snow';
import { buildSeasonThings } from './season-pack';
import { buildDragonflies } from './dragonflies';
import { COLLECT, DAILY_PLACES, support } from './collect';
import { voices } from './voices';
import { perform } from '../../game/hero-acts';
import { signHtml } from '../../ui/icons';

/** The gates of the world played now (the world's definition below is static): the green star of addition and take away is run through them. */
let gatesNow: ReturnType<typeof createGates> | null = null;

/**
 * The first world, built (ARCH-05): its objects in the order they always joined the scene (and the colliders) in, its
 * tasks and conversations, and its parts of the frame. `debug` is what window.__game reads of it.
 */
export function buildFairy(g: Game, L: FairyLoads, sky: FairySky, scope: WorldScope): BuiltWorld {
  const { scene, camera, renderer, save, ws, hero, flies, speech } = g;
  // a save begun before item 1 «житель — одна задача» (2026-12-11): its chains counted again in the new steps, once
  if (moveAll(ws, FRIENDS, OLD_STEPS)) g.persist();
  // The trees of the acorns (./scenery.ts, PLAY-25) cast their shadows only near her: far off each is a draw of its own
  // in the shadow pass from anywhere in the valley (on the S22 every call counts); near, its shadow is what one sees.
  let acornTrees: THREE.InstancedMesh[] | null = null;
  const oakShadows = () => {
    acornTrees ??= scene.children.filter((o): o is THREE.InstancedMesh => o.name === 'acorn-oak');
    const hp = hero.root.position;
    for (const m of acornTrees) { const c = m.boundingSphere?.center; m.castShadow = !!c && Math.hypot(c.x - hp.x, c.z - hp.z) < OAK_SHADOW; }
  };
  const { motes, updateClouds, starGeo } = L;
  // The heroine's wings and the quest characters, then the shrine, then the chest and the stars on the ground, then
  // the ambient butterflies: the order they always joined the scene (and the colliders) in.
  const characters = createCharacters(g, L, (id) => (id === 'deer' && starSearch.search.active) || (id === 'queen' && crown.active()), scope, IN_ORDER);
  // Pip on his feeder (Season 2, src/game/pip-world.ts): no resident, his model lazy - he stands there once it comes;
  // a tap on him is his request, his commands given at EN_GIVEN (src/game/pip-request.ts)
  const pip = worldPip(g, PIP_PLACE, scope, EN_GIVEN);
  const { npcs, npc, starMat } = characters;
  const shrine = buildShrine(g, L, sky);
  const introSpot = shrine.pos;
  // The magic of the world (WORLD-09): from the shards in the save; before the ambient butterflies (its own come first).
  const magic = createMagic(g, L, sky);
  // the wind of the plants is shared by every world: back to as it always swayed when this one is left
  scope.own(() => { uSway.value = 1; });
  const chestStars = createChestStars(g, L, starMat);
  const starLanes = createStarLanes(g, starGeo, scope, LANES);   // the yellow stars in lanes (A5a)
  // the two other secrets: the glade behind the waterfall, the fairy house and its room (./secrets.ts)
  const secrets = createSecrets(g, scope);
  // The camera of the valley sees as far as its haze (VALLEY_FAR, ./sky.ts, WORLD-10); in the room of the house no
  // farther than its walls: the valley - its trees, friends, stars, ground - lies some 140 m away behind them and drawn
  // it cost about 170 calls and 500k triangles a frame (tools/calls.mjs, the room of the fairy house); the shadow pass
  // has its own camera. The sky, 400 m round, goes round the camera (./sky.ts), small enough to be inside its reach:
  // its colours go by direction alone.
  const worldFar = camera.far, skyDome = sky.sky;
  let roomReach: boolean | null = null;
  const reach = () => {
    const inside = secrets.inRoom();
    if (inside === roomReach) return;
    roomReach = inside;
    camera.far = inside ? ROOM_FAR : VALLEY_FAR; camera.updateProjectionMatrix();
    skyDome.scale.setScalar((camera.far * 0.8) / SKY_RADIUS);
  };
  reach();
  scope.own(() => { camera.far = worldFar; camera.updateProjectionMatrix(); skyDome.scale.setScalar(1); skyDome.position.set(0, 0, 0); });
  // the shards of the fox and the mushroom king hidden in the secrets (./parts.ts); a save from before keeps its shards
  if (settleOldParts(ws)) g.persist();
  let stepDone: (n: Npc, k: number) => void = () => {};
  const parts = createParts(g, (id) => npc(id as QuestDef['id']), () => stepDone);
  // the unicorn's butterflies, once counted, fly to the gazebo and open a flower bed there (PLAY-49, ./bed.ts)
  const bed = createBed(g.scene, ws, g.flies, g.groundY, scope, () => g.persist(), () => dayKey(new Date()));
  const butterflies = createButterfliesTask(g, scope, (ids) => bed.fly(ids));
  // the drawing of the fairies behind the waterfall and its tree in the valley (PLAY-50, ./drawing.ts)
  const drawing = createDrawing(g, scope);
  // the niche by the waterfall and the two halves of its little key (PLAY-56, ./niche.ts)
  const niche = createNiche({ g, ws, gear: characters.gear }, scope);
  // the wand of the fireflies given at that tree, and the three signs it shows (PLAY-57, ./firefly.ts)
  const firefly = createFirefly({ g, ws, gear: characters.gear }, scope);
  // the unicorn and the fifth butterfly (./caterpillar-play.ts): after his chain, a caterpillar carried to a branch she
  // picks, a chrysalis a day later, a butterfly on his nose a day after; his words of a meeting again tell of it
  const unicornNpc = npc('unicorn');
  const caterpillar = createCaterpillar({ g, ws, unicorn: unicornNpc, chainDone: () => chainDone(ws, unicornNpc.def), again: (keys) => { (unicornNpc.def as CharacterDef).again = keys ?? undefined; } }, scope);
  // the round door in the castle's wall (./castle-door.ts): opened by a task once the queen's chain is done
  const castleDoor = createCastleDoor({ g, ws, chainDone: () => chainDone(ws, npc('queen').def) }, scope);
  // the queen and the suspiciously important stump (./crown-play.ts): her chain itself (the step `hide`) - her crown on a stump
  // or the deer's antlers, hide-and-seek by the stump, again on each later day
  const crown = createCrown({ g, ws, queen: npc('queen'), fox: npc('fox'), deer: npc('deer'), chainDone: () => chainDone(ws, npc('queen').def), here: () => npc('queen').here,
    deerFree: () => !search.active, wearCrown: (on) => { characters.queenCrown.visible = on; } }, scope);
  // the star flower by the spawn meadow: a short flight along an arc through rings of stars (./star-flower-play.ts)
  const starFlower = createStarFlower({ g, ws }, scope);
  const gates = createGates({ g, ws }, scope);
  gatesNow = gates; scope.own(() => { if (gatesNow === gates) gatesNow = null; });
  // the three singing stones of the glade behind the waterfall (PLAY-62, ./stones.ts)
  const stones = createStones(g, scope);
  const { bf } = butterflies;
  // The creatures of no task (PLAY-11, PLAY-12): fairies, birds, fish - after everything above, so the trees are there.
  const creatures = createCreatures(g, L.creatureModels);
  // the pond alive (2026-12-07): rings on its water, pebbles on its bed, vines over its bank, the waterfall's mist (./pond.ts)
  // the feast of the lanterns at the pond (./lanterns.ts): a tap on the water sets a light there on a feast evening
  const lanterns = createFairyLanterns(g, ws, scope);
  const pond = createPond(g, creatures, (x, z) => lanterns.onWater(x, z));

  // ---------- game state ----------
  const starSearch = createStarSearch(g, starGeo, starMat);
  const { search } = starSearch;
  // A scene during the search (another character's task, closed or solved) gives the bubble back to the search.
  const stage = createStage(g, () => {
    if (!search.active) speech.caption(null);
    else if (speech.shown?.key !== 't_stars') starSearch.caption();
  });
  // Pip's notes 1-4 (Season 2, part G3, src/game/notes-world.ts): on the meadow once he is met; a tap opens the note on
  // the panel, a note that sends her looking leaves a bookmark to walk to. On the world's stage: a scene of a note in the
  // star search gives the bubble back to the search.
  const notes = worldNotes(g, NOTE_PLACES, scope, stage);
  // The cut-scenes (WORLD-13, ./story.ts): the introduction is played by the start of the game (src/game/start.ts), the
  // return of the crystal once the finale and its last words are over - "walk around" comes after it.
  const story = setStories(g, FAIRY_STORIES, scope, prologueHere);
  // The way to the Great Tree (WORLD-01): the first time she goes there by herself once the crystal is back.
  const treeWay = createTreeWay(g);
  const restoreCrystal = createFinale(g, stage, shrine, npcs, scope,
    () => { const shown = playStory(g, 'story_crystal'); if (storyOf(g)?.active) standFor(g, AFTER_FINALE, FLOWER); return shown; },
    () => (treeFirst(g.save) ? () => travel(HUB) : null));
  // The shared conversation (src/game/dialogue.ts): a step of a chain that is not a panel task names one of these.
  // ---------- tasks played in the world (PLAY-01, src/game/worldtasks/): steps of the chains, on the shared frame ----------
  // One task at a time, opened by the shared player (src/game/worldtasks/play.ts): its frame, the close button, the debug
  // door of the walkthrough; taken back when it ends or when the world is left in its middle.
  const sorting = { active: false, colors: [] as string[] };     // window.__game reads this very object
  const player = worldTaskPlayer(g, scope);
  const playInWorld = async (_n: Npc, show: WorldTaskShow) => {
    try { return await player.play(show); } finally { sorting.active = false; }
  };
  /** The arc of the pedestals before the deer (or any character `n`). */
  const sortAt = (n: Npc) => {
    const h = n.def.heading;
    return { at: { x: n.pos.x + Math.sin(h) * SORT_ARC, z: n.pos.z + Math.cos(h) * SORT_ARC, facing: h } };
  };
  const openSort = (n: Npc, spec: SortSpec) => {
    const { at } = sortAt(n);
    const show = showSortInWorld(scene, spec, at, g.hooksFor(n.def.emoji), { groundY: g.groundY, reach: g.touch ? 90 : 60, scope });
    Object.assign(sorting, { active: true, colors: show.pedestals.map((p) => p.userData.color as string) });
    return show;
  };
  // "sort" of the deer's chain: the crystals on the pedestals (every level of "classify" plays it)
  const sortStep: WorldTask = {
    skill: 'classify', inWorld: () => true,
    run: (n, level) => playInWorld(n, openSort(n, generateSort(level, g.rng))),
  };
  // what the solved stones leave: the crossing and a trail of sparkles to a find (PLAY-45); the finds of the collections
  // first, then the secrets and today's stars - in sight from where the task was solved, or no trail
  const bridge = createBridge({ sparks: g.sparks, hero, groundY: g.groundY, targets: () => [g.collect.unfound(), glimmer(), g.mystery.unsolved()] }, scope);
  // "order" of the mushroom king's chain: the stones across a stream before him (its level 4, the neighbours of a
  // number, stays on the card: `typeOf`)
  const orderStep: WorldTask = {
    skill: 'series', inWorld: (level) => typeOf('order', level) === 'order',
    run: (n, level) => {
      const h = n.def.heading, d = STONES_AT;
      // the near bank before the character; the stream crosses towards it
      const at = { x: n.pos.x + Math.sin(h) * d, z: n.pos.z + Math.cos(h) * d, facing: h + Math.PI };
      // solved, the crossing stays lit and a trail runs on to a find in sight (./bridge.ts, PLAY-45)
      const show = showStonesInWorld(scene, generateOrder(level, g.rng), at, g.hooksFor(n.def.emoji), { groundY: g.groundY, reach: g.touch ? 70 : 46, scope, keep: (c) => bridge.keep(c) });
      return playInWorld(n, show);
    },
  };
  // "compare" of the unicorn's and the queen's chains: two glades of flowers before the character (from level 4 the
  // groups are digits and the signs: those stay on the card)
  const compareStep: WorldTask = {
    skill: 'compare', inWorld: (level) => typeOf('compare', level) === 'compare' && !DIGITS(level),
    run: (n, level) => {
      const at = gladesAt(n);
      const show = showGladesInWorld(scene, generateCompare(level, g.rng), at, g.hooksFor(n.def.emoji), { groundY: g.groundY, reach: g.touch ? 80 : 56, scope });
      return playInWorld(n, show);
    },
  };
  /**
   * Where the two glades lie by a character: on clear ground - off the path and its stones, out of the pond, away from
   * props, the butterflies' bed and the crystal - so that nothing of the world lies among the flowers being counted; the
   * nearest ring around the character that has such ground (from GLADES_AT out), and on it the clearest place. Seen side
   * by side, looking towards the character.
   */
  function gladesAt(n: Npc) {
    const margin = (x: number, z: number) => Math.min(pathDist(x, z) - 2.2, Math.hypot(x - POND.x, z - POND.z) - POND.r - 1.5,
      Math.hypot(x - PATCH.x, z - PATCH.z) - 3, Math.hypot(x - CRYSTAL.x, z - CRYSTAL.z) - 2,
      ...colliders.map((c) => Math.hypot(x - c.x, z - c.z) - c.r - 1.2));
    for (const d of [GLADES_AT, 5, 6.5, 8, 9.5]) {
      let best: { x: number; z: number; facing: number } | null = null, bm = 0;
      for (let k = 0; k < 16; k++) {
        const a = n.def.heading + (k * Math.PI) / 8, x = n.pos.x + Math.sin(a) * d, z = n.pos.z + Math.cos(a) * d;
        const sx = Math.cos(a), sz = -Math.sin(a);
        // the whole footprint: both glades side by side and their depth
        let m = Infinity;
        for (const s of [-2.4, -1.2, 0, 1.2, 2.4]) for (const t of [-1, 0, 1]) m = Math.min(m, margin(x + sx * s + Math.sin(a) * t, z + sz * s + Math.cos(a) * t));
        if (m > bm) { bm = m; best = { x, z, facing: a + Math.PI }; }
      }
      if (best) return best;
    }
    const h = n.def.heading;
    return { x: n.pos.x + Math.sin(h) * GLADES_AT, z: n.pos.z + Math.cos(h) * GLADES_AT, facing: h + Math.PI };
  }
  // Built from pairs: src/game/no-penalties.test.ts allows a "stars" key in an object only in the fresh save.
  const tasks: Record<string, WorldTask> = Object.fromEntries([['butterflies', butterflies], ['stars', starSearch], ['sort', sortStep], ['order', orderStep], ['compare', compareStep], ['part', parts], ['hide', crown]]);
  // Every step the world names is a task of its conversation, and those it plays in the world are played in the
  // foreground - a step without its task would go to the panel, which has no such task (./quests.ts).
  const wrongTasks = [
    ...TASK_STEPS.filter((id) => !tasks[id]).map((id) => `the step "${id}" has no task`),
    ...worldTaskProblems(WORLD_TASKS, tasks),
  ];
  if (wrongTasks.length) throw new Error(`the fairy world: ${wrongTasks.join('; ')}`);
  setCast(voices);   // each character speaks with its voice (VOICE-10)
  scope.own(() => setCast({ narrator: '', cast: {} }));   // TECH-15: the next world starts with no voices but the narrator's
  // the request of the winter (WORLD-31 step 1, docs/worlds/seasons.md): the fox's snowman - the balls of snow in order of
  // their numbers before her; made, it stands there while she is in the world (the pack of the season shows it after)
  const snowmanStep = {
    skill: 'series' as const,
    run: (n: Npc, level: number) => {
      const h = n.def.heading, d = SNOWMAN_AT;
      const at = { x: n.pos.x + Math.sin(h) * d, z: n.pos.z + Math.cos(h) * d, facing: h + Math.PI };
      const show = showSnowmanInWorld(scene, generateOrder(level, g.rng), at, g.hooksFor(n.def.emoji), {
        groundY: g.groundY, reach: g.touch ? 70 : 46, scope,
        keep: (man) => scope.own(() => { scene.remove(man); man.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh || (o as THREE.Sprite).isSprite) { m.geometry?.dispose(); for (const x of [m.material].flat()) x.dispose(); } }); }),
      });
      return playInWorld(n, show);
    },
  };
  // the spring, the summer and the autumn (./year-requests.ts): done, what was made joins the pack of the season at once
  const justMade = new Set<string>();
  const year = createYearRequests({ g, scene, scope, play: playInWorld, made: (key) => { justMade.add(key); remakeSeason(); } });
  const season = {
    fox: { key: WINTER_KEY, on: () => isWinter() && seasonsHere() && seasonAsked(), task: snowmanStep, top: SNOWMAN_TOP, ask: 'fox_snow_ask', thanks: 'fox_snow_thanks' },
    ...year,
  } as const;
  const dialogue = createDialogue(g, stage, { characters: FRIENDS, lines: LINES, tasks, trades: TRADES, season }), { talk } = dialogue;
  stepDone = dialogue.stepDone;

  // ---------- "sort" in the world as a debug show (__game.worldSort()): the walkthrough's look at it outside a chain ----------
  // It records nothing: no skill, no stars, no step of a chain. Its task comes from a randomness of its own, so the
  // seeded tasks of the game (?seed=) stay the same with or without it.
  const worldSort = () => playScene(stage, 'world sort', async () => {
    const deer = npc('deer'), show = openSort(deer, generateSort(levelFor(save, 'classify'), createRng(null)));
    await g.task(() => playInWorld(deer, show));
  });

  // ---------- the shop's signboard (R10, R19): the mushroom is in the scenery, its badge floats over the cap ----------
  // Walking up to it shows the action button "Shop"; a tap opens the same screen as the button of the book.
  const sign = new THREE.Vector3(SHOP_SIGN.x, g.groundY(SHOP_SIGN.x, SHOP_SIGN.z), SHOP_SIGN.z);
  const badge = shopBadge();
  badge.position.set(sign.x, sign.y + SIGN_H + 0.7, sign.z);
  scene.add(badge);

  // The wicket to «Моя галявина» (WORLD-29, ./layout.ts GLADE_WICKET): its button once the first world is played - the
  // place opens with it, as the hub's wicket does.
  const gladeWicket = new THREE.Vector3(GLADE_WICKET.x, g.groundY(GLADE_WICKET.x, GLADE_WICKET.z), GLADE_WICKET.z);
  const wicket = buildWicket(scene, GLADE_WICKET.x, GLADE_WICKET.z, GLADE_WICKET.facing, g.ground.block);
  wicket.name = 'glade-wicket'; wicket.position.y = gladeWicket.y - 0.05;
  // «своё» before the glade (./early-bed.ts): after the unicorn the cat's seed and a garden bed by the wicket
  const earlyBed = createEarlyBed(g, scope);
  const catRace = createCatRace(g, scope);   // the catch-up with the cat (./cat-race-play.ts)

  // the errand of the day after the finale (src/game/errand-play.ts): a friend not in the world now neither asks nor takes
  const errands = createErrands(g, scope, npcHost(npcs, ERRANDS, () => ws.final, () => crown.moves('queen') || crown.moves('deer')));
  // the fox's jam on a later day than the berries (./jam.ts): one treat more at «Моя галявина»
  const foxNpc = npcs.find((n) => n.def.id === 'fox');
  const jam = createJam(g, () => (foxNpc && foxNpc.here !== false ? { pos: foxNpc.pos, emoji: foxNpc.def.emoji } : null), () => crown.moves('fox'));
  const spots: Spot[] = [
    { pos: gladeWicket, r: 1.8, label: 'open', on: () => ws.final, run: () => { void travel(GLADE_WICKET.world); } },
    earlyBed.spot,
    ...npcs.map((n) => {
      const s = talkSpot(n, () => chainDone(ws, n.def), () => { void talk(n); });
      // the queen's, the fox's and the deer's talk off while the crown's scene moves them
      // a friend not in the world yet, or the world's scene still waiting at the Crystal (src/game/intro-wait.ts): no talk
      return { ...s, on: () => n.here && !introWaits(ws) && !crown.moves(n.def.id) && s.on() };
    }),
    pip.spot(),
    { pos: shrine.pos, r: 2.6, label: 'place', on: () => shardCount(ws) === 5 && !ws.final, run: () => { void restoreCrystal(); } },
    { pos: chestStars.chest.root.position, r: 2.2, label: 'open', on: () => !ws.flags.chest, run: () => { chestStars.open(); perform(['OpenChest'], chestStars.chest.root.position); } },
    { pos: sign, r: 2.4, label: 'shop', on: () => true, run: () => openShop() },
    treeWay.spot,
    ...secrets.spots,
    ...notes.spots,
    // before the niche's: where a half lies, «Підняти» is the button, not «Посвітити»
    ...firefly.spots,
    ...caterpillar.spots,
    ...crown.spots,
    ...starFlower.spots,
    ...castleDoor.spots,
    ...niche.spots,
    ...stones.spots,
    ...lanterns.spots,
    catRace.spot,
    // last: by the one it is for «Віддати» stands over the talk while she carries
    ...errands.spots,
  ];

  // Pip's command she walks to leads over everything else while it runs (its sparkles only at its last rung)
  const guided = pip.goal(target);
  /**
   * Where the cat's sparkles lead: the next unfinished friend, then the shrine. A goal on the other side of the fairy
   * house's door (the king's shard in the room, a friend in the valley while she is in the room) leads to the door first.
   */
  function goal(): THREE.Vector3 | null {
    const at = guided();
    return at && throughTheDoor(at, secrets.inRoom(), secrets);
  }
  function target(): THREE.Vector3 | null {
    // the world's scene waits at the broken Crystal (src/game/intro-wait.ts): the sparkles lead there first
    if (introWaits(ws)) return introSpot; // the story of the world waits by the broken crystal
    if (search.active) return starSearch.goal();
    // the queen's game: to the stump with her crown, back to her place - and nowhere while she is looked for, until it is time to help
    if (crown.active()) return crown.goal();
    const errand = errands.goal();
    if (errand) return errand;
    const shard = parts.goal();
    if (shard) return shard;
    // the cat's seed in her hands, or the ripe carrot whose rabbit she has not met: the sparkles lead to the bed by the wicket (./early-bed.ts)
    const bedAt = earlyBed.goal();
    if (bedAt) return bedAt;
    const next = npcs.find((n) => !chainDone(ws, n.def));
    if (next) return next.pos;
    // the easel when every piece is found and the picture not set (src/game/easel.ts): after the friends, before the finale
    const easel = g.easel.goal();
    if (easel) return easel;
    // the crystal whole: the picture left undone first (null here - src/game/explore-lead.ts leads to it), then to the way
    // to the Great Tree until she has been there (R28: also a save from before the hub)
    if (ws.final) return treeFirst(g.save) ? treeWay.pos : errands.invite();
    return shrine.pos;
  }

  // the cat's word of the season - the snow of the winter, the bloom of the spring, the leaves of the autumn - once a
  // season of the kingdom, as soon as the pack of the seasons is here (its text and clip are the pack's): a word of an
  // event (a quiet moment), kept said in the save (`fairy:<season>`; the winter's is WINTER_KEY)
  const wordSeason = seasonNow.now, wordKey = `fairy:${wordSeason}`;
  let winterAsked = wordSeason === 'summer' || save.year?.said?.[wordKey] === true;
  const winterWord = () => {
    if (winterAsked || !seasonsHere()) return;
    winterAsked = true;
    g.speech.later(`fairy_${wordSeason}` as SpokenKey, 2500, {
      life: Infinity,
      offer: 'world', then: (said) => { if (!said) { winterAsked = false; return; } const year = save.year ??= {}; year.said = { ...year.said, [wordKey]: true }; g.persist(); },
    });
  };
  // ---------- the world's parts of the frame (src/game/loop.ts calls them in its order) ----------
  const frame: WorldFrame = {
    spots,
    // While the butterflies are counted every tap is theirs, even one that hits none: the heroine stays at the bed.
    // A tap no task took may be a creature's (its reaction; nothing recorded).
    // The pond never takes a tap (a ring, and a light on a feast evening): asked before the creatures, so that a tap on
    // the water by a fish rings it too.
    tap: (screenDist) => butterflies.tap(screenDist) || player.tap(screenDist) || drawing.tap(screenDist) || pond.tap(screenDist) || creatures.tap(screenDist),
    afterMove: (time, grounded) => characters.wings(time, grounded),
    // The characters, then the collectibles, then the shrine: the order they were always updated in.
    update: (dt, time, canMove) => {
      oakShadows();
      winterWord();
      characters.update(dt, time);
      pip.update(dt, time, canMove);
      notes.update(dt, time, canMove);
      chestStars.update(time, canMove);
      starLanes.update(dt, time, canMove);
      catRace.update(dt, time, canMove);
      secrets.update(dt, time, canMove);
      reach();
      parts.update(dt, time, canMove);
      starSearch.update(dt, time);
      shrine.update(dt, time);
      treeWay.update(time);
      creatures.update(dt);
      pond.update(dt);
      drawing.update(dt, time);
      niche.update(dt);
      firefly.update(dt, canMove);
      caterpillar.update(dt, time);
      crown.update(dt, time, canMove);
      starFlower.update(dt);
      gates.update(dt);
      castleDoor.update(dt);
      stones.update(dt);
      lanterns.update(dt, canMove);
      magic.update(dt);
      bridge.update(dt, time);
      earlyBed.update(dt);
      errands.update(dt, time, canMove);
      if (canMove) jam.update();
    },
    goal,
    // the queen's game on: never «go to the next friend» - the sparkles where they lead, silence while she is looked for
    nudge: () => (crown.active() ? (crown.goal() ? 'sparkles' : null) : undefined),
    animate: (dt, time) => {
      chestStars.animate(dt);
      bed.update(dt);
      flies.update(time);
      butterflies.bob(time);
      player.update(time);
      badge.position.y = sign.y + SIGN_H + 0.7 + Math.sin(time * 2) * 0.08;
      updateClouds(dt);
    },
    // A task in the world (the butterflies, the debug "sort") is framed from further away than a conversation.
    focusDist: () => bf.active || sorting.active ? 7.5 : 6.5,
    beforeRender: (hp) => {
      sky.sun.position.copy(hp).add(sky.sunOffset);
      sky.sun.target.position.copy(hp);
      updateRanged(hp.x, hp.z);
      motes.uCenter.value.copy(hp);
      motes.uScale.value = renderer.domElement.height / (2 * Math.tan((camera.fov * Math.PI) / 360));
    },
  };

  // The tour of the world (WORLD-11): visited once toured, and a save played before this session (an old save) counts
  // as visited too - `save.played` is read here, before "play" sets it.
  const playedBefore = save.played;
  const flyover = setTour(g, {
    path: FAIRY_FLYOVER,
    visited: () => ws.flags.toured === true || playedBefore,
    mark: () => { ws.flags.toured = true; g.persist(); },
  });

  const debug: DebugExtras = {
    npcs,
    // gear: the heroine's items (src/game/gear.ts), worn and taken off by the walkthrough and the shop; shopSign: where
    // the walkthrough walks up to the shop's signboard; creatures: the creatures of no task (kind, state, position, taps), holdCreature: one of them held still.
    // treeWayOpen: the way to the Great Tree is open (./tree-way.ts) - the walkthrough after the finale follows it or "free"
    // a place to sit (src/game/perch.ts; the customer's «1,2,3,4 - да» of 2026-12-09): the first rock of the waterfall glade's
    // ring; the walkthrough's block perch (tools/shot.mjs) puts her there
    more: { errands: errands.debug, jam: jam.debug, perchAt: (() => { const k = rockTops()[0]; return { x: k.x, z: k.z, y: k.top }; })(), earlyBed: earlyBed.levers, catRace: catRace.debug, treeWayOpen: TREE_WAY_OPEN, bridge: bridge.state, search, bf, bed: bed.debug, drawing: drawing.debug, niche: niche.debug, firefly: firefly.debug, caterpillar: caterpillar.debug, crown: crown.debug, starFlower: starFlower.debug, gates: gates.debug, castleDoor: castleDoor.debug, stones: stones.debug, sorting, gear: characters.gear, worldSort: () => { void worldSort(); }, shopSign: sign, creatures: creatures.herd.all, pond: pond.debug, lanterns: lanterns.debug,
      // holds creature `i` calm at [x, y, z] until a tap (null lets it go): the walkthrough taps it there
      // creatureBody(i): m above creature i's position where its drawn body's middle is - the point a tap is measured from
      creatureBody: (i: number) => creatures.bodyOf(creatures.herd.all[i]),
      holdCreature: (i: number, at: [number, number, number] | null) => creatures.herd.hold(creatures.herd.all[i], at && new THREE.Vector3(...at)),
      // the tour: `flyover()` plays it without marking anything, `flyoverPoints` are its points with the moment each is
      // passed, `flyoverPlayer` is its state (active, elapsed) with skip() and hold(i)
      flyover: () => { void tour(g, { record: false }); }, flyoverPlayer: flyover,
      flyoverPoints: FAIRY_FLYOVER.points.map((p, i) => ({ ...p, t: flyover.times[i] })),
      // the magic of the world (WORLD-09): `magic.value` shown, `magic.target` the save's; setMagic(v) shows v at once, null the save's
      magic, setMagic: (v: number | null) => magic.set(v),
      // the two other secrets (./secrets.ts): the doors of the house outside and inside, is she in the room, where each is found
      secrets: { doorOut: secrets.doorOut, doorIn: secrets.doorIn, inRoom: secrets.inRoom, gladeAt: secrets.gladeAt, boxAt: secrets.boxAt, house: { x: HOUSE.x, z: HOUSE.z } },
      // the parts hidden in the world (./parts.ts): waiting(id) - the part of `id`'s chain waiting at its place, else null
      parts: { waiting: (id: string) => parts.waiting(id) },
      // the cut-scenes (WORLD-13): their player (active, id, index, elapsed, pass, fading, log; play(id) shows one without
      // marking it, next(), skip(), hold(u), flat)
      story,
      // Pip (Season 2, src/game/pip-world.ts): shown, his mark, the step of his request, the pieces; start() taps him
      pip: pip.debug,
      // Pip's notes (src/game/notes-world.ts): shown, found (save.notes), the bookmark waiting, their places; read(id) taps
      // one, find(id) - she has come to its bookmark
      notes: notes.debug },
    // as a tap would: none with a friend not in the world, or before the world's scene (src/game/intro-wait.ts)
    talk: (id) => { const n = npc(id as QuestDef['id']); if (n.here && !introWaits(ws)) void talk(n); },
    cheatWorld: () => {
      if (worldTaskDoor(g).solve()) return 'world task';
      if (bf.active && !bf.demo) { (el.answers.children[bf.n - 1] as HTMLElement).dispatchEvent(new PointerEvent('pointerdown')); return 'butterflies'; }
      if (search.active) { const it = search.items.find((s) => !s.found); if (it) hero.root.position.copy(it.mesh.position); return 'star'; }
      { const c = crown.cheat(); if (c) return c; }
      // a shard waiting in the world: she is put onto its place (walking into it takes it)
      { const p = HIDDEN_PARTS.find((x) => parts.waiting(x.owner)); if (p) { hero.root.position.set(p.at.x, g.groundY(p.at.x, p.at.z), p.at.z); return 'part'; } }
      return '';
    },
  };
  // The world's own items of its description (ARCH-16, src/game/describe.ts): the chains of the friends and the pet are
  // made of the declaration; here what the game has anyway - the three secrets, the two cut-scenes, the tour, the finale. The id
  // of each is the name of its mark in the world's flags (the finale's mark is ws.final).
  // the heroine stands in front of the chest, inside its action spot (2.2 m)
  const chestRot = chestStars.chest.root.rotation.y, chestAt = chestStars.chest.root.position;
  const items: readonly WorldItem[] = [
    marked(ws, { kind: 'flyover', id: 'toured', how: 'auto', active: () => flyover.active }),
    marked(ws, { kind: 'scene', id: 'story_intro', how: 'tap', active: () => story.active && story.id === 'story_intro' }),
    marked(ws, { kind: 'secret', id: 'chest', how: 'act', at: { x: chestAt.x + Math.sin(chestRot) * 1.3, z: chestAt.z + Math.cos(chestRot) * 1.3 } }),
    marked(ws, { kind: 'secret', id: GLADE_FLAG, how: 'walk', at: secrets.gladeAt }),
    marked(ws, { kind: 'secret', id: HOUSE_FLAG, how: 'act', at: secrets.boxAt }),
    ...HIDDEN_PARTS.map((p) => marked(ws, { kind: 'part', id: p.flag, how: 'walk', at: { x: p.at.x, z: p.at.z } })),
    marked(ws, { kind: 'finale', id: 'final', how: 'act', at: { x: shrine.pos.x, z: shrine.pos.z }, after: QUESTS.map((q) => q.id) }),
    marked(ws, { kind: 'scene', id: 'story_crystal', how: 'tap', after: ['final'], active: () => story.active && story.id === 'story_crystal' }),
  ];
  // What the book shows of this world (src/ui/ui.ts draws it): a shard per friend, then the stars and the chest.
  const book: BookInfo = {
    parts: () => QUESTS.map((q) => ({ color: q.shard, icon: q.emoji, got: chainDone(ws, q) })),
    stats: () => [
      { icon: '⭐', label: 'col_stars', value: String(save.stars) },
      { icon: signHtml('chest', '🎁'), label: 'col_chest', value: ws.flags.chest ? '✔' : '?' },
    ],
  };
  // The finds not found yet, for the glow potion (src/game/supplyfx.ts): the places the description names (`items`
  // above) - the chest, the glade, and the house by its door outside (the box inside, once she is in the room).
  const gladeAt = new THREE.Vector3(secrets.gladeAt.x, g.groundY(secrets.gladeAt.x, secrets.gladeAt.z), secrets.gladeAt.z);
  const boxAt = new THREE.Vector3(secrets.boxAt.x, ROOM.y, secrets.boxAt.z);
  const finds: THREE.Vector3[] = [];
  const glimmer = () => {
    finds.length = 0;
    if (!ws.flags.chest) finds.push(chestAt);
    if (!ws.flags[GLADE_FLAG]) finds.push(gladeAt);
    if (!ws.flags[HOUSE_FLAG]) finds.push(secrets.inRoom() ? boxAt : secrets.doorOut);
    return finds;
  };
  // the pack of the spring, the summer or the autumn (./season-pack.ts) with what the residents' requests made: built once
  // everything stands, and again as soon as a request is done (its sticker is written after the thanks)
  let seasonPack: THREE.Mesh | null = null, built = false;
  function remakeSeason() {
    if (isWinter() || !built) return;
    if (seasonPack) { scene.remove(seasonPack); seasonPack.geometry.dispose(); (seasonPack.material as THREE.Material).dispose(); }
    const madeOf = (key: string) => justMade.has(key) || save.year?.stickers?.[key] === true;
    const at = (id: string) => { const n = npcs.find((x) => x.def.id === id); return n ? { x: n.pos.x, z: n.pos.z, heading: n.def.heading } : null; };
    const queen = at('queen'), deer = at('deer'), unicorn = at('unicorn');
    seasonPack = buildSeasonThings(scene, seasonNow.now, g.groundY, {
      egg: madeOf(SPRING_KEY) && queen ? eggMadeAt(queen) : null,
      heaps: madeOf(AUTUMN_KEY) && deer ? heapsMadeAt(deer) : null,
      wreath: madeOf(SUMMER_KEY) && unicorn ? wreathMadeAt(unicorn) : null,
    });
  }
  // the winter of the kingdom (WORLD-31 step 1): snow on what faces the sky, once everything stands; the heroine, the
  // cat and what they wear, the room of the house and what lies under the water stay as they are
  if (isWinter()) {
    // the light of the winter: a paler sun, a cooler sky, and the snow's own light from below (the daytime leans from
    // these; the magic changes only how bright they are, ./magic.ts)
    sky.sun.color.set(WINTER_LIGHT.sun); sky.hemi.color.set(WINTER_LIGHT.sky); sky.hemi.groundColor.set(WINTER_LIGHT.ground);
    const p = new THREE.Vector3();
    coverScene(scene, (o) => o === hero.root || o === g.cat.root || (o.getWorldPosition(p), inRoom(p.x, p.z) || p.y < WATER_Y - 0.1));
    // the things of the winter in one draw call (./winter-pack.ts): the drifts, the sled, the fox's snowman once made
    const fox = npcs.find((x) => x.def.id === 'fox');
    const made = save.year?.stickers?.[WINTER_KEY] === true && fox;
    const sh = fox?.def.heading ?? 0, sd = SNOWMAN_AT - SNOWMAN_AHEAD;
    buildWinterPack(scene, { groundY: g.groundY, snowman: made ? { x: fox.pos.x + Math.sin(sh) * sd, z: fox.pos.z + Math.cos(sh) * sd, facing: sh } : null });
  } else {
    // the spring and the autumn (WORLD-31 part b): the leaves the scenery marked bloom or turn (./scenery.ts), the same
    // things passed as in the winter; the summer of its own (the customer 2026-12-12): its leaves a deeper green
    const p = new THREE.Vector3();
    coverScene(scene, (o) => o === hero.root || o === g.cat.root || (o.getWorldPosition(p), inRoom(p.x, p.z) || p.y < WATER_Y - 0.1));
    built = true;
    // the things of the season in one draw call (./season-pack.ts): a basket of eggs and willow, sunflowers and bilberries,
    // or pumpkins, leaves and a sheaf
    remakeSeason();
    // the dragonflies over the pond in the summer (./dragonflies.ts): one draw call, no shadow, no tap
    if (seasonNow.now === 'summer') buildDragonflies(scene, () => hero.root.position);
  }
  return {
    frame, debug, book, lines: LINES, hud: () => `${shardCount(ws)}/${QUESTS.length}`, gear: characters.gear, items: () => items,
    glimmer,
  };
}

type FairySky = ReturnType<typeof buildSky>;

/** The key of the winter of the kingdom in the map of the year (`save.year`): its sticker, the cat's word said. */
export const WINTER_KEY = 'fairy:winter';

/** The lights' colours in the winter of the kingdom (WORLD-31 step 1). */
export const WINTER_LIGHT = { sun: '#fff3e4', sky: '#dfeaff', ground: '#eef1f8' } as const;
/** How far the camera sees in the room of the house, m: past its far corner with the camera 4.2 m behind her. */
const ROOM_FAR = 30;
/** m: a tree of the acorns casts its shadow while she is nearer than this to it. */
export const OAK_SHADOW = 22;

/**
 * The badge over the shop's signboard: a bag drawn on a small canvas (no file, no font), always facing the camera -
 * the same bag as on the button of the book, a lilac circle, not a star (a star over a head means a friend to talk to).
 */
function shopBadge(): THREE.Sprite {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const x = c.getContext('2d')!;
  x.fillStyle = '#fff6fb'; x.strokeStyle = '#c79bff'; x.lineWidth = 8;
  x.beginPath(); x.arc(64, 64, 58, 0, Math.PI * 2); x.fill(); x.stroke();
  x.strokeStyle = '#a05fd6'; x.lineWidth = 7;
  x.beginPath(); x.arc(64, 50, 15, Math.PI, 0); x.stroke();                     // the handle
  x.fillStyle = '#ff7fb5';
  x.beginPath(); x.roundRect(36, 48, 56, 46, 10); x.fill();                      // the bag
  x.fillStyle = '#ffe066';
  x.beginPath();
  for (let i = 0; i < 10; i++) {                                                // a little star on it
    const a = -Math.PI / 2 + (i * Math.PI) / 5, r = i % 2 ? 6 : 14;
    x.lineTo(64 + Math.cos(a) * r, 72 + Math.sin(a) * r);
  }
  x.fill();
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, color: '#f4efe4', depthWrite: false }));
  s.scale.setScalar(0.85);
  return s;
}

/** m: the middle of the arc of "sort" in front of the deer (her chain's step and the debug show). At 2.5 the deer stood
 *  on the edge of the task's own place, at 3.2 her head still reached it (2026-12-04, tools/world-pass.mjs
 *  insideProblems); ./sort-place.test.ts. */
const SORT_ARC = 3.6;
/** m before a character where the middle between the two glades of "compare" lies. */
const GLADES_AT = 3.6;
/** m from a character to the near bank of the stream of its stones (PLAY-01). */
const STONES_AT = 4.5;
/** The snowman plays «Числовий ряд» to its level 5 (numbers to 20; docs/worlds/seasons.md): no round tens of 100. */
const SNOWMAN_TOP = 5;

/** The lines of the shared conversation (src/game/dialogue.ts) this world says. */
const LINES: WorldLines = { intro: 'intro', partGiven: 'npc_done', allParts: 'all_shards', partTitle: 'shard_title', partText: 'shard_text' };

/** The music of the kingdom (src/core/audio.ts plays it): bells on a pentatonic scale over four soft chords. */
const MUSIC: MusicParams = {
  scale: [261.6, 293.7, 329.6, 392, 440, 523.3, 587.3, 659.3, 784],
  chords: [[130.8, 196, 329.6], [110, 164.8, 261.6], [87.3, 174.6, 261.6], [98, 196, 293.7]],
};

/** The relief and the colliders of the valley (./terrain.ts): the shared code reaches them only through this. */
const ground: WorldGround = {
  height,
  resolve,
  raycast: raycastGround,
  block: (x, z, r) => { colliders.push({ x, z, r }); },
  support: (x, z, feet) => support(x, z, feet) ?? capSupport(x, z, feet),   // the stumps, the rocks' tops, the mushrooms' caps
  bounce: springAt,                                                       // the springy cap (./mushrooms.ts)
  print: (x, z) => printAt(x, z),   // her footprints: the pond's sand, the winter's snow (./terrain.ts)
};

/** The first world, the Fairy Kingdom (ARCH-06): listed in src/worlds/index.ts. */
export const fairy: WorldDef<FairyOwnLoads, FairySky> = {
  id: 'fairy',
  shelf: 0,   // the Crystal of Light, the first place of the shelf
  spawn: SPAWN,
  // Out of the arch to the Great Tree, back from the hub (./tree-way.ts); in front of the wicket, back from «Моя галявина»;
  // from elsewhere - where she was left.
  arrive: (from) => (from === HUB ? FROM_HUB : from === GLADE_WICKET.world ? FROM_GLADE : null),
  // the crystal whole and the hub not visited: "the Great Tree calls" on a tap on the cat and back in the game (R28)
  left: (ws, save) => treeCalls(ws, save),
  ground,
  characters: FRIENDS,
  inOrder: IN_ORDER,
  // after the prologue the world's scene waits at the broken Crystal, without the frame of the greeting (the customer's
  // word of 2026-12-14: «Да, без кадра 4»)
  introAt: { x: SHRINE.x, z: SHRINE.z, without: ['story_intro_4'] },
  secrets: ['chest', 'glade', 'house'],
  worldTasks: WORLD_TASKS,
  chest: 'chest',
  groundStars: 4,
  mystery: { spots: MYSTERY_SPOTS, play: (star, level) => gatesNow?.play(star, level) ?? null },
  collect: COLLECT,
  easel: EASEL,
  daily: { places: DAILY_PLACES },   // the find of the day (PLAY-26)
  enPlaces: EN_PLACES,               // the places of Pip's commands (LEARN-23, ./en-places.ts)
  readPlaces: READ_PLACES,           // the places a signpost or a scroll can name (LEARN-40, ./read-places.ts)
  pet: { species: 'fawn', at: { x: 26, z: 9.5 }, after: 'deer' },
  // Its texts (ARCH-12): src/main.ts adds them to the shared ones before the start screen.
  strings,
  music: MUSIC,
  sky: buildSky,
  // TECH-15: the colliders are one list of the module (./terrain.ts) - the world empties it as it is left, else the
  // next entry would add every prop a second time. Handed over before the load: the scenery blocks the ground in it.
  load: (scene, save, touch, scope) => { scope.own(() => { colliders.length = 0; }); return loadFairy(scene, save, touch); },
  // The heroine's model is the game's (src/game/boot.ts): the parts of the world read it next to the world's own loads.
  build: (g, L, sky, scope) => buildFairy(g, { ...L, heroRig: g.heroRig }, sky, scope),
};
