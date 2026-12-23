import { TRADES } from './trade';
import { lighten } from '../../game/own-tale';
import { moveAll, type OldChain } from '../../game/chains';
import { BURROW, BURROW_LIT, BURROW_MARK, GATHER_R, LIT, PEEK_FAR, PEEK_NEAR, SHOW_R, TAKE_R as BURROW_R, burrowFoot, createBurrow, eyesOpen } from './burrow';
import { setMark } from '../../game/marks';
import { dayKey } from '../../game/playtime';
import { potionItems } from '../../game/potion-item';
import { createPotionPlace } from '../../game/potion-place';
import { WORLD_POTIONS, shownRecipes } from '../../game/cauldron';
import { wishPlace } from '../../game/potion-wish';
import { stock } from '../../game/shop';
import { left } from '../../game/supplies';
import { addToStash } from '../../game/stash';
import { COLLECT, DAILY_PLACES } from './collect';
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { setCast, sfx } from '../../core/audio';
import { worldClips } from '../../core/voice';
import { rig, type Rig } from '../../core/assets';
import type { Save } from '../../core/save';
import { Actor } from '../../game/actor';
import { talkSpot } from '../../game/talk-spot';
import { worldPip } from '../../game/pip-world';
import { EN_GIVEN, EN_PLACES, PIP_PLACE } from './en-places';
import { READ_PLACES, SIGN_POST } from './read-places';
import { signpostDebug } from '../../game/signpost-world';
import { worldNotes } from '../../game/notes-world';
import { NOTE_CLEAR, NOTE_PLACES } from './notes';
import { createStage, type Game } from '../../game/context';
import { declared, finaleWaits, marked, ready } from '../../game/describe';
import { createDialogue } from '../../game/dialogue';
import { worldTaskDoor, worldTaskOf } from '../../game/worldtasks/core';
import { worldTaskPlayer, worldTaskProblems } from '../../game/worldtasks/play';
import { generateSteps, showStepsInWorld } from '../../game/worldtasks/steps';
import { createNutsSearch } from './tracks';
import { flyoverOf, setTour, tour } from '../../game/flyover';
import { createGear } from '../../game/gear';
import type { WorldScope } from '../../game/scope';
import { createStarLanes } from '../../game/star-lanes';
import { LANES } from './lanes';
import { PET_FLAG, loadOwnPets } from '../../game/pets';
import { playScene } from '../../game/stage';
import { playStory, setStories, storyOf } from '../../game/story';
import { standFor } from '../../game/final-party';
import type { BuiltWorld, CharacterDef, MusicParams, Npc, WorldDef, WorldItem, WorldLines, WorldSky, WorldTask } from '../../game/world';
import { FOREST_FLYOVER } from './flyover-path';
import { AFTER_FINALE, STUMP } from './leaf-flight';
import { createLeafFlight } from './leaf-flight-play';
import { ALTAR, CAVE, EASEL, FAIRY_RING, HALF, HOLLOW, LANDMARKS, MYSTERY_ROCKS, MYSTERY_SHOW_R, MYSTERY_SPOTS, ROOTS, SONG_TREE, TREE_ROOM, MAZE_END, MAZE_IN, OWL_TREE, PATHS, ROUTE, SCALE, SPAWN, ZONES, type ZoneId } from './layout';
import { MAZE, createMaze } from './maze';
import { bridges, buildScenery, leafyTrees, loadFlora, type Flora } from './scenery';
import { FROM_HUB, arriveFrom, createHubWay } from './hub-way';
import { buildDecor, loadDecor, type Decor } from './decor';
import { FIND_CLEAR, FLOWERS, PLANTS, buildUndergrowth, loadUndergrowth, placePlants } from './undergrowth';
import { CARROT_AT, CARROT_CLEAR } from './carrot';
import { createCarrot } from './carrot-play';
import { WINTER_KEY, buildWinterPack, winterUnder } from './winter-pack';
import { createWinterRequest } from './winter-request';
import { ACORNS_CLEAR, AUTUMN_KEY, acornsPlace, createAutumnRequest } from './autumn-request';
import { GLADES_CLEAR, SPRING_KEY, createSpringRequest, gladesPlace } from './spring-request';
import { BERRIES_CLEAR, SUMMER_KEY, berriesPlace, createSummerRequest } from './summer-request';
import { SUMMER_MADE, buildBerryBaskets, buildDragonflies, buildStrawberries, basketsBeside, strawberryPlaces } from './summer-things';
import { buildAutumnPack, buildSpringPack } from './season-pack';
import { meetCustom } from '../../game/year-map';
import { seasonsHere } from '../../game/season-pack';
import type { SpokenKey } from '../../ui/strings';
import { isWinter, season as seasonNow, summerThings } from '../../game/season';
import { coverScene } from '../../game/snow';
import { KERB_FLOWERS, kerbGeometries, placeKerb } from './kerb';
import { buildCritters } from './critters';
import { buildGrass, placeGrass } from './grass';
import { buildAir } from './air';
import { FOREST_CLOUDS, FOREST_DOME_NAME, FOREST_SKY, FOREST_SUN } from './sky';
import { cloudPack, skyDome } from '../../game/meadow/meadow';
import { buildFireflies } from './fireflies';
import { createForestMagic } from './magic';
import { CAVE_FLAG, FOREST_SECRETS, HOLLOW_FLAG, SONG_FLAG, createForestSecrets } from './secrets';
import { ROOTS_R } from './roots';
import { FOREST_STORIES } from './story';
import { strings } from './strings';
import { voices } from './voices';
import CLIPS from './clips.json';
import { buildGround, colliders, ground, inTreeRoom } from './terrain';
import { ROCK_WALL } from './hiding';
import { OWLET_HEAP } from './owlet-hide';
import { createOwletPlay, owletEpisode } from './owlet-play';
import { createRootPrints } from './root-prints';
import { createHop } from './hop-play';
import { createSprouts, sproutsEpisode } from './sprouts-play';
import { FOREST_FIGURES, FOREST_MODELS } from '../residents';
import { perform } from '../../game/hero-acts';
import type { WingsOffer } from '../../game/world-wings';
import { createErrands, npcHost } from '../../game/errand-play';
import { afterFinale } from '../../game/explore-lead';
import { ERRANDS } from './errands';

/** The world's wings (src/game/world-wings.ts): yasen gives them for a potion of the world and 20 stars, once the chain is done. */
const WINGS: WingsOffer = { who: 'yasen', wings: 'wings_leaf', potion: 'firefly', price: 20 };

/**
 * The Enchanted Forest (WORLD-02), its grey build (WORLD-12): the map of docs/worlds/world-2.md in simple shapes at
 * their real sizes, stretched by one number (./layout.ts SCALE, `?scale=`), its five characters with their chains of
 * tasks the game already has, the two leaves of the Emerald that lie in the world, the finale at the Old Oak and the
 * tour. Made as the grey build, published 2026-11-24: the registry lists it in every build (src/worlds/index.ts), its
 * files from worlds-data/forest/. What the measurements of the grey build read: tools/forest-grey.mjs.
 */

/**
 * The characters (docs/worlds/world-2.md). The steps that later become tasks in the world stand in as the panel task
 * of the same skill: Kolyuchka's maze (WORLD-14) as `pattern`. Ash "remembers" the glade otherwise: his first step is
 * "find the differences" (LEARN-18), a task of the panel of its own. `part`: the leaf is not
 * handed over - the character says it lies in the world (the hollow, the end of the maze; WORLD-08).
 * Each says its own lines in its own voice (./strings.ts, ./voices.ts): its greeting, what each step is about (the
 * owl's last one: where her leaf lies; the hedgehog's leaf waits at the end of his maze, said by no step), its thanks
 * with the leaf and its words when met again.
 */
/** The step of Mudrena's chain played in the world: the mushroom steps up to her hollow (./index.ts `stepsTask`). */
export const STEPS = 'steps';
/** The step of Shustrik's chain in the background: its lost nuts found by the tracks on the ground (./tracks.ts). */
export const TRACKS = 'tracks';

export const FRIENDS: readonly CharacterDef[] = lighten([
  { id: 'borovik', emoji: '🍄', x: ZONES.village.x + 2, z: ZONES.village.z + 1.5, heading: 1.2, steps: ['tale'], plays: ['count', 'sort', 'puzzle'], shard: '#4fd08a',
    hi: 'borovik_hi', asks: [null], thanks: 'borovik_done', again: ['borovik_again_1', 'borovik_again_2'] },
  { id: 'mudrena', emoji: '🦉', x: ZONES.owl.x + 1.5, z: ZONES.owl.z + 1.5, heading: 0.6, steps: ['tale', STEPS, 'part'], plays: ['pattern', 'compare'], shard: '#3fc27a',
    hi: 'mudrena_hi', asks: [null, 'mudrena_t2', 'mudrena_hint'], thanks: 'mudrena_done', again: ['mudrena_again_1', 'mudrena_again_2'],
    solved: [null, 'mudrena_steps_finish'], after: 'mudrena_owlet_ask' },
  { id: 'shustrik', emoji: '🐿️', x: ZONES.grove.x + 1.5, z: ZONES.grove.z - 1.5, heading: 2.4, steps: [TRACKS, 'tale'], plays: ['odd', 'pairs'], shard: '#5fe39a',
    hi: 'shustrik_hi', asks: ['shustrik_t1', null], thanks: 'shustrik_done', again: ['shustrik_again_1', 'shustrik_again_2'],
    solved: ['shustrik_tracks_all'] },
  { id: 'yasen', emoji: '🌳', x: ZONES.ash.x, z: ZONES.ash.z, heading: Math.PI, steps: ['tale'], plays: ['diff', 'simon', 'add'], shard: '#36b56c',
    hi: 'yasen_hi', asks: [null], thanks: 'yasen_done', again: ['yasen_again_1', 'yasen_again_2'] },
  // by the arch of the maze's way in; the maze is the last of the hedgehog's tasks, the leaf lies at its end (WORLD-14)
  { id: 'kolyuchka', emoji: '🦔', x: MAZE_IN.x + 3.25, z: MAZE_IN.z - 2, heading: -1.6, steps: ['tale', MAZE, 'part'], plays: ['sub', 'order'], shard: '#7ff0b0',
    hi: 'kolyuchka_hi', asks: [null, 'kolyuchka_t3', null], thanks: 'kolyuchka_done', again: ['kolyuchka_again_1', 'kolyuchka_again_2'] },
]);
/**
 * The chains before item 1 «житель — одна задача» (2026-12-11; src/game/chains.ts): a save begun under them is moved
 * once as she enters the world. `asked` - the indices of the questions the story took the place of.
 */
export const OLD_STEPS: Readonly<Record<string, OldChain>> = {
  borovik: { steps: ['count', 'sort', 'puzzle'], asked: [0, 1, 2] },
  mudrena: { steps: ['pattern', STEPS, 'compare', 'part'], asked: [0, 2] },
  shustrik: { steps: [TRACKS, 'odd', 'pairs'], asked: [1, 2] },
  yasen: { steps: ['diff', 'simon', 'add'], asked: [0, 1, 2] },
  kolyuchka: { steps: ['sub', 'order', MAZE, 'part'], asked: [0, 1] },
};
/** Shustrik's words of a meeting again before his accidental forest grows (after: ./sprouts-play.ts). */
const SHUSTRIK_AGAIN = FRIENDS.find((f) => f.id === 'shustrik')!.again;
/** The steps played in the world (WorldDef.worldTasks): Mudrena's steps to her hollow (WORLD-16). */
export const WORLD_TASKS: readonly string[] = [STEPS];

/**
 * The size of each character: its height and the radius it keeps clear (the Ash is its tree: no figure of its own).
 * Against the heroine (1.53 m, src/game/hero.ts HERO_TOP; the customer's word of 2026-11-24, docs/worlds/world-2.md
 * «Размеры»): the gnome a head lower than her, through his own door (1.38 m); the owl clearly bigger than her owlet
 * (0.55 m); the squirrel a little over the cat (0.75 m), the hedgehog lower and longer - both seen from the game's camera.
 */
export const FIGURE = FOREST_FIGURES;

/**
 * The characters' models (the customer's decision 2026-11-21: Meshy instead of the simple shapes; CREDITS.md), the
 * world's own files (models/forest/, TECH-09): one per character, and two who stand by without a chain of their own -
 * Tropka in the village a step aside from Borovik (out of the way to him). The owlet, Mudrena's little one, is the pet
 * of the world (PLAY-09, src/game/pets.ts): its model is loaded as a pet's (`loadOwnPets`), not here.
 */
const MODELS = FOREST_MODELS;
export const BYSTANDERS = [
  { id: 'tropka', x: ZONES.village.x - 1.2, z: ZONES.village.z - 2.6, heading: 1.9, r: 0.3 },
] as const;
/**
 * The ground round each character where no plant grows, its body and the largest bush (./undergrowth.ts FIND_CLEAR):
 * at their sizes of 2026-11-24 a fern beside the hedgehog hid him from her camera.
 */
/** The glades with butterflies of no magic (the liveliness of worlds 2-5, 2026-12-06): two each over five glades. */
export const AMBIENT_BUTTERFLIES: readonly ZoneId[] = ['center', 'center', 'stream', 'stream', 'ash', 'ash', 'grove', 'grove', 'owl', 'owl'];
export const FRIEND_CLEAR = () => [...FRIENDS.map((f) => ({ x: f.x, z: f.z, r: FIGURE[f.id].r + FIND_CLEAR })),
  ...BYSTANDERS.map((b) => ({ x: b.x, z: b.z, r: b.r + FIND_CLEAR }))];
/**
 * The owlet (world-2.md, PLAY-09): once Mudrena's chain is done and she has asked for it, it waits in the squirrel grove
 * under a heap of leaves; walking up to the heap finds it, the leaves fly off and it follows her.
 */
export { OWLET_HEAP };
/** The heap: m across and high - over the owlet (0.55 m, src/game/pets.ts) that waits under it. */
const HEAP_R = 0.78, HEAP_H = 0.66;
type ForestModels = { rigs: Record<string, Rig>; flora: Flora; plants: THREE.BufferGeometry[]; decor: Decor; chest: Rig };

/** The leaves that lie in the world: whose chain says where, the flag of the leaf taken (the id of its item). */
export const LEAVES = [
  { owner: 'mudrena', flag: 'leaf_hollow', hint: 'mudrena_hint', at: HOLLOW, found: 'forest_leaf_hollow' },
  { owner: 'kolyuchka', flag: 'leaf_maze', hint: 'kolyuchka_hint', at: MAZE_END, found: 'forest_leaf_maze' },
] as const;
export const FINALE = 'final';
const TOUR = 'toured';
/** m: walking this near a leaf takes it; the altar's spot. */
const TAKE_R = 1.1, ALTAR_R = 2.4;

const LINES: WorldLines = { partGiven: 'npc_next', allParts: 'forest_all_leaves', partTitle: 'forest_part', partText: 'forest_count' };
const MUSIC: MusicParams = {
  scale: [220, 246.9, 277.2, 329.6, 370, 440, 493.9],
  chords: [[110, 164.8, 277.2], [123.5, 185, 293.7], [98, 146.8, 246.9]],
};

/** m: where the haze of the forest ends (its fog), and how far the camera sees: a little past it. */
export const FOG_FAR = HALF * 2.4;
export const FOREST_FAR = FOG_FAR + 10;

/**
 * The evening of the forest (plan C of its look, 2026-11-21; world-2.md: "a warm evening light, the haze only at the
 * edges, not frightening"): a peach sky the haze fades into, a low warm sun from the west, a sky light of the same warmth
 * over a ground light of the moss. The same two lights as the grey build's - no new light, no new draw call.
 */
export const SKY = { background: '#f4c79a', haze: '#ecc6a0', sun: '#ffc685', sunPower: 2.3, skyLight: '#ffe1bf', groundLight: '#5f7c54', hemiPower: 1.2 };
/** Where the sun stands from her: lower than the grey build's (-20, 34, 16) - the long shadows of an evening, the light through the trunks. */
const SUN_OFFSET = [-30, 24, 18] as const;
function buildSky(scene: THREE.Scene): WorldSky {
  // the colour behind everything stays (./magic.ts follows it); the dome (./sky.ts, Л7) is drawn over it, inside the
  // camera's reach (FOREST_FAR), with the haze, the lights and the sun's shadow as they were
  scene.background = new THREE.Color(SKY.background);
  const dome = skyDome(scene, {
    fog: [SKY.haze, SKY.haze], fogNear: HALF * 0.9, fogFar: [FOG_FAR, FOG_FAR], hemi: [SKY.hemiPower, SKY.hemiPower], sun: [SKY.sunPower, SKY.sunPower],
    horizon: FOREST_SKY.horizon, mid: FOREST_SKY.mid, top: FOREST_SKY.top, sunDir: FOREST_SUN.dir, disc: FOREST_SUN.disc, warm: FOREST_SUN.warm,
    hemiSky: SKY.skyLight, hemiGround: SKY.groundLight, sunColor: SKY.sun, shadow: { half: 26, far: 120 },
  }, FOG_FAR);
  dome.sky.name = FOREST_DOME_NAME;
  return { sun: dome.sun, sunOffset: new THREE.Vector3(...SUN_OFFSET) };
}

/** The light from below in the winter: the snow's, not the moss's; the sky's a rose-lilac (./magic.ts WINTER_MAGIC_LOOK). */
export const WINTER_GROUND_LIGHT = '#dfe2ee', WINTER_SKY_LIGHT = '#f2e2ee';
/** Where Shustrik's heap of nuts lies once his request of the winter is done: m from where he stands. */
export const WINTER_NUTS = { dx: 1.3, dz: 0.9 };
/** m from the Old Oak's middle within which she meets its card of the season (the trunk 1.8 m, the crown 7.5 m round). */
export const OAK_MEET = 9;

/** The characters' models (the rest of the grey build is made of shapes; the heroine and the cat are the game's). */
const loadForest = async (_scene: THREE.Scene, _save: Save, _touch: boolean, scope: WorldScope): Promise<ForestModels> => {
  const [rigs, flora, plants, decor, , chest] = await Promise.all([
    Promise.all(Object.entries(MODELS).map(async ([id, h]) => [id, await rig(`forest/${id}`, h)] as const)).then((e) => Object.fromEntries(e)),
    loadFlora(),
    loadUndergrowth(),
    loadDecor(),
    // the owlet, the pet of the forest: a model of the world's own, loaded as a pet's (src/game/pets.ts)
    loadOwnPets('forest', ['owlet'], scope),
    // the chest of the cave behind the waterfall (./secrets.ts): the first world's, a file every build has
    rig('platformer_game_pack/Chest', 0.9),
  ]);
  return { rigs, flora, plants, decor, chest };
};

/** A character without a model (none now but the Ash, which is its tree): a figure of its height and colour on a rig with no clips. */
function figure(id: string): Rig {
  const f = FIGURE[id], root = new THREE.Group(), model = new THREE.Group();
  if (f.h > 0) {
    const body = new THREE.Mesh(new THREE.CapsuleGeometry(f.r, Math.max(0.01, f.h - f.r * 2), 4, 10), new THREE.MeshStandardMaterial({ color: f.color, roughness: 0.8 }));
    body.position.y = f.h / 2; body.castShadow = true;
    model.add(body);
    if (f.hat) {
      const hat = new THREE.Mesh(new THREE.ConeGeometry(f.r * 1.9, f.h * 0.35, 10), new THREE.MeshStandardMaterial({ color: f.hat, roughness: 0.7 }));
      hat.position.y = f.h + f.h * 0.12; hat.castShadow = true;
      model.add(hat);
    }
  }
  root.add(model);
  return { root, model, clips: new Map() };
}

let hopNow: ReturnType<typeof createHop> | null = null;

function buildForest(g: Game, L: ForestModels, sky: WorldSky, scope: WorldScope): BuiltWorld {
  const { scene, hero, save, ws, flies, groundY } = g;
  // a save begun before item 1 «житель — одна задача» (2026-12-11): its chains counted again in the new steps, once
  if (moveAll(ws, FRIENDS, OLD_STEPS)) g.persist();
  // The colliders are one list of the module: the world empties it as it is left, a second entry starts from none.
  scope.own(() => { colliders.length = 0; });
  // Pip on his stone by the arch (Season 2, src/game/pip-world.ts): no resident, his model lazy; a tap on him is his
  // request, his commands given at EN_GIVEN (src/game/pip-request.ts)
  const pip = worldPip(g, PIP_PLACE, scope, EN_GIVEN);
  const starLanes = createStarLanes(g, g.starGeo, scope, LANES);   // the yellow stars in lanes (A5a, ./lanes.ts)
  // its own voice (TECH-09): each character with its voice, the clips of voice/forest/ while the world is played
  setCast(voices);
  scope.own(() => setCast({ narrator: '', cast: {} }));
  scope.own(worldClips('forest', CLIPS));
  scene.add(buildGround(160));
  const scenery = buildScenery(scene, L.flora);
  // the arch back to the Great Tree on the central glade (./hub-way.ts): she comes out of it from the hub
  const hubWay = createHubWay(g);
  // the leaf on the stump by the way to the stream: a flight through rings of stars (./leaf-flight-play.ts)
  const leafFlight = createLeafFlight({ g, ws }, scope);
  // a carrot and the rabbit that comes for it (./carrot-play.ts); not drawn from the leaf
  const carrot = createCarrot({ g, ground: groundY, hidden: () => leafFlight.aloft() }, scope);
  buildDecor(scene, L.decor, bridges());
  // no plant inside a boulder of the mysterious stars, nor on Pip's notes; the boulders' walls after the plants are
  // placed, so every plant stays where it grew
  // the kerb of the paths (./kerb.ts): pebbles, mushrooms, leaves, clover and flowers baked into the same cells, after the plants
  const clearOf = [...FRIEND_CLEAR(), { x: STUMP.x, z: STUMP.z, r: STUMP.r + 1.5 }, { x: ROOTS.x, z: ROOTS.z, r: ROOTS_R + 1.5 }, ...NOTE_CLEAR(), ...MYSTERY_ROCKS.map((p) => ({ ...p, r: ROCK_WALL + 0.4 }))];
  // in the winter (WORLD-31 step 4) the flowers, the berries, the leaves and the clover are under the snow: taken out after
  // everything is placed, so every bush and stone stays where it grew
  // in the spring (step 5) the berries of the bushes are not ripe yet: taken out the same way - their triangles are the
  // spring's pack's (the lead's budget of 2026-12-12, ./season-pack.ts)
  // in the autumn (step 7) no flower blooms: the flowers of the undergrowth and of the paths' edges taken out the same way
  const winter = isWinter(), under = winterUnder(L.plants.length), spring = seasonNow.now === 'spring', autumn = seasonNow.now === 'autumn', summer = seasonNow.now === 'summer';
  const flowers = new Set([FLOWERS, L.plants.length + KERB_FLOWERS]);
  const unripe = PLANTS.findIndex((p) => p[0] === 'plants/BushBerries_1');
  // and the ground of Yasen's glades of snowdrops is clear of the undergrowth (a bush stood on them): taken out after
  // placing, as the snow does, so every other plant stays where it grew
  const ashDef = FRIENDS.find((f) => f.id === 'yasen')!;
  const glades = spring ? gladesPlace({ pos: { x: ashDef.x, z: ashDef.z }, def: { heading: ashDef.heading } } as never) : null;
  // in the autumn the ground of Shustrik's boxes of acorns, the same way
  const squirrelDef = FRIENDS.find((f) => f.id === 'shustrik')!;
  // where Shustrik's stash stands once «Жолуді» is done: before him on his left, turned as he is
  const stashAt = { x: squirrelDef.x + Math.sin(squirrelDef.heading) * 1.4 + Math.cos(squirrelDef.heading) * 1.3, z: squirrelDef.z + Math.cos(squirrelDef.heading) * 1.4 - Math.sin(squirrelDef.heading) * 1.3, facing: squirrelDef.heading };
  const acorns = autumn ? acornsPlace({ pos: { x: squirrelDef.x, z: squirrelDef.z }, def: { heading: squirrelDef.heading } } as never) : null;
  // in the summer the ground of Kolyuchka's baskets of berries, the same way (off the maze he guards)
  const hedgehogDef = FRIENDS.find((f) => f.id === 'kolyuchka')!;
  const berries = summer ? berriesPlace({ pos: { x: hedgehogDef.x, z: hedgehogDef.z }, def: { heading: hedgehogDef.heading } } as never) : null;
  const offGlades = (p: { x: number; z: number }) => Math.hypot(p.x - CARROT_AT.x, p.z - CARROT_AT.z) > CARROT_CLEAR && (!glades || Math.hypot(p.x - glades.x, p.z - glades.z) > GLADES_CLEAR)
    && (!acorns || Math.hypot(p.x - acorns.x, p.z - acorns.z) > ACORNS_CLEAR)
    && (!berries || Math.hypot(p.x - berries.x, p.z - berries.z) > BERRIES_CLEAR);
  const undergrowth = buildUndergrowth(scene, [...L.plants, ...kerbGeometries()],
    [...placePlants(undefined, clearOf), ...placeKerb(L.plants.length, clearOf)].filter((p) => (!winter || !under.has(p.k)) && (!spring || p.k !== unripe) && (!autumn || !flowers.has(p.k)) && offGlades(p)),
    flowers);
  for (const p of MYSTERY_ROCKS) colliders.push({ x: p.x, z: p.z, r: ROCK_WALL });
  const fireflies = buildFireflies(scene);
  // the grass of the glades and the paths' edges (./grass.ts): a pool of tufts round her, one draw call
  // (in the winter under the snow: its pool not drawn - a draw call fewer)
  // the carrot's patch is bare: no grass, and nothing of a season on it
  clearOf.push({ ...CARROT_AT, r: CARROT_CLEAR });
  const grass = buildGrass(scene, winter ? [] : placeGrass(clearOf));
  grass.mesh.visible = !winter;
  // the motes of light and the falling leaves round her (./air.ts): points, wrapped in the shader; in the winter snowflakes
  const air = buildAir(scene, seasonNow.now, summerThings());
  // the summer's own things (./summer-things.ts), in the real summer only: wild strawberries in the grass by the paths -
  // none near Kolyuchka's baskets nor in the frame of their task (their berries are counted) - and dragonflies over the
  // stream, hidden while a task of the world is played
  const strawberries = summerThings() ? buildStrawberries(scene, strawberryPlaces(berries), groundY) : null;
  const dragonflies = summerThings() ? buildDragonflies(scene, groundY) : null;
  if (strawberries) scope.own(strawberries.dispose);
  if (dragonflies) scope.own(dragonflies.dispose);
  // the robins on the crowns round the glades and the squirrels between the trees' feet (./critters.ts): no task's
  const critters = buildCritters(g, leafyTrees());
  // butterflies over the glades with no magic too (the liveliness of worlds 2-5): the game's one flock, no draw of their
  // own; added before the magic's (./magic.ts counts its own from the end) and before any task's (truncated from the end)
  const ambientFlies = AMBIENT_BUTTERFLIES.map((z, i) => { const c = ZONES[z], a = i * 2.1; return g.flies.flies[g.flies.add(c.x + Math.cos(a) * 4, c.z + Math.sin(a) * 4, 4, ['#ffd1ec', '#fff2a8', '#bfe8ff', '#e2ccff'][i % 4])]; });
  const flyHome = ambientFlies.map((f) => f.home.y);
  // the magic of the forest (WORLD-09): from the leaves in the save; after what it lights, before the frame moves the fireflies
  // the clouds of the evening (./sky.ts, Л7): one pack, drifting
  const clouds = cloudPack(scene, FOREST_CLOUDS);
  const magic = createForestMagic(g, scope, { sky, fireflies, characters: FRIENDS, clouds: clouds.mesh });
  // the camera reaches a little past the end of the haze, as in the valley of the fairy (src/worlds/fairy/sky.ts
  // VALLEY_FAR): what is cut is of the haze's colour already, and no cell of trees past it is drawn
  const worldFar = g.camera.far;
  g.camera.far = FOREST_FAR; g.camera.updateProjectionMatrix();
  scope.own(() => { g.camera.far = worldFar; g.camera.updateProjectionMatrix(); });
  const gear = createGear(g.heroRig, g.heroRig.gear, [], g.sparks);
  const point = (p: { x: number; z: number }, y = 0) => new THREE.Vector3(p.x, groundY(p.x, p.z) + y, p.z);

  const starMat = new THREE.MeshStandardMaterial({ color: '#ffe066', emissive: '#ffb300', emissiveIntensity: 1.1, roughness: 0.3 });
  const markGeo = new THREE.OctahedronGeometry(0.22);
  const npcs: Npc[] = FRIENDS.map((def) => {
    const actor = new Actor(L.rigs[def.id] ?? figure(def.id));
    const pos = point(def);
    actor.root.position.copy(pos); actor.heading = def.heading; actor.root.rotation.y = def.heading;
    actor.play('Idle');
    if (FIGURE[def.id].h > 0) g.ground.block(def.x, def.z, FIGURE[def.id].r + 0.3);
    const mark = new THREE.Mesh(markGeo, starMat);
    scene.add(actor.root, mark);
    return { def, actor, pos, mark, idle: 'Idle', timer: 0 };
  });
  const bystanders = BYSTANDERS.map((b) => {
    const actor = new Actor(L.rigs[b.id]);
    actor.root.position.copy(point(b)); actor.heading = b.heading; actor.root.rotation.y = b.heading;
    g.ground.block(b.x, b.z, b.r + 0.3);
    actor.play('Idle');
    scene.add(actor.root);
    return actor;
  });
  const finished = (n: Npc) => (ws.quests[n.def.id] ?? 0) >= n.def.steps.length;

  // ----- the heap of leaves the owlet waits under (PLAY-09): gone once it is found -----
  const heap = buildHeap(point(OWLET_HEAP));
  scene.add(heap);
  g.ground.block(OWLET_HEAP.x, OWLET_HEAP.z, 0.2);
  let heapGone = ws.flags[PET_FLAG] === true;
  heap.visible = !heapGone;
  // hide-and-seek with the owlet, its pet now, in the grove (PLAY-60, ./owlet-play.ts): the heap stands again for a game
  const owletPlay = createOwletPlay({ g, ws, heap, chainDone: () => (ws.quests.mudrena ?? 0) >= FRIENDS.find((f) => f.id === 'mudrena')!.steps.length }, scope);
  // the squirrel's prints between the roots (./root-prints.ts)
  const rootPrints = createRootPrints(g, scope, { shustrikDone: () => (ws.quests.shustrik ?? 0) >= FRIENDS.find((f) => f.id === 'shustrik')!.steps.length });
  // Shustrik's accidental forest (./sprouts-play.ts): after his chain; his words of a meeting again tell of it
  // the stream's hop: the first green add/sub star of the day is answered by hopping onto a stump (./hop.ts)
  const hop = createHop({ g, ws }, scope);
  hopNow = hop; scope.own(() => { if (hopNow === hop) hopNow = null; });
  const sprouts = createSprouts({ g, ws, shustrik: npcs.find((n) => n.def.id === 'shustrik')!, kolyuchka: npcs.find((n) => n.def.id === 'kolyuchka')!,
    chainDone: () => (ws.quests.shustrik ?? 0) >= FRIENDS.find((f) => f.id === 'shustrik')!.steps.length,
    again: (keys) => { FRIENDS.find((f) => f.id === 'shustrik')!.again = keys ? [...keys] : SHUSTRIK_AGAIN; } }, scope);

  // ----- the secrets (PLAY-10, ./secrets.ts): the cave, the trampoline's roof, the singing fireflies, the fairy ring, the roots, the room in Shustrik's tree -----
  // the room in Shustrik's tree opens with his chain done (./tree-room.ts)
  const secrets = createForestSecrets(g, scope, L.chest, { hollowOpen: () => { const n = npcs.find((x) => x.def.id === 'shustrik'); return !!n && finished(n); } });
  const npc = (id: string) => npcs.find((n) => n.def.id === id)!;

  // ----- the place of the forest's potion (part C2b of the cauldron, ./burrow.ts): the fireflies light the burrow -----
  const burrow = createBurrow(groundY);
  scene.add(burrow.group);
  scope.own(() => { scene.remove(burrow.group); });
  const burrowPlace = createPotionPlace(g, {
    potion: 'firefly', at: burrow.mouth, r: BURROW_R,
    open: () => {
      burrow.light(true);
      perform(['Crouch'], burrow.mouth);      // she crouches to look into it
      // what she changed and it keeps (PLAY-46): the burrow lit since today - the place persists it right after
      setMark(ws, BURROW_MARK, BURROW_LIT, dayKey(new Date()));
      g.sparks.burst(g.above(burrow.mouth, 0.4), LIT, 50, 4);
      addToStash(save, 'berry', 2);
      g.addStars(5, g.above(hero.root.position, 1.4));
      sfx('chime');
      // the cat is glad (PLAY-48): a word of what lasts - the burrow lit before her -, said in a quiet moment while she is
      // by it; gone on (a scene, a task, another place), it is left unsaid, as a place's word is
      g.speech.later('forest_burrow_lit', 0, { life: Infinity, still: () => { const p = hero.root.position; return Math.hypot(p.x - burrow.mouth.x, p.z - burrow.mouth.z) <= GATHER_R; } });
    },
  });
  burrow.light(burrowPlace.taken());
  let burrowFly = 0;
  // PLAY-48, the burrow, the cauldron and back: `peekAsked` / `bringAsked` - the word waits now; `brought` - told this visit
  let peekAsked = false, bringAsked = false, brought = false;
  /** The potion of the fireflies is hers: in the stock (brewed, not drunk) or acting now. */
  const firefliesHers = () => stock(save, 'firefly') > 0 || left(save, 'firefly') > 0;
  /** The burrow still waits for its fireflies, and the cauldron shows how to brew them. */
  const burrowWaits = () => WORLD_POTIONS.on && !burrowPlace.taken() && shownRecipes(save).some((r) => r.gives === 'firefly');
  /** She is in the ring the eyes are wondered at from: near enough to see them, not at its foot. */
  const inPeekRing = () => { const p = hero.root.position, m = burrow.mouth, r = Math.hypot(p.x - m.x, p.z - m.z); return r >= PEEK_NEAR && r <= PEEK_FAR; };
  /** From the frame: drawn near her while the places are on; with the potion acting, its fireflies gather into it. */
  function burrowUpdate(dt: number, time: number, canMove: boolean) {
    const hp = hero.root.position, d = Math.hypot(hp.x - BURROW.x, hp.z - BURROW.z);
    burrow.show(WORLD_POTIONS.on && d < SHOW_R);
    burrowPlace.update(dt, canMove);
    // someone blinks in the dark burrow; the cat wonders at it once (the place wished: ../../game/potion-wish.ts), and
    // sends her to it when the fireflies are hers - once a visit; a tap on the cat says it again while it shows
    burrow.eyes(d < SHOW_R && !burrowPlace.taken() && eyesOpen(time));
    if (canMove && burrowWaits()) {
      if (!ws.flags.burrow_peek && !peekAsked && !firefliesHers() && inPeekRing()) {
        peekAsked = true;
        g.speech.later('forest_burrow_peek', 5000, { life: Infinity, still: () => inPeekRing() && burrowWaits() && !firefliesHers(), then: (said) => {
          peekAsked = false;
          if (said) { ws.flags.burrow_peek = true; wishPlace(ws, 'forest'); g.persist(); }
        } });
      }
      if (!brought && !bringAsked && firefliesHers() && left(save, 'firefly') === 0) {
        bringAsked = true;
        g.speech.later('forest_burrow_bring', 5000, { life: Infinity, still: () => burrowWaits() && firefliesHers() && left(save, 'firefly') === 0, then: (said) => { bringAsked = false; brought = said; } });
      }
    }
    if (!burrowPlace.taken() && burrowPlace.acting() && d < GATHER_R && (burrowFly += dt) > 0.15) {
      burrowFly = 0;
      g.sparks.burst(g.above(burrow.mouth, 0.3 + Math.random() * 0.6), '#ffd166', 2, 0.5);
    }
  }

  // ----- the leaves that lie in the world (WORLD-08): the step `part` of the owl's and the hedgehog's chains -----
  const leafGeo = new THREE.OctahedronGeometry(0.3, 0).scale(0.7, 1.3, 0.4);
  const leaves = LEAVES.map((l) => {
    const def = FRIENDS.find((c) => c.id === l.owner)!;
    const m = new THREE.Mesh(leafGeo, new THREE.MeshStandardMaterial({ color: def.shard, emissive: def.shard, emissiveIntensity: 0.7, roughness: 0.3 }));
    m.position.copy(point(l.at, 1.0)); m.visible = false;
    scene.add(m);
    return { ...l, mesh: m, step: def.steps.indexOf('part') };
  });
  const waiting = (l: (typeof leaves)[number]) => ws.flags[l.hint] === true && (ws.quests[l.owner] ?? 0) === l.step;
  let stepDone: (n: Npc, k: number) => void = () => {};
  const take = (l: (typeof leaves)[number]) => {
    ws.flags[l.flag] = true; l.mesh.visible = false;
    sfx('chime'); g.sparks.burst(l.mesh.position, '#7ff0b0', 36, 3);
    // the cat names the leaf found, then the chain moves on and its character thanks
    void g.speech.line(l.found, 'story').then(() => stepDone(npc(l.owner), l.step));
  };
  const part: WorldTask = {
    skill: 'count',     // a step of no skill: the conversation reads the skill of a task it runs, never of this one
    start: (n) => { const l = leaves.find((x) => x.owner === n.def.id); if (l) { ws.flags[l.hint] = true; g.persist(); } },
    active: () => leaves.some(waiting),
    owner: () => leaves.find(waiting)?.owner ?? null,
  };

  const stage = createStage(g, () => g.speech.caption(null));
  // Pip's notes 5-8 (Season 2, part G3, src/game/notes-world.ts): once he is met; a tap opens the note on the panel, a
  // note that sends her looking leaves a bookmark to walk to (no plant grows on either: ./notes.ts NOTE_CLEAR)
  const notes = worldNotes(g, NOTE_PLACES, scope, stage);
  // the cut-scenes (WORLD-13, ./story.ts): the way in at the first entry (src/game/start.ts enterWorld), the Emerald after the finale
  const story = setStories(g, FOREST_STORIES, scope); // the heroine's own frames (./story.ts)
  // The tasks played in the world (PLAY-01): opened in their frame by the shared player, their taps and time from below.
  const player = worldTaskPlayer(g, scope);
  // Mudrena's steps (WORLD-16): the row rises across, before the hollow of her tree, the mushrooms on the ground toward
  // the child; the number series, every level
  const stepsTask: WorldTask = {
    skill: 'series', inWorld: () => true,
    run: (n, level) => {
      const d = Math.hypot(OWL_TREE.x - n.pos.x, OWL_TREE.z - n.pos.z) || 1, ux = (OWL_TREE.x - n.pos.x) / d, uz = (OWL_TREE.z - n.pos.z) / d;
      // the row across, between her and her tree: the child looks at it with the hollow behind
      const mid = Math.max(1.8, d - 2.2);
      const at = { x: n.pos.x + ux * mid, z: n.pos.z + uz * mid, facing: Math.atan2(ux, uz) };
      return player.play(showStepsInWorld(scene, generateSteps(level, g.rng), at, g.hooksFor(n.def.emoji), { groundY, reach: g.touch ? 70 : 46, scope }));
    },
  };
  // Shustrik's nuts (WORLD-15): found by the tracks, then the question of counting them
  const nuts = createNutsSearch(g);
  scope.own(() => nuts.tracks.dispose());
  // Kolyuchka's maze (WORLD-14): walked through in the background; its end puts the fifth leaf just past it, waiting
  const mazeLeaf = leaves.find((l) => l.owner === 'kolyuchka')!;
  // walked through before (its end marks the leaf's hint): the maze stands with every row full
  const maze = createMaze(g, () => ws.flags[mazeLeaf.hint] === true);
  scope.own(() => maze.dispose());
  const mazeTask: WorldTask = {
    skill: maze.skill, active: maze.active, owner: maze.owner, reask: maze.reask,
    start: (n, done) => maze.start!(n, () => { ws.flags[mazeLeaf.hint] = true; done(); }),
  };
  const tasks: Record<string, WorldTask> = { part, [STEPS]: stepsTask, [TRACKS]: nuts, [MAZE]: mazeTask };
  const wrongTasks = worldTaskProblems(forest.worldTasks, tasks);
  if (wrongTasks.length) throw new Error(`the forest: ${wrongTasks.join('; ')}`);
  // Shustrik's request of the winter, «Сліди на снігу» (./winter-request.ts): his nuts in the snow, then whose prints
  const winterAsk = createWinterRequest(g, scope, (show) => player.play(show));
  // Yasen's request of the spring, «Підсніжники» (./spring-request.ts): two glades of snowdrops before him
  const springAsk = createSpringRequest(g, scope, (show) => player.play(show), glades);
  // Shustrik's request of the autumn, «Жолуді» (./autumn-request.ts): boxes of ten acorns before him; the winter's in the winter
  const autumnAsk = createAutumnRequest(g, scope, (show) => player.play(show), acorns);
  // Kolyuchka's request of the summer, «Ягоди» (./summer-request.ts): how many berries go into the second basket; solved,
  // his two full baskets stand by him (./summer-things.ts) - at once and at every entry of the summer after
  const basketsAt = basketsBeside(hedgehogDef);
  const baskets = () => {
    scope.own(buildBerryBaskets(scene, basketsAt, groundY).dispose);
    for (const b of basketsAt) colliders.push({ x: b.x, z: b.z, r: 0.45 });
    return true;
  };
  let basketed = summer && save.year?.stickers?.[SUMMER_KEY] === true && baskets();
  const summerAsk = createSummerRequest(g, scope, (show) => player.play(show), berries, () => { basketed ||= baskets(); });
  const dialogue = createDialogue(g, stage, { characters: FRIENDS, lines: LINES, tasks, trades: TRADES, wings: WINGS, season: { shustrik: autumn ? autumnAsk : winterAsk.ask, yasen: springAsk, kolyuchka: summerAsk } });
  stepDone = dialogue.stepDone;

  // ----- the tour, the finale -----
  const flyover = setTour(g, { path: FOREST_FLYOVER, visited: () => ws.flags[TOUR] === true, mark: () => { ws.flags[TOUR] = true; g.persist(); } });
  const altar = point(ALTAR);
  const emerald = new THREE.Mesh(new THREE.OctahedronGeometry(0.6), new THREE.MeshStandardMaterial({ color: '#5fe39a', emissive: '#2fbf6a', emissiveIntensity: 0.9, roughness: 0.25 }));
  emerald.position.copy(altar).setY(altar.y + 2.6);
  scene.add(emerald);
  // the finale's few seconds run in game time, counted down by the frame (./index.ts update)
  let finaleOn = false, finaleLeft = 0, finaleEnd: (() => void) | null = null;
  const tourItem = marked(ws, { kind: 'flyover', id: TOUR, how: 'auto', active: () => flyoverOf(g)?.active === true });
  const leafItems = LEAVES.map((l) => marked(ws, { kind: 'part', id: l.flag, how: 'walk', at: { x: l.at.x, z: l.at.z } }));
  // the finale waits for the chains, the tour and the leaves; the pet and the secrets are the child's own, never needed
  const secretItems = FOREST_SECRETS.map((id) => marked(ws, { kind: 'secret', id, how: id === CAVE_FLAG || id === SONG_FLAG || id === HOLLOW_FLAG ? 'act' : 'walk', at: secrets.at[id], ...(id === HOLLOW_FLAG ? { after: ['shustrik'] } : {}) }));
  const before = [...declared(g).filter(finaleWaits), tourItem, ...leafItems];
  const finaleItem = marked(ws, { kind: 'finale', id: FINALE, how: 'act', at: { ...ALTAR }, after: before.map((i) => i.id), active: () => finaleOn });
  const all = [...before, finaleItem];
  // a scene goes on frame by frame with a tap (src/game/story.ts): the child's taps, the walkthrough's too
  const sceneOn = (id: string) => () => story.active && story.id === id;
  const introItem = marked(ws, { kind: 'scene', id: 'story_intro', how: 'tap', active: sceneOn('story_intro') });
  const emeraldItem = marked(ws, { kind: 'scene', id: 'story_emerald', how: 'tap', after: [FINALE], active: sceneOn('story_emerald') });
  const own: readonly WorldItem[] = [introItem, tourItem, ...leafItems, ...secretItems, finaleItem, emeraldItem, ...potionItems(ws, 'forest', burrowFoot())];
  const restore = () => playScene(stage, 'forest finale', async () => {
    finaleOn = true;
    g.cam.focus = g.above(altar, 2);
    sfx('fanfare');
    g.sparks.burst(g.above(altar, 2.6), '#7ff0b0', 60, 5);
    const whole = g.speech.line('forest_emerald_whole', 'story');
    await new Promise<void>((done) => { finaleLeft = 2; finaleEnd = done; });
    ws.final = true; g.persist();
    await whole;
    // the trees of a forest that speaks again, together (the old ash's voice), then the cat's last words
    await g.speech.line('yasen_chorus', 'story', 0, '🌳');
    await g.speech.line('forest_final_text', 'story');
    finaleOn = false; g.cam.focus = null;
  }).then(() => afterFinale(g, () => {
    const shown = playStory(g, 'story_emerald');
    if (storyOf(g)?.active) standFor(g, AFTER_FINALE, STUMP);
    return shown;
  }, 'forest_free'));

  // the forest's winter (WORLD-31 step 4): snow on what faces the sky, once everything stands - the heroine, the cat, the
  // residents and the room in Shustrik's tree stay as they are - a light of the snow from below, and the things of the
  // winter in one draw call (./winter-pack.ts)
  if (winter) {
    for (const o of scene.children) if (o instanceof THREE.HemisphereLight) { o.color.set(WINTER_SKY_LIGHT); o.groundColor.set(WINTER_GROUND_LIGHT); }
    const p = new THREE.Vector3();
    coverScene(scene, (o) => o === hero.root || o === g.cat.root || (o.getWorldPosition(p), inTreeRoom(p.x, p.z)));
    const sq = FRIENDS.find((f) => f.id === 'shustrik')!;
    buildWinterPack(scene, { groundY, center: ZONES.center, clear: clearOf,
      nuts: save.year?.stickers?.[WINTER_KEY] === true ? { x: sq.x + WINTER_NUTS.dx, z: sq.z + WINTER_NUTS.dz } : null });
  } else if (spring) {
    // the spring (step 5): the leaves the scenery marked bloom (./scenery.ts), the same things passed as in the winter; the
    // things of the spring in one draw call (./season-pack.ts): snowdrops at the roots, the Oak's catkins, Yasen's ring
    const p = new THREE.Vector3();
    coverScene(scene, (o) => o === hero.root || o === g.cat.root || (o.getWorldPosition(p), inTreeRoom(p.x, p.z)));
    const ash = FRIENDS.find((f) => f.id === 'yasen')!;
    // no clump of snowdrops on Yasen's glades: they are counted there
    buildSpringPack(scene, { groundY, clear: glades ? [...clearOf, { x: glades.x, z: glades.z, r: GLADES_CLEAR }] : clearOf, ring: save.year?.stickers?.[SPRING_KEY] === true ? { x: ash.x, z: ash.z } : null });
  } else if (autumn) {
    // the autumn (step 7): the leaves the scenery marked turn yellow and red, the same things passed; the things of the
    // autumn in one draw call (./season-pack.ts): acorns round the Oak, heaps of leaves and mushrooms, pumpkins by the way
    // in, Shustrik's stash of boxes once «Жолуді» is done (on his left, before him)
    const p = new THREE.Vector3();
    coverScene(scene, (o) => o === hero.root || o === g.cat.root || (o.getWorldPosition(p), inTreeRoom(p.x, p.z)));
    buildAutumnPack(scene, { groundY, clear: acorns ? [...clearOf, { x: acorns.x, z: acorns.z, r: ACORNS_CLEAR }] : clearOf,
      stash: save.year?.stickers?.[AUTUMN_KEY] === true ? stashAt : null });
  }
  // the card of the Oak in the spring and the autumn (the map of the year, B1 and B2: src/game/year-map.ts CUSTOMS): met at its foot
  const oakCard = spring ? 'oak_spring' : autumn ? 'oak_autumn' : null;
  const meetOak = () => {
    if (!oakCard || !seasonsHere() || save.year?.customs?.[oakCard] === true) return;
    if (Math.hypot(hero.root.position.x - ZONES.oak.x, hero.root.position.z - ZONES.oak.z) > OAK_MEET) return;
    if (meetCustom(save, oakCard)) g.persist();
  };

  // the cat's word of the season - the snow of the winter, the blossom and the snowdrops of the spring - once a season of
  // the forest, as soon as the pack of the seasons is here (its text and clip are the pack's): a word of an event (a quiet
  // moment), kept said in the save by the season's key (`forest:<season>`); none in the summer, the forest's usual look
  const wordSeason = seasonNow.now, wordKey = `forest:${wordSeason}`;
  let winterAsked = wordSeason === 'summer' || save.year?.said?.[wordKey] === true;
  const winterWord = () => {
    if (winterAsked || !seasonsHere()) return;
    winterAsked = true;
    g.speech.later(`forest_${wordSeason}` as SpokenKey, 2500, {
      life: Infinity,
      offer: 'world', then: (said) => { if (!said) { winterAsked = false; return; } const year = save.year ??= {}; year.said = { ...year.said, [wordKey]: true }; g.persist(); },
    });
  };

  const errands = createErrands(g, scope, npcHost(npcs, ERRANDS, () => ws.final));
  return {
    frame: {
      spots: [
        // «Подай знак!» of hide-and-seek before them all - anywhere in the grove while the owlet hides, any other button wins
        owletPlay.spot,
        ...npcs.map((n) => {
          const spot = talkSpot(n, () => finished(n), () => { void dialogue.talk(n); });
          // the squirrel's and the hedgehog's talk is off while the walk of the accidental forest moves them
          return n.def.id === 'shustrik' || n.def.id === 'kolyuchka' ? { ...spot, on: () => !sprouts.moves(n.def.id) && spot.on() } : spot;
        }),
        // «🌱 Пересадити» by the sprout on his tracks, «🌱 Посади тут» by the three places (./sprouts-play.ts)
        ...sprouts.spots,
        { pos: altar, r: ALTAR_R, label: 'place', on: () => !finaleItem.done() && ready(finaleItem, all), run: () => { void restore(); } },
        hubWay.spot,
        ...leafFlight.spots,
        ...carrot.spots,
        pip.spot(),
        ...secrets.spots,
        ...notes.spots,
        // the errand of the day (src/game/errand-play.ts) last: by the one it is for «Віддати» stands over the talk while she carries
        ...errands.spots,
      ],
      // a firefly of the hollow while they wait for her, else the tasks played in the world
      tap: (screenDist) => secrets.tap(screenDist) || player.tap(screenDist) || critters.tap(screenDist),
      afterMove: (time, grounded) => gear.update(time, grounded),
      update: (dt, time, canMove) => {
        errands.update(dt, time, canMove);
        pip.update(dt, time, canMove);
        starLanes.update(dt, time, canMove);
        leafFlight.update(dt);
        carrot.update(dt);
        burrowUpdate(dt, time, canMove);
        notes.update(dt, time, canMove);
        const hp = hero.root.position;
        for (const n of npcs) {
          if (!sprouts.moves(n.def.id)) n.actor.face(Math.hypot(n.pos.x - hp.x, n.pos.z - hp.z) < 7 ? Math.atan2(hp.x - n.pos.x, hp.z - n.pos.z) : n.def.heading, dt, 3);
          n.mark.visible = !finished(n) && !g.busy;
          n.mark.rotation.y = time * 2;
          n.mark.position.set(n.pos.x, n.pos.y + Math.max(1.4, FIGURE[n.def.id].h + 0.7) + Math.sin(time * 2.5) * 0.15, n.pos.z);
          n.actor.update(dt);
        }
        for (const a of bystanders) a.update(dt);
        magic.update(dt);
        // the owlet found: its heap flies apart
        if (!heapGone && ws.flags[PET_FLAG] === true) {
          heapGone = true; heap.visible = false;
          g.sparks.burst(heap.position.clone().setY(heap.position.y + HEAP_H), '#e08a3a', 40, 3);
        }
        owletPlay.update(dt, time, canMove);
        heap.visible = !heapGone || owletPlay.on();
        rootPrints.update();
        sprouts.update(dt, time);
        hop.update(dt);
        fireflies.update(time, g.camera.position);
        // what lives of no task keeps off the place of a task open in the world (tools/world-pass.mjs insideProblems)
        const task = worldTaskOf(g);
        critters.update(dt, task);
        // a butterfly whose round comes near the task's place: its home under the ground while the task is open
        for (const [i, f] of ambientFlies.entries()) f.home.y = flyHome[i] - (task && task.center.distanceTo(f.home) < Math.hypot(task.extent.side, task.extent.depth) + f.r + 2 ? 100 : 0);
        nuts.update(dt, time, canMove);
        winterAsk.update(dt, time, canMove);
        winterWord();
        meetOak();
        secrets.update(dt, time, canMove);
        maze.update(dt, time, canMove);
        for (const l of leaves) {
          l.mesh.visible = waiting(l);
          if (!l.mesh.visible) continue;
          l.mesh.rotation.y = time * 1.4;
          if (canMove && Math.hypot(hp.x - l.at.x, hp.z - l.at.z) < TAKE_R) take(l);
        }
        if (finaleEnd && (finaleLeft -= dt) <= 0) { const done = finaleEnd; finaleEnd = null; done(); }
        emerald.visible = ws.final;
        emerald.rotation.y = time;
      },
      // Pip's command she walks to leads over everything else while it runs (its sparkles only at its last rung)
      goal: pip.goal(() => {
        const errand = errands.goal();
        if (errand) return errand;
        const nut = nuts.goal() ?? winterAsk.goal() ?? maze.goal();
        if (nut) return nut;
        // the fireflies hers and the burrow dark (PLAY-48): the sparkles lead to it, the step she brewed them for
        if (burrowWaits() && firefliesHers()) return burrow.mouth;
        const l = leaves.find(waiting);
        if (l) return l.mesh.position;
        const n = npcs.find((x) => !finished(x));
        if (n) return n.pos;
        // the easel when every piece is found and the picture not set (src/game/easel.ts): after the friends, before the finale
        return g.easel.goal() ?? (finaleItem.done() ? errands.invite() : altar);
      }),
      animate: (dt, time) => { clouds.update(dt); flies.update(time); player.update(time); hubWay.update(time); secrets.animate(dt); },
      focusDist: () => 6.5,
      beforeRender: (hp) => { sky.sun.position.copy(hp).add(sky.sunOffset); sky.sun.target.position.copy(hp); scenery.shadows(hp.x, hp.z); undergrowth.near(hp.x, hp.z); grass.near(hp.x, hp.z, worldTaskOf(g)); air.update(hp, g.renderer, g.camera); strawberries?.near(hp.x, hp.z, g.camera); if (dragonflies) dragonflies.mesh.visible = !worldTaskOf(g) && dragonflies.seen(hp.x, hp.z); },
    },
    debug: {
      npcs,
      // the tour as the first world's: played without a mark, its points with the moment each is passed, its player
      // gear: the heroine's items (src/game/gear.ts), put on by the pictures of the trade's gifts as in the first world
      // burrow: the place of the forest's potion (./burrow.ts, part C2b of the cauldron) - where, its mouth's heading
      // episodes: the world's (tools/world-pass.mjs step 4e) - hide-and-seek with the owlet (PLAY-60)
      more: { errands: errands.debug, hop: hop.debug, leafFlight: leafFlight.debug, carrot: carrot.debug, episodes: [owletEpisode(owletPlay), sproutsEpisode(sprouts, FRIENDS.find((f) => f.id === 'shustrik')!)], sprouts: sprouts.debug, rootPrints: rootPrints.debug, gear, burrow: { ...BURROW, shown: () => burrow.group.visible, colour: () => burrow.colour(), looking: () => burrow.looking(), mouth: { x: burrow.mouth.x, z: burrow.mouth.z }, peek: [PEEK_NEAR, PEEK_FAR], goal: () => burrowWaits() && firefliesHers() }, flyoverPlayer: flyover, flyover: () => { void tour(g, { record: false }); }, flyoverPoints: FOREST_FLYOVER.points.map((p, i) => ({ ...p, t: flyover.times[i] })),
        // Pip (Season 2, src/game/pip-world.ts): shown, his mark, the step of his request, the pieces; start() taps him
        pip: pip.debug,
        // the winter's step of the pass (tools/world-pass.mjs 5c): Shustrik's request in two talks - the nuts by the prints
        // and «скільки?» first (`first`), then «чиї сліди?» in the world; the heaviest point of the plan of the seasons
        // (the centre looking at the village) and the frozen stream
        winterCheck: { key: WINTER_KEY, resident: 'shustrik', task: 'whose', first: { state: () => winterAsk.state, cheat: () => winterAsk.cheat() }, spots: [
          { name: 'season-winter-village', where: 'the centre towards the village', x: ZONES.center.x - 6, z: ZONES.center.z - 1 },
          { name: 'season-winter-stream', where: 'the frozen stream', x: ZONES.stream.x - 2, z: ZONES.stream.z - 3 },
        ] },
        // the other seasons' steps of the pass (tools/world-pass.mjs 5c, `seasonChecks`): the spring - Yasen's snowdrops
        // in the world on level 3 and on the card on 4, the heaviest point with the spring's pack and without the berries,
        // the Old Oak in catkins (its card)
        seasonChecks: {
          spring: { key: SPRING_KEY, resident: 'yasen', task: 'glades', levels: { skill: 'compare', world: 3, card: 4 }, spots: [
            { name: 'season-spring-village', where: 'the centre towards the village', x: ZONES.center.x - 6, z: ZONES.center.z - 1 },
            { name: 'season-spring-oak', where: 'the Old Oak in catkins', x: ZONES.oak.x, z: ZONES.oak.z + OAK_MEET + 3, look: ZONES.oak },
          ] },
          // the autumn - Shustrik's boxes of acorns in the world (to level 8 of «Лічба»), the heaviest point with the
          // autumn's pack, the Old Oak with its acorns (its card)
          // what was made seen from 3 m before the stash
          autumn: { key: AUTUMN_KEY, resident: 'shustrik', task: 'harvest',
            kept: { x: stashAt.x + Math.sin(stashAt.facing) * 3, z: stashAt.z + Math.cos(stashAt.facing) * 3, look: { x: stashAt.x, z: stashAt.z } }, spots: [
            { name: 'season-autumn-village', where: 'the centre towards the village', x: ZONES.center.x - 6, z: ZONES.center.z - 1 },
            { name: 'season-autumn-oak', where: 'the Old Oak and its acorns', x: ZONES.oak.x, z: ZONES.oak.z + OAK_MEET + 3, look: ZONES.oak },
          ] },
          // the summer - the forest's usual season, no word of the cat: Kolyuchka's baskets of berries in the world (to the
          // top level of «Склад числа»), the heaviest point, the Old Oak; what was made - his two full baskets, a mesh of
          // their own, seen from 3 m before him
          summer: { key: SUMMER_KEY, resident: 'kolyuchka', task: 'compose', word: false, mesh: SUMMER_MADE,
            kept: { x: hedgehogDef.x + Math.sin(hedgehogDef.heading) * 3, z: hedgehogDef.z + Math.cos(hedgehogDef.heading) * 3, look: { x: hedgehogDef.x, z: hedgehogDef.z } }, spots: [
            { name: 'season-summer-village', where: 'the centre towards the village', x: ZONES.center.x - 6, z: ZONES.center.z - 1 },
            { name: 'season-summer-oak', where: 'the Old Oak', x: ZONES.oak.x, z: ZONES.oak.z + OAK_MEET + 3, look: ZONES.oak },
          ] },
        },
        // the signpost (LEARN-40, src/game/signpost-world.ts): start(level, id?) sets a post at SIGN_POST, state(), solve/wrong/close
        signpost: signpostDebug(g, scope, SIGN_POST),
        // Pip's notes (src/game/notes-world.ts): shown, found (save.notes), the bookmark waiting, their places; read(id) taps
        // one, find(id) - she has come to its bookmark
        notes: notes.debug,
        // the map as the measurements of the grey build read it (tools/forest-grey.mjs): its stretch, zones, paths, landmarks
        // `arrival`: where she comes out of the arch of the Great Tree on the central glade (./hub-way.ts FROM_HUB) - the
        // place a child stands on that glade; its middle is the arch itself (tools/forest-grey.mjs: the sights from there)
        forestMap: { scale: SCALE, zones: ZONES, paths: PATHS, landmarks: LANDMARKS, route: ROUTE, arrival: FROM_HUB, ground: (x: number, z: number) => groundY(x, z) },
        // the maze that stands now (WORLD-14): its paths and forks, where she is in it - for its pictures and its time on foot
        forestMaze: maze,
        // what the walkthrough reports of the forest (tools/forest-pass.mjs): the rows of the maze, full by jumps, and the
        // stones of its wrong ways that hopped back (the customer's word of 2026-11-26)
        worldCheck: () => {
          const s = maze.show, n = maze.spec.forks.length;
          // and the cat's word of the glowing path, which the second wrong way at a fork asks for (VOICE-17)
          return { maze: { forks: n, filled: s?.filled ?? 0, rings: Array.from({ length: n }, (_, k) => s?.ringShown(k) ?? false).filter(Boolean).length, ...(s?.count ?? { fills: 0, refusals: 0 }),
            glowAsked: maze.glowWord.asked, glowSaid: maze.glowWord.said } };
        },
        // the cut-scenes' player (./story.ts): the tools skip a scene on the way (tools/hub-grey.mjs, tools/forest-grey.mjs)
        story,
        // a place to sit up high for the walkthrough (src/game/perch.ts, tools/world-pass.mjs): the roof of the mushroom house
        perchAt: secrets.debug.roof,
        // the magic of the forest (WORLD-09): `magic.value` shown, `magic.target` the save's; setMagic(v) shows v at once, null the save's
        magic, setMagic: (v: number | null) => magic.set(v),
        // the secrets (./secrets.ts): where each is found and where it stands, for their pictures and their draw calls
        forestSecrets: { at: secrets.at, look: { cave: secrets.debug.chest, hollow: secrets.debug.hollow.door.tree }, middle: { cave: CAVE, bounce: secrets.debug.roof, fireflies: SONG_TREE, ring: FAIRY_RING, roots: ROOTS, hollow: secrets.debug.hollow.door.tree }, song: secrets.debug.song, trampoline: secrets.debug.trampoline, heap: OWLET_HEAP, hollow: { in: secrets.debug.hollow.room.doorIn, middle: { x: TREE_ROOM.x, z: TREE_ROOM.z }, inside: secrets.debug.hollow.inside } } },
      talk: (id) => { void dialogue.talk(npc(id)); },
      // a leaf waiting in the world: the heroine is put on it (the walkthrough's way to the step `part`)
      // a task in the world open: its right move (the walkthrough's door); else a leaf waiting in the world
      cheatWorld: () => { if (worldTaskDoor(g).solve()) return 'world task'; const s = secrets.cheat(); if (s) return s; if (nuts.cheat()) return 'tracks'; if (winterAsk.cheat()) return 'winter tracks'; if (maze.cheat()) return 'maze'; const l = leaves.find(waiting); if (!l) return ''; hero.root.position.set(l.at.x, groundY(l.at.x, l.at.z), l.at.z); return 'part'; },
    },
    book: {
      parts: () => npcs.map((n) => ({ color: n.def.shard, icon: n.def.emoji, got: finished(n) })),
      stats: () => [{ icon: '⭐', label: 'col_stars', value: String(save.stars) }],
    },
    lines: LINES,
    hud: () => `${npcs.filter(finished).length}/${npcs.length}`,
    gear,
    items: () => own,
    glimmer: () => secrets.glimmer(),
  };
}

/** The heap of leaves over the owlet: a few flat lumps in the grove's orange, one mesh (one draw call). */
function buildHeap(at: THREE.Vector3): THREE.Mesh {
  const lumps: THREE.BufferGeometry[] = [];
  const LUMPS = [[0, 0, 1], [0.32, 0.1, 0.7], [-0.28, 0.22, 0.75], [0.05, -0.33, 0.7], [-0.12, 0.02, 0.6]] as const;
  for (const [x, z, k] of LUMPS) {
    const r = HEAP_R * k;
    lumps.push(new THREE.IcosahedronGeometry(r, 1).scale(1, HEAP_H / r * (k === 1 ? 1 : 0.7), 1).translate(x, 0, z));
  }
  const geo = mergeGeometries(lumps, false)!;
  const m = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color: '#c8702a', roughness: 0.95, flatShading: true }));
  m.position.copy(at); m.name = 'owlet-heap';
  m.castShadow = false; m.receiveShadow = true;
  return m;
}

/** The Enchanted Forest: listed in src/worlds/index.ts in every build (published 2026-11-24). */
export const forest: WorldDef<ForestModels, WorldSky> = {
  id: 'forest',
  shelf: 1,
  spawn: SPAWN,
  // out of the arch of the Great Tree on the central glade, from the hub (./hub-way.ts); else at the spawn
  arrive: arriveFrom,
  ground,
  characters: FRIENDS,
  worldTasks: WORLD_TASKS,
  strings,
  music: MUSIC,
  sky: buildSky,
  load: loadForest,
  build: buildForest,
  // PLAY-10: the six secrets (./secrets.ts); the cave's chest is the world's chest (PLAY-08)
  collect: COLLECT,                  // cones and bilberries (PLAY-25, ./collect.ts), the pieces of its picture (PLAY-29)
  easel: EASEL,                      // where she sets those pieces (./layout.ts)
  mystery: { spots: MYSTERY_SPOTS, showR: MYSTERY_SHOW_R, play: (star, level) => hopNow?.play(star, level) ?? null },   // the mysterious stars (PLAY-24, ./layout.ts, ./hiding.ts)
  daily: { places: DAILY_PLACES },   // the find of the day (PLAY-26)
  enPlaces: EN_PLACES,               // the places of Pip's commands (LEARN-23, ./en-places.ts)
  readPlaces: READ_PLACES,           // the places a signpost or a scroll can name (LEARN-40, ./read-places.ts)
  secrets: FOREST_SECRETS,
  chest: CAVE_FLAG,
  // PLAY-09: the owlet, under its heap in the squirrel grove once Mudrena's chain is done
  pet: { species: 'owlet', at: OWLET_HEAP, after: 'mudrena', found: 'forest_pet_found', follow: 'forest_pet_follow' },
};
