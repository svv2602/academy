import * as THREE from 'three';
import { magicWordDue } from '../../game/magic';
import { lighten } from '../../game/own-tale';
import { moveAll, type OldChain } from '../../game/chains';
import { gltf, rig, type Rig } from '../../core/assets';
import { setCast, sfx, speaking } from '../../core/audio';
import { worldClips } from '../../core/voice';
import type { Save } from '../../core/save';
import { Actor } from '../../game/actor';
import { talkSpot } from '../../game/talk-spot';
import { loadFailed } from '../../game/boot';
import { createStage, type Game } from '../../game/context';
import { declared, finaleWaits, marked, ready } from '../../game/describe';
import { createDialogue } from '../../game/dialogue';
import { flyoverOf, setTour, tour } from '../../game/flyover';
import { createGear } from '../../game/gear';
import { swimming } from '../../game/player';
import type { WorldScope } from '../../game/scope';
import { createStarLanes } from '../../game/star-lanes';
import { LANES } from './lanes';
import { DOLPHIN_KEEP, inDolphinWay } from './dolphin';
import { arriveFrom, createHubWay } from './hub-way';
import { createDolphin, dolphinEpisode } from './dolphin-play';
import { createRings } from './rings-play';
import { loadOwnPets } from '../../game/pets';
import { playScene } from '../../game/stage';
import { createSeaSchool, schoolEpisode } from './school-play';
import { playStory, setStories } from '../../game/story';
import type { BuiltWorld, CharacterDef, MusicParams, Npc, WorldDef, WorldItem, WorldLines, WorldSky, WorldTask } from '../../game/world';
import { waterOf } from '../../game/water';
import { worldTaskDoor, worldTaskOf } from '../../game/worldtasks/core';
import { worldTaskPlayer, worldTaskProblems } from '../../game/worldtasks/play';
import { SEA_FLYOVER } from './flyover-path';
import { HOLD_TOLD, createSeaHold, holdOf } from './hold';
import { CABIN, CORAL_NEST, EASEL, HALF, LANDMARKS, LOOKOUT, MYSTERY_SPOTS, PATHS, ROUTE, SCALE, SHIP, SPAWN, THRONE, ZONES, nearTreeArch } from './layout';
import { buildScenery } from './scenery';
import { WINTER_RAY_COLOUR, buildRays, buildSurface } from './sea-light';
import { isWinter, season as seasonOfPlace, seasonAsked, uSnow } from '../../game/season';
import { seasonsHere } from '../../game/season-pack';
import { generate as generateOrder } from '../../game/tasks/order';
import { buildLanternGarland, showLanternsInWorld, type LanternsPlace } from './lanterns';
import { HEAPS_TOP, buildShellRing, generateHeaps, heapThings } from './heaps';
import { STORM_TOP, buildCrabShelf, buildStormLeaves, buildStormLitter, generateStorm, stormThings } from './storm';
import { FRY_TOP, buildSwimmingFry, clearAbout, fryThings, generateFry, type Swim } from './fry';
import { showNumberBubblesInWorld } from './number-bubbles';
import { bare, buildFloorLife } from './floor';
import { CLEAR, SUMMER_CAUSTICS, SUMMER_RAY_COLOUR, SUMMER_RAY_GAIN, beachPlaces, buildBeach, butterflyGeometry } from './summer-things';
import { buildBigOnes } from './big';
import { LOCK, createLock } from './lock';
import { CORALS, createCoralsSearch } from './corals';
import { generateHalf, showHalfInWorld, type HalfPlace } from '../../game/worldtasks/half-show';
import { strings } from './strings';
import { voices } from './voices';
import CLIPS from './clips.json';
import { buildGround, colliders, ground } from './terrain';
import { createSeaCreatures } from './creatures';
import { createWayside } from './wayside';
import { createYardShell } from './yard-shell';
import { buildBubbles } from './bubbles';
import { WINTER_SUN_COLOUR, createSeaMagic } from './magic';
import { SEA_STORIES } from './story';
import { COLLECT, DAILY_PLACES } from './collect';
import { TRADES } from './trade';
import { CHEST_FLAG, SEA_SECRETS, SECRET_HOW, createSeaSecrets } from './secrets';
import { createVoyagePlay, voyageEpisode } from './voyage-play';
import { voyageOf } from './voyage';
import { markOf } from '../../game/marks';
import { createSeaPotion, deepFoot } from './potion';
import { potionItems } from '../../game/potion-item';
import { worldPip } from '../../game/pip-world';
import type { SpokenKey } from '../../ui/strings';
import { worldGrandpa, type WorldGrandpa } from '../../game/grandpa-world';
import { EN_GIVEN, EN_PLACES, PIP_PLACE, READ_PLACES, buildBigShells } from './en-places';
import { SEA_FIGURES, SEA_MODELS } from '../residents';
import type { WingsOffer } from '../../game/world-wings';
import { createErrands, npcHost } from '../../game/errand-play';
import { finaleWord } from '../../game/explore-lead';
import { ERRANDS } from './errands';

/** The key of the winter of the sea in the map of the year (`save.year`): its sticker, the cat's word said. */
export const WINTER_KEY = 'sea:winter';
/** The key of the spring of the sea: its sticker, the cat's word said. */
export const SPRING_KEY = 'sea:spring';
/** The key of the summer of the sea: its sticker (the summer is the sea's own look, the cat does not greet it). */
export const SUMMER_KEY = 'sea:summer';
/** m from Khvylia to the middle of the two heaps of shells of her request. */
const HEAPS_AT = 4.4;
/** The key of the autumn of the sea: its sticker, the cat's word said. */
export const AUTUMN_KEY = 'sea:autumn';
/** m from Kleshnya to the middle of the things the storm has thrown about before him. */
const STORM_AT = 4.6;
/** m about that place in which the storm's litter does not lie: only the things of the request are there. */
const STORM_CLEAR = 8;
/** The light from above in the winter (WORLD-31): colder and whiter; the water and its haze stay (the customer's). */
export const WINTER_HEMI = { sky: '#e4f0ff', ground: '#cfd8e8' } as const;
/** m from Iskorka to the middle of the rows of her lanterns; the lanterns play «Числовий ряд» to level 5 (no round tens). */
const LANTERNS_AT = 4.4, LANTERNS_TOP = 5, LANTERNS_COUNT = 5;
/** m back from a request's things, away from its resident: where she waits during it, out of its frame. */
const WATCH_AWAY = 7;
/** m from Bulk to the middle of the two schools of fry of his request. */
const FRY_AT = 4.4;
/** m about the fry of the request in which no coral or flower stands while it is played. */
const CLEAR_R = 6;
/** A place `ahead` m before her as she comes in (she looks toward -z) and `right` m to her right. */
const before = (ahead: number, right: number) => ({ x: SPAWN.x + right, z: SPAWN.z - ahead });
/** The schools of fry that swim about in the spring (WORLD-31): three just past the way in - the sign of the season seen
 * at once -, then over the reef, by the square, the garden, the grotto and the trench (where she may come back in). */
export const SPRING_FRY: readonly Swim[] = [
  { ...before(4.5, -3), y: 1.3, r: 1.4, n: 10, size: 2.3 },
  { ...before(6.5, 3.5), y: 1.6, r: 1.6, n: 12, size: 2.3 },
  { ...before(11, -0.5), y: 1.8, r: 2.2, n: 12, size: 2.3 },
  { x: ZONES.reef.x - 4, y: 1.4, z: ZONES.reef.z - 3, r: 2.6, n: 12 },
  { x: ZONES.square.x + 5, y: 1.7, z: ZONES.square.z + 4, r: 3, n: 12 },
  { x: ZONES.garden.x - 3, y: 1.3, z: ZONES.garden.z - 4, r: 2.4, n: 10 },
  { x: ZONES.grotto.x + 4, y: 1.5, z: ZONES.grotto.z + 3, r: 2.4, n: 10 },
  { x: ZONES.trench.x + 1, y: 1.6, z: ZONES.trench.z + 1, r: 2.6, n: 12, size: 1.8 },
];
/** The schools of butterfly fish of the summer (./summer-things.ts): two before her as she comes in, then about the zones. */
export const SUMMER_FISH: readonly Swim[] = [
  { ...before(5, -3.5), y: 1.5, r: 1.5, n: 6, size: 1.6 },
  { ...before(9, 2.5), y: 2.1, r: 2, n: 7, size: 1.6 },
  { x: ZONES.reef.x + 7, y: 2.2, z: ZONES.reef.z + 1, r: 2.6, n: 6, size: 1.8 },   // on the way in to Bulk
  { x: ZONES.trench.x - 3, y: 1.8, z: ZONES.trench.z + 4, r: 2.4, n: 6, size: 1.4 },
  { x: ZONES.ship.x - 8, y: 1.7, z: ZONES.ship.z + 6, r: 2.4, n: 6, size: 1.4 },
  { x: ZONES.garden.x + 4, y: 1.5, z: ZONES.garden.z - 3, r: 2.2, n: 6, size: 1.4 },
  { x: ZONES.grotto.x - 5, y: 1.6, z: ZONES.grotto.z + 4, r: 2.2, n: 6, size: 1.4 },
];
/** Where Khvylia's heaps are laid: before her. */
const heapsPlace = () => {
  const d = FRIENDS.find((c) => c.id === 'khvylia')!;
  return { x: d.x + Math.sin(d.heading) * HEAPS_AT, z: d.z + Math.cos(d.heading) * HEAPS_AT };
};
/** Where the leaves of the autumn drift: thick just past the way in, then about the zones. */
const STORM_LEAVES = [
  { ...before(6, 0), r: 8, n: 60 },
  { x: ZONES.reef.x, z: ZONES.reef.z, r: 10, n: 30 },
  { x: ZONES.trench.x, z: ZONES.trench.z, r: 10, n: 30 },
  { x: ZONES.ship.x, z: ZONES.ship.z, r: 10, n: 30 },
  { x: ZONES.garden.x, z: ZONES.garden.z, r: 10, n: 30 },
  { x: ZONES.grotto.x - 8, z: ZONES.grotto.z, r: 9, n: 30 },
];
/** Where Iskorka's lanterns are played: before her, the child looking back toward her. */
export const lanternsPlace = (x: number, z: number, heading: number): LanternsPlace =>
  ({ x: x + Math.sin(heading) * LANTERNS_AT, z: z + Math.cos(heading) * LANTERNS_AT, facing: heading + Math.PI });
/** The world's wings (src/game/world-wings.ts): iskorka gives them for a potion of the world and 25 stars, once the chain is done. */
const WINGS: WingsOffer = { who: 'iskorka', wings: 'wings_fin', potion: 'bubbles', price: 25 };

/**
 * The Underwater Kingdom (WORLD-03), its grey build (WORLD-12): the map of docs/worlds/world-3.md in simple shapes at
 * their real sizes, stretched by one number (./layout.ts SCALE, `?scale=`), its five characters as figures of their
 * height with their chains of tasks the game already has, the two pearls that lie in the world, the finale at the
 * shell of the throne and the tour. The heroine swims (WorldDef.move): the swimming clips, models/sea/swim.glb, are
 * put into every build that has the sea (tools/vite-worlds.mjs WORLD_EXTRA_FILES) from the probe world's copy of the same two clips.
 * The cat swims in its bubble, and the camera, her bubbles and the motes are the game's under water
 * (src/game/water.ts, src/game/camera.ts); a pet goes to no world but its own and the Great Tree (decision of the
 * customer 2026-11-20). Made as the grey build, published 2026-11-24: the registry lists it in every build
 * (src/worlds/index.ts), its files from worlds-data/sea/. Its measurements: tools/sea-grey.mjs.
 */

/**
 * The characters (docs/worlds/world-3.md). The search among the corals (WORLD-17, ./corals.ts) is Bulk's third step,
 * played in the world; its last shell found brings his pearl to light in the corals. The second half of a shell
 * (WORLD-18, patterns) is Pantsyr's first step, played in the world before him (HALF_STEP). The shell lock (WORLD-19, the composition of a number) is played in the world: the queen's
 * last step, the lock in the gate of the castle (./lock.ts). `part`: the pearl is not
 * handed over - the character says where it lies (in the corals, in the captain's cabin; WORLD-08).
 * Each says its own lines in its own voice (./strings.ts, ./voices.ts): its greeting, what each step is about (the
 * turtle's last one: where its pearl lies), its thanks with the pearl and its words when met again.
 */
/** The step of Pantsyr's chain played in the world: the second half of a shell (WORLD-18). */
export const HALF_STEP = 'half';

/** Pantsyr's words of a meeting again before his voyage (after it: ./voyage-play.ts, `pantsyr_trip_again`). */
const PANTSYR_AGAIN: readonly SpokenKey[] = ['pantsyr_again_1', 'pantsyr_again_2'];

export const FRIENDS: readonly CharacterDef[] = lighten([
  { id: 'khvylia', emoji: '🧜‍♀️', x: ZONES.square.x + 2.5, z: ZONES.square.z - 2.5, heading: -2.4, steps: ['tale', LOCK], plays: ['compare', 'missing'], shard: '#a8e4ff',
    hi: 'khvylia_hi', asks: [null, 'khvylia_t3'], thanks: 'khvylia_done', again: ['khvylia_again_1', 'khvylia_again_2'] },
  { id: 'bulk', emoji: '🐉', x: ZONES.reef.x + 2, z: ZONES.reef.z + 1.5, heading: 1.2, steps: ['tale', CORALS, 'part'], plays: ['pattern', 'count'], shard: '#7fe6d6',
    hi: 'bulk_hi', asks: [null, null, null], thanks: 'bulk_done', again: ['bulk_again_1', 'bulk_again_2'],
    after: 'bulk_pet_ask' },
  { id: 'pantsyr', emoji: '🐢', x: ZONES.ship.x - 2, z: ZONES.ship.z + 4, heading: 2.6, steps: [HALF_STEP, 'tale', 'part'], plays: ['simon', 'sub'], shard: '#9fd0a8',
    hi: 'pantsyr_hi', asks: [null, null, 'pantsyr_hint'], thanks: 'pantsyr_done', again: PANTSYR_AGAIN },
  { id: 'kleshnya', emoji: '🦀', x: ZONES.grotto.x - 2, z: ZONES.grotto.z - 1, heading: -1.8, steps: ['tale'], plays: ['add', 'sort', 'compare'], shard: '#ffb0a0',
    hi: 'kleshnya_hi', asks: [null], thanks: 'kleshnya_done', again: ['kleshnya_again_1', 'kleshnya_again_2'] },
  { id: 'iskorka', emoji: '🐟', x: ZONES.trench.x + 2, z: ZONES.trench.z + 2, heading: 0.8, steps: ['tale'], plays: ['pairs', 'order', 'add'], shard: '#fff0a0',
    hi: 'iskorka_hi', asks: [null], thanks: 'iskorka_done', again: ['iskorka_again_1', 'iskorka_again_2'] },
]);
/**
 * The chains before item 1 «житель — одна задача» (2026-12-11; src/game/chains.ts): a save begun under them is moved
 * once as she enters the world. `asked` - the indices of the questions the story took the place of.
 */
export const OLD_STEPS: Readonly<Record<string, OldChain>> = {
  khvylia: { steps: ['compare', 'missing', LOCK], asked: [0, 1] },
  bulk: { steps: ['pattern', 'count', CORALS, 'part'], asked: [0, 1] },
  pantsyr: { steps: [HALF_STEP, 'simon', 'sub', 'part'], asked: [1, 2] },
  kleshnya: { steps: ['add', 'sort', 'compare'], asked: [0, 1, 2] },
  iskorka: { steps: ['pairs', 'order', 'add'], asked: [0, 1, 2] },
};

/** The shape of each character in the grey build: its height (as it floats or stands), its colour, a mark of its kind. */
const FIGURE = SEA_FIGURES;

/** The pearls that lie in the world (WORLD-08): whose chain says where, the flag of the pearl taken, how it is taken. */
export const PEARLS = [
  { owner: 'bulk', flag: 'pearl_reef', hint: 'bulk_hint', at: CORAL_NEST, how: 'walk', found: 'sea_pearl_reef_found' },
  { owner: 'pantsyr', flag: 'pearl_ship', hint: 'pantsyr_hint', at: CABIN, how: 'act', found: 'sea_pearl_ship_found' },
] as const;
/**
 * Bulchik, Bulk's little brother (world-3.md, PLAY-09): once Bulk's chain is done and he has asked for him, he hides in
 * the shell garden behind its great shell - a free spot off its collider, the small shells, the echo shells and the
 * creatures (./pet.test.ts); swimming up to him finds him and he swims after her. His model is his brother's, loaded
 * as a pet's (src/game/pets.ts `loadOwnPets`).
 */
export const BULCHIK = { x: ZONES.garden.x - 6.1, z: ZONES.garden.z + 4.6 };
export const FINALE = 'final';
/** m from the turtle to the hinge of the shell before him. */
const HALF_AT = 2.6;
/**
 * The turn of the shell's frame from facing the turtle straight (rad): the camera of a task's frame stands behind the
 * child, and straight it stood over the hull of the sunken ship, which hid half of the shell (2026-11-27). Turned so, the
 * camera looks from open water, the turtle stays beyond the shell (to its right), clear of the valves and the heroine;
 * the hinge stays where it was. Checked by `__game.worldTask.blockers()` (tools/sea-pass.mjs).
 */
export const HALF_TURN = -Math.PI / 4;
/** Where the shell lies before the turtle standing at (x, z) and looking along `heading`: the hinge, the frame turned by `turn`. */
export const halfPlace = (x: number, z: number, heading: number, turn = HALF_TURN): HalfPlace =>
  ({ x: x + Math.sin(heading) * HALF_AT, z: z + Math.cos(heading) * HALF_AT, facing: heading + Math.PI + turn });
const TOUR = 'toured';
/**
 * The cat's words of the first visit, each said once (the flag of the save): after the tour, his bubble (he does not
 * like water); as she first swims a few metres, that she swims as she walks; after the first pearl, he is wet but stays.
 */
export const ONCE = { bubble: 'told_bubble', swim: 'told_swim', wet: 'told_wet', hold: HOLD_TOLD } as const;
/** m she swims after the cat's bubble before he says she swims like a fish. */
const SWIM_SAID_AT = 1.5;
/** s of game time she must be free and the voice silent before the cat says one of them. */
const QUIET = 2;
/**
 * The cat's words of the sea waking (docs/worlds/world-3.md «Мир оживает»): at the 1st, 3rd and 5th pearl back, each
 * once (the flag `told_magic_<n>`), in the quiet moment of the first visit's words; pearls already back when the world
 * is built are not told again.
 */
const MAGIC_LINES = { 1: 'sea_magic_1', 3: 'sea_magic_3', 5: 'sea_magic_5' } as const;
/** m: swimming this near a pearl of `walk` takes it; the spot of the cabin's door; the throne's spot. */
const TAKE_R = 1.2, CABIN_R = 2.6, THRONE_R = 3;

const LINES: WorldLines = { partGiven: 'npc_next', allParts: 'sea_all_pearls', partTitle: 'sea_part', partText: 'sea_count' };
/** A calm mode of D (the grey build's own; VOICE-12 later). */
const MUSIC: MusicParams = {
  scale: [293.7, 329.6, 349.2, 392, 440, 493.9, 523.3],
  chords: [[146.8, 220, 349.2], [130.8, 196, 329.6], [110, 164.8, 261.6]],
};
/** The heroine's clips of this world (vite.config.ts puts the file into the grey build): Swim_Fwd_Loop and Swim_Idle_Loop of the UAL, CC0. */
const SWIM_CLIPS = 'sea/swim';
/** The sunken ship (step B of the look): Kenney's "Ship Wreck", CC0 1.0 (CREDITS.md), the world's own file. */
const WRECK = 'sea/kenney/ship_wreck';
/** The chest in the hold: the core's (Platformer Game Kit, CC0), the first world's chest. */
const CHEST_MODEL = 'platformer_game_pack/Chest';
/** Where the chest stands: in the hold behind the cabin's door (./hold.ts), since 2026-11-27 - before, on the sand by the door. */
const CHEST = holdOf().chest;
/** m: how high she swims over the floor (the probe world's height). */
const SWIM_HEIGHT = 0.6;

/**
 * The colour of the water: the background and its haze are one - no sky under water. Light and clear, never deep blue
 * (world-3.md); a bright turquoise over warm sand (the customer, 2026-11-21: "brighter, turquoise water and warm sand",
 * after a pale '#a8e2ea' that looked beige and a cold '#5cb6e4' over grey sand that looked wintry).
 */
export const WATER_COLOR = '#2fb0d6';
/** The haze of the water, from and to, in halves of the map: it begins a few metres from her - the floor goes turquoise
 * there (the customer, 2026-11-21: "the turquoise haze nearer") - and the far landmarks are still seen. */
export const FOG_NEAR = 0.12, FOG_FAR = 2;

/** Light water: its colour, its haze, light from above (the rays and the surface over her are ./sea-light.ts). */
function buildSky(scene: THREE.Scene): WorldSky {
  scene.background = new THREE.Color(WATER_COLOR);
  scene.fog = new THREE.Fog(WATER_COLOR, HALF * FOG_NEAR, HALF * FOG_FAR);
  // the evening under the water (src/game/daytime.ts): the light from above a little warmer, the water keeps its turquoise
  scene.userData.daytime = { haze: 0.08, sun: 0.4, hemi: 0.3 };
  const sun = new THREE.DirectionalLight('#fff7e8', 2.2);
  sun.castShadow = true;
  sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.05;
  const cam = sun.shadow.camera;
  cam.left = -26; cam.right = 26; cam.top = 26; cam.bottom = -26; cam.near = 1; cam.far = 120;
  // light from above through turquoise water, and from the warm sand a warm one: the floor stays sunny
  scene.add(new THREE.HemisphereLight('#c8f2f8', '#d8c08a', 1.5), sun, sun.target);
  return { sun, sunOffset: new THREE.Vector3(-8, 36, 10) };
}

/**
 * The characters' models (the customer's word 2026-11-22: Meshy for the sea's five; CREDITS.md), the world's own files
 * (models/sea/, TECH-09), by their height in metres - the grey build's figures' (FIGURE), but the crab and the little fish
 * larger (the customer, 2026-11-22: "увеличиваем" - at their figures' size they were lost on the screen), each floating as
 * high as its figure did; their skeletons and clips our own (Idle, Talk; Khvylia's Sing for the finale, Bulk's Swim).
 */
// m, the height of each in the world beside her 1.53 (the customer's word of 2026-11-24 on the proportions: Bulk her
// height, a big friendly dragon; Pantsyr up to her chest; Kleshnya over the plain crabs; Iskorka small, a little more seen)
const MODELS = SEA_MODELS;

/** The files of the grey build: the swimming clips (the heroine and the cat are the game's) and the characters' models. Null = failed (TECH-08). */
/** The bubble rings of the build in play, for the world's mysterious stars (a definition has no scope of its own). */
let ringsNow: ReturnType<typeof createRings> | null = null;

async function loadSea(_scene: THREE.Scene, _save: Save, _touch: boolean, scope: WorldScope) {
  const [swim, rigs, wreck, chest] = await Promise.all([
    gltf(SWIM_CLIPS),
    Promise.all(Object.entries(MODELS).map(async ([id, h]) => {
      const r = await rig(`sea/${id}`, h);
      r.model.position.y += FIGURE[id].lift ?? 0;      // the dragon over the corals, the little fish up in the dark
      // the crab's eyes and the fish's light (a material of their own each) cast no shadow: two draw calls less
      r.model.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh && ['eyes', 'light'].includes((m.material as THREE.Material).name)) m.castShadow = false; });
      return [id, r] as const;
    })).then((e) => Object.fromEntries(e) as Record<string, Rig>),
    gltf(WRECK),
    rig(CHEST_MODEL, 0.9),
    // Bulchik, the pet of the sea: his brother's model, loaded as a pet's (src/game/pets.ts); missing, he stays at home
    loadOwnPets('sea', ['bulchik'], scope),
  ]).catch((e: unknown) => { loadFailed(e); return [null, null, null, null] as const; });
  return swim && rigs && wreck && chest ? { swim, rigs, wreck: wreck.scene, chest } : null;
}
type SeaLoads = NonNullable<Awaited<ReturnType<typeof loadSea>>>;

/** A character of the grey build: a figure of its height and colour on a rig with no clips (Actor plays none). */
function figure(id: string): Rig {
  const f = FIGURE[id], root = new THREE.Group(), model = new THREE.Group();
  const body = new THREE.Mesh(new THREE.CapsuleGeometry(f.r, Math.max(0.01, f.h - f.r * 2), 4, 10), new THREE.MeshStandardMaterial({ color: f.color, roughness: 0.8 }));
  body.position.y = (f.lift ?? 0) + f.h / 2; body.castShadow = true;
  if (id === 'pantsyr' || id === 'kleshnya') body.rotation.z = Math.PI / 2;   // lying low over the floor
  model.add(body);
  if (f.top) {
    const top = new THREE.Mesh(new THREE.SphereGeometry(f.r * 0.6, 10, 8), new THREE.MeshStandardMaterial({ color: f.top, emissive: f.top, emissiveIntensity: 0.5, roughness: 0.4 }));
    top.position.y = (f.lift ?? 0) + f.h + f.r * 0.5;
    model.add(top);
  }
  root.add(model);
  return { root, model, clips: new Map() };
}

function buildSea(g: Game, L: SeaLoads, sky: WorldSky, scope: WorldScope): BuiltWorld {
  const { scene, hero, save, ws, flies, groundY } = g;
  // a save begun before item 1 «житель — одна задача» (2026-12-11): its chains counted again in the new steps, once
  if (moveAll(ws, FRIENDS, OLD_STEPS)) g.persist();
  // The colliders are one list of the module: the world empties it as it is left, a second entry starts from none.
  scope.own(() => { colliders.length = 0; });
  // The heroine swims here: the world lends her its swimming clips, taken back as it is left.
  scope.own(hero.lend(g.heroRig.worldClips(L.swim)));
  // its own voice (TECH-09): each character with its voice, the clips of voice/sea/ while the world is played
  setCast(voices);
  scope.own(() => setCast({ narrator: '', cast: {} }));
  scope.own(worldClips('sea', CLIPS));
  const autumn = seasonOfPlace.now === 'autumn';
  scene.add(buildGround(160, autumn));
  // the winter of the sea (WORLD-31): no snow under water - a material shared with another world must not whiten here
  const winter = isWinter();
  if (winter) uSnow.value = 0;
  if (winter) scene.traverse((o) => { if (o instanceof THREE.HemisphereLight) { o.color.set(WINTER_HEMI.sky); o.groundColor.set(WINTER_HEMI.ground); } });
  const spring = seasonOfPlace.now === 'spring';
  const floor = buildScenery(scene, L.wreck, spring ? 'spring' : autumn ? 'autumn' : null);
  // the spring of the sea (WORLD-31): schools of fry about it
  const fry = spring ? buildSwimmingFry(scene, SPRING_FRY, 'sea-spring-fry', groundY) : null;
  if (fry) scope.own(fry.dispose);
  // the autumn (WORLD-31): where Kleshnya's request is played nothing of the storm lies or drifts - only its own things
  const inStorm = (x: number, z: number) => {
    const d = FRIENDS.find((c) => c.id === 'kleshnya')!;
    return Math.hypot(x - d.x - Math.sin(d.heading) * STORM_AT, z - d.z - Math.cos(d.heading) * STORM_AT) < STORM_CLEAR;
  };
  // nor on the dolphin's way (./dolphin.ts): its water stays open
  const onDolphinWay = (x: number, z: number) => inDolphinWay(x, z, DOLPHIN_KEEP) || nearTreeArch(x, z);   // nor in the Great Tree's arch (./hub-way.ts)
  // leaves torn off drift down about the way in and the zones
  const leaves = autumn ? buildStormLeaves(scene, STORM_LEAVES, groundY, (x, z) => inStorm(x, z) || onDolphinWay(x, z)) : null;
  if (leaves) scope.own(leaves.dispose);
  // the open floor brought to life (./floor.ts): sea grass, small things on the sand, plankton round her - after the scenery's colliders
  // the summer's starfish and shells on the sand (./summer-things.ts): none where Khvylia's heaps are laid
  const summer = seasonOfPlace.now === 'summer';
  const beach = summer ? buildBeach(scene, beachPlaces([...FRIENDS.map((d) => ({ x: d.x, z: d.z, r: CLEAR.friend })), { ...heapsPlace(), r: CLEAR_R }]), groundY) : null;
  if (beach) scope.own(beach.dispose);
  const floorLife = buildFloorLife(scene, autumn, beach ? [beach.mesh] : []);
  // the schools of butterfly fish of the summer
  const butterflies = summer ? buildSwimmingFry(scene, SUMMER_FISH, 'sea-summer-butterflies', groundY, butterflyGeometry, [new THREE.Color(1, 1, 1)]) : null;
  if (butterflies) scope.own(butterflies.dispose);
  // the autumn of the sea (WORLD-31): what the storm has left over the floor, none where his request is played
  if (autumn) scope.own(buildStormLitter(scene, HALF - 6, groundY, (x, z) => bare(x, z) || inStorm(x, z) || onDolphinWay(x, z)).dispose);
  // the turtles and the manta ray swimming wide rounds over the floor (./big.ts): met up high, a tap makes one roll over
  const bigOnes = buildBigOnes(scene, g);
  // the chest in the hold: the world's secret `ship_chest` (./secrets.ts) opens it; its lid to the room
  const chest = new Actor(L.chest);
  chest.root.position.set(CHEST.x, groundY(CHEST.x, CHEST.z), CHEST.z);
  chest.root.rotation.y = holdOf().chestFacing;
  chest.root.traverse((o) => { o.castShadow = true; });
  scene.add(chest.root);
  g.ground.block(CHEST.x, CHEST.z, 0.6);
  // the light from above (./sea-light.ts): rays round her, the surface over her seen from below
  const shafts = buildRays(scene, () => hero.root.position, winter ? WINTER_RAY_COLOUR : summer ? SUMMER_RAY_COLOUR : undefined, summer ? SUMMER_RAY_GAIN : 1);
  const surface = buildSurface(scene, () => hero.root.position, () => groundY(hero.root.position.x, hero.root.position.z), sky.sunOffset, winter);
  // the secrets (PLAY-07, ./secrets.ts): the chest, the bubble lift, the echo shells, the whale from the lookout
  // the hold behind the cabin's door, open once Pantsyr's pearl is back (./hold.ts); the chest in it with it
  const holdOpen = () => ws.flags.pearl_ship === true;
  const secrets = createSeaSecrets(g, scope, { chest, open: holdOpen });
  // the place of the sea's potion (part C2b of the cauldron, ./potion.ts): the deep chest on the trench's arch
  const potion = createSeaPotion(g, scope);
  // Pip on his stone by the way in (Season 2, step 3, WORLD-27, src/game/pip-world.ts): no resident, his model lazy; a
  // tap on him is his request, his commands given at EN_GIVEN; the big shells of his command (./en-places.ts)
  // his grandpa beside him from the first piece of the worlds 3-5 (WORLD-28, src/game/grandpa-world.ts): met in the scene of that piece
  let grandpa: WorldGrandpa | null = null;
  // the arch back to the Great Tree east of the spawn (./hub-way.ts): she comes out of it from the hub, swims through it to go back
  const hubWay = createHubWay(g);
  const starLanes = createStarLanes(g, g.starGeo, scope, LANES);   // the yellow stars in lanes (A5a, ./lanes.ts)
  const pip = worldPip(g, PIP_PLACE, scope, EN_GIVEN, undefined, { afterPiece: () => grandpa?.afterPiece() ?? Promise.resolve() });
  grandpa = worldGrandpa(g, scope, PIP_PLACE, { pip: pip.say, cat: (key) => g.speech.line(key as SpokenKey, 'story') as Promise<void> });
  for (const shell of buildBigShells(g.groundY)) g.scene.add(shell);
  const hold = createSeaHold(g, scope, { door: new THREE.Vector3(CABIN.x, groundY(CABIN.x, CABIN.z), CABIN.z), facing: Math.atan2(CABIN.x - SHIP.x, CABIN.z - SHIP.z), open: holdOpen });
  // the creatures of no task (PLAY-11, PLAY-12): schools of fish, jellyfish, crabs, starfish; the columns of bubbles
  const creatures = createSeaCreatures(g);
  // the life by the ways (./wayside.ts): the octopus in its burrow, the seahorse on its strand, the pufferfish
  const wayside = createWayside(g);
  // a shell with a pearl on the ship's yard, 6.7 m up (./yard-shell.ts): found by swimming up
  const nest = createYardShell(g);
  const bubbles = buildBubbles(scene);
  // the magic of the sea (WORLD-09): from the pearls in the save; after everything it touches
  const magic = createSeaMagic(g, scope, { creatures, bubbles, characters: FRIENDS, sunColours: winter ? WINTER_SUN_COLOUR : undefined, caustics: summer ? SUMMER_CAUSTICS : 1 });
  // In the water her wand and petals are hidden (src/game/gear.ts).
  const gear = createGear(g.heroRig, g.heroRig.gear, [], g.sparks, () => swimming(g));
  const point = (p: { x: number; z: number }, y = 0) => new THREE.Vector3(p.x, groundY(p.x, p.z) + y, p.z);

  const starMat = new THREE.MeshStandardMaterial({ color: '#ffe066', emissive: '#ffb300', emissiveIntensity: 1.1, roughness: 0.3 });
  const markGeo = new THREE.OctahedronGeometry(0.22);
  const npcs: Npc[] = FRIENDS.map((def) => {
    const actor = new Actor(L.rigs[def.id] ?? figure(def.id));
    const pos = point(def);
    actor.root.position.copy(pos); actor.heading = def.heading; actor.root.rotation.y = def.heading;
    if (actor.has('Idle')) actor.play('Idle');
    g.ground.block(def.x, def.z, FIGURE[def.id].r + 0.3);
    const mark = new THREE.Mesh(markGeo, starMat);
    scene.add(actor.root, mark);
    return { def, actor, pos, mark, idle: 'Idle', timer: 0 };
  });
  const finished = (n: Npc) => (ws.quests[n.def.id] ?? 0) >= n.def.steps.length;
  const back = () => FRIENDS.filter((c) => (ws.quests[c.id] ?? 0) >= c.steps.length).length;
  const toldFlag = (n: number) => `told_magic_${n}`;
  // the pearls back at the entry are told already (an old save hears nothing of what happened before)
  for (const n of Object.keys(MAGIC_LINES).map(Number)) if (n <= back()) ws.flags[toldFlag(n)] = true;
  const npc = (id: string) => npcs.find((n) => n.def.id === id)!;
  const iskorka = npc('iskorka'), bulk = npc('bulk');
  // Pantsyr's voyage at the captain's porthole once his chain is done and the hold open (./voyage-play.ts): Iskorka, Bulk
  // and Kleshnya play in its window; after it his word of a meeting again may be of it
  const pantsyr = npc('pantsyr'), middleOf = (id: string) => (FIGURE[id].lift ?? 0) + MODELS[id] / 2;
  const pantsyrDef = FRIENDS.find((c) => c.id === 'pantsyr')!;
  const tripAgain = () => { pantsyrDef.again = voyageOf((k) => markOf(ws, k)) ? ['pantsyr_again_1', 'pantsyr_trip_again'] : PANTSYR_AGAIN; };
  tripAgain();
  scope.own(() => { pantsyrDef.again = PANTSYR_AGAIN; });
  const voyage = createVoyagePlay({
    g, ws, hold, pantsyr, iskorka, bulk, kleshnya: npc('kleshnya'),
    middle: { iskorka: middleOf('iskorka'), bulk: middleOf('bulk'), kleshnya: middleOf('kleshnya') },
    chainDone: () => finished(pantsyr), holdOpen, done: tripAgain,
  }, scope);

  // ----- the pearls that lie in the world (WORLD-08): the step `part` of the dragon's and the turtle's chains -----
  const pearlGeo = new THREE.SphereGeometry(0.28, 16, 12);
  const pearls = PEARLS.map((p) => {
    const def = FRIENDS.find((c) => c.id === p.owner)!;
    const m = new THREE.Mesh(pearlGeo, new THREE.MeshStandardMaterial({ color: '#fdf6ff', emissive: def.shard, emissiveIntensity: 0.6, roughness: 0.15 }));
    m.position.copy(point(p.at, 1.0)); m.visible = false;
    scene.add(m);
    return { ...p, mesh: m, step: def.steps.indexOf('part') };
  });
  type Pearl = (typeof pearls)[number];
  const waiting = (p: Pearl) => ws.flags[p.hint] === true && (ws.quests[p.owner] ?? 0) === p.step;
  let stepDone: (n: Npc, k: number) => void = () => {};
  const take = (p: Pearl) => {
    ws.flags[p.flag] = true; p.mesh.visible = false;
    sfx('chime'); g.sparks.burst(p.mesh.position, '#bff4ff', 36, 3);
    // the cat names the pearl found, then the chain moves on and its character thanks
    void g.speech.line(p.found, 'story').then(() => stepDone(npc(p.owner), p.step));
  };
  const part: WorldTask = {
    skill: 'count',     // a step of no skill: the conversation reads the skill of a task it runs, never of this one
    start: (n) => { const p = pearls.find((x) => x.owner === n.def.id); if (p) { ws.flags[p.hint] = true; g.persist(); } },
    active: () => pearls.some(waiting),
    owner: () => pearls.find(waiting)?.owner ?? null,
  };

  const stage = createStage(g, () => g.speech.caption(null));
  // the school of the sea (./school-play.ts): Pantsyr's lessons of the measures at the bell by the way to the ship
  const school = createSeaSchool(g, stage);
  // the cut-scenes (WORLD-13, ./story.ts): the way in at the first entry (src/game/start.ts enterWorld), the Pearl after the finale
  const story = setStories(g, SEA_STORIES, scope); // the heroine's own frames (./story.ts)
  // The tasks played in the world (PLAY-01): opened in their frame by the shared player, their taps and time from below.
  const player = worldTaskPlayer(g, scope);
  // The queen's shell lock (WORLD-19): she asks, the heroine swims to the gate, the lock opens there
  const lock = createLock(g, player, scope);
  scope.own(() => lock.dispose());
  lock.opened(finished(npc('khvylia')));
  // Bulk's search among the corals (WORLD-17): its last shell found brings his pearl to light (the mark of his `part`)
  const dolphin = createDolphin(g, scope);   // the chase with the dolphin at the way in (./dolphin-play.ts)
  const rings = createRings({ g, ws }, scope);
  ringsNow = rings; scope.own(() => { if (ringsNow === rings) ringsNow = null; });
  const corals = createCoralsSearch(g, () => { ws.flags.bulk_hint = true; g.persist(); });
  scope.own(() => corals.dispose());
  // Pantsyr's second half of a shell (WORLD-18): before him, he asks, the cat hints; solved - the shell closes, he speaks
  const halfStep: WorldTask = {
    skill: 'pattern', inWorld: () => true,
    run: async (n, level) => {
      const at = halfPlace(n.pos.x, n.pos.z, n.def.heading);
      const spec = generateHalf(level, g.rng, { prompt: 'pantsyr_half_start', way: 'sea_half_hint_1', together: 'sea_half_hint_2' });
      const res = await player.play(showHalfInWorld(scene, spec, at, g.hooksFor(n.def.emoji), { groundY, reach: g.touch ? 80 : 56, scope, upright: (g.camera?.aspect ?? 1) < 1 }));
      // still inside the task's frame (g.task): only its own lines sound there, so the turtle's last word is the task's
      if (res.solved) await g.speech.line('pantsyr_half_finish', 'task', 0, n.def.emoji);
      return res;
    },
  };
  // the request of the winter (WORLD-31, docs/worlds/seasons.md): Iskorka's lanterns under the ice, in order of their
  // numbers; hung, the garland stays by her while the save has its sticker
  const lanternsAt = () => { const d = FRIENDS.find((c) => c.id === 'iskorka')!; return lanternsPlace(d.x, d.z, d.heading); };
  // right after the request - as many lanterns as she lit (the count is not saved: at a later entry, all of them)
  const garland = (n: number = LANTERNS_COUNT) => {
    const mesh = buildLanternGarland(scene, lanternsAt(), n, groundY);
    scope.own(() => { scene.remove(mesh); mesh.geometry.dispose(); (mesh.material as THREE.Material).dispose(); });
  };
  if (winter && save.year?.stickers?.[WINTER_KEY] === true) garland();
  // the player stood her beside a request's things, where the frame cuts her at its edge: she watches from behind the
  // camera meanwhile, and is back at that place once it is over
  const watching = <T>(at: { x: number; z: number; facing: number }, played: Promise<T>) => {
    const beside = hero.root.position.clone(), x = at.x - Math.sin(at.facing) * WATCH_AWAY, z = at.z - Math.cos(at.facing) * WATCH_AWAY;
    hero.root.position.set(x, groundY(x, z), z);
    // the cat goes with her: the frame of the task seats it beside the things, where it hides some of them
    g.camTask?.catAt?.set(x + Math.cos(at.facing) * 0.8, groundY(x, z), z - Math.sin(at.facing) * 0.8);
    return played.finally(() => { hero.root.position.copy(beside); });
  };
  const lanternsStep = {
    skill: 'series' as const,
    run: (n: Npc, level: number) => {
      const at = lanternsPlace(n.pos.x, n.pos.z, n.def.heading);
      return watching(at, player.play(showLanternsInWorld(scene, generateOrder(level, g.rng), at, g.hooksFor(n.def.emoji), { groundY, reach: g.touch ? 70 : 46, scope, keep: garland })));
    },
  };
  // the request of the spring: how many fry in Bulk's two schools; done, a school of them stays by him
  const stay = () => {
    const d = FRIENDS.find((c) => c.id === 'bulk')!;
    const made = buildSwimmingFry(scene, [{ x: d.x, y: 1.3, z: d.z, r: 1.9, n: 10, size: 1.7 }], 'sea-spring-made', groundY);
    scope.own(made.dispose);
    return made;
  };
  let stayed = spring && save.year?.stickers?.[SPRING_KEY] === true ? stay() : null;
  const fryStep = {
    skill: 'count' as const,
    run: async (n: Npc, level: number) => {
      const heading = n.def.heading;
      const at = { x: n.pos.x + Math.sin(heading) * FRY_AT, z: n.pos.z + Math.cos(heading) * FRY_AT, facing: heading + Math.PI };
      const spec = generateFry(level, g.rng);
      // nothing grows before the fry while they are counted
      const restore = clearAbout(scene, at, CLEAR_R);
      const res = await watching(at, player.play(showNumberBubblesInWorld(scene, spec, fryThings(spec.schools), at, g.hooksFor(n.def.emoji), { groundY, reach: g.touch ? 70 : 46, scope }))).finally(restore);
      if (res.solved) stayed ??= stay();
      return res;
    },
  };
  // the request of the autumn: his things found after the storm, then how many are still missing; done, they stand by him
  const tidy = () => {
    const d = FRIENDS.find((c) => c.id === 'kleshnya')!;
    const made = buildCrabShelf(scene, { x: d.x + Math.sin(d.heading) * 1.6, z: d.z + Math.cos(d.heading) * 1.6, facing: d.heading }, groundY);
    scope.own(made.dispose);
    return true;
  };
  let tidied = autumn && save.year?.stickers?.[AUTUMN_KEY] === true && tidy();
  const stormStep = {
    skill: 'sub' as const,
    run: async (n: Npc, level: number) => {
      const heading = n.def.heading;
      const at = { x: n.pos.x + Math.sin(heading) * STORM_AT, z: n.pos.z + Math.cos(heading) * STORM_AT, facing: heading + Math.PI };
      const spec = generateStorm(level, g.rng);
      const restore = clearAbout(scene, at, CLEAR_R);
      const res = await watching(at, player.play(showNumberBubblesInWorld(scene, spec, stormThings(spec), at, g.hooksFor(n.def.emoji), { groundY, reach: g.touch ? 70 : 46, scope }))).finally(restore);
      if (res.solved) tidied ||= tidy();
      return res;
    },
  };
  // the request of the summer: which heap of shells is bigger, and by how many; done, a ring of shells lies about her
  const ring = () => {
    const d = FRIENDS.find((c) => c.id === 'khvylia')!;
    scope.own(buildShellRing(scene, d, groundY).dispose);
    return true;
  };
  let ringed = summer && save.year?.stickers?.[SUMMER_KEY] === true && ring();
  const heapsStep = {
    skill: 'compare' as const,
    run: async (n: Npc, level: number) => {
      const heading = n.def.heading;
      const at = { x: n.pos.x + Math.sin(heading) * HEAPS_AT, z: n.pos.z + Math.cos(heading) * HEAPS_AT, facing: heading + Math.PI };
      const spec = generateHeaps(level, g.rng);
      const restore = clearAbout(scene, at, CLEAR_R);
      const res = await watching(at, player.play(showNumberBubblesInWorld(scene, spec, heapThings(spec), at, g.hooksFor(n.def.emoji), { groundY, reach: g.touch ? 70 : 46, scope }))).finally(restore);
      if (res.solved) ringed ||= ring();
      return res;
    },
  };
  // only of a world done (its Pearl restored), as the map of the year shows it (src/game/year-map.ts)
  const season = {
    khvylia: { key: SUMMER_KEY, on: () => summer && seasonsHere() && seasonAsked() && ws.final, task: heapsStep, top: HEAPS_TOP, ask: 'sea_summer_ask', thanks: 'sea_summer_thanks' },
    iskorka: { key: WINTER_KEY, on: () => winter && seasonsHere() && seasonAsked() && ws.final, task: lanternsStep, top: LANTERNS_TOP, ask: 'sea_winter_ask', thanks: 'sea_winter_thanks' },
    bulk: { key: SPRING_KEY, on: () => spring && seasonsHere() && seasonAsked() && ws.final, task: fryStep, top: FRY_TOP, ask: 'sea_spring_ask', thanks: 'sea_spring_thanks' },
    kleshnya: { key: AUTUMN_KEY, on: () => autumn && seasonsHere() && seasonAsked() && ws.final, task: stormStep, top: STORM_TOP, ask: 'sea_autumn_ask', thanks: 'sea_autumn_thanks' },
  } as const;
  const tasks: Record<string, WorldTask> = { part, [LOCK]: lock, [CORALS]: corals, [HALF_STEP]: halfStep };
  const wrongTasks = worldTaskProblems(sea.worldTasks, tasks);
  if (wrongTasks.length) throw new Error(`the sea: ${wrongTasks.join('; ')}`);
  const dialogue = createDialogue(g, stage, { characters: FRIENDS, lines: LINES, tasks, trades: TRADES, wings: WINGS, season });
  stepDone = dialogue.stepDone;
  const talkTo = (n: Npc) => { void dialogue.talk(n); };

  // ----- the tour, the finale -----
  const flyover = setTour(g, { path: SEA_FLYOVER, visited: () => ws.flags[TOUR] === true, mark: () => { ws.flags[TOUR] = true; g.persist(); } });
  const throne = point(THRONE);
  const pearlOfDeep = new THREE.Mesh(new THREE.SphereGeometry(0.7, 20, 14), new THREE.MeshStandardMaterial({ color: '#fbf4ff', emissive: '#9ad8ff', emissiveIntensity: 0.9, roughness: 0.1 }));
  pearlOfDeep.position.copy(throne).setY(throne.y + 2.4);
  scene.add(pearlOfDeep);
  // the finale's few seconds run in game time, counted down by the frame (update below)
  let finaleOn = false, finaleLeft = 0, finaleEnd: (() => void) | null = null;
  let lidShown = false;   // the throne's lid open before the finale: the pictures of the look only (debug `openThrone`)
  const tourItem = marked(ws, { kind: 'flyover', id: TOUR, how: 'auto', active: () => flyoverOf(g)?.active === true });
  const pearlItems = PEARLS.map((p) => marked(ws, { kind: 'part', id: p.flag, how: p.how, at: { x: p.at.x, z: p.at.z } }));
  // the finale waits for the chains, the tour and the pearls; the pet (Bulchik) is the child's own, never needed
  const before = [...declared(g).filter(finaleWaits), tourItem, ...pearlItems];
  const finaleItem = marked(ws, { kind: 'finale', id: FINALE, how: 'act', at: { ...THRONE }, after: before.map((i) => i.id), active: () => finaleOn });
  const all = [...before, finaleItem];
  // the secrets are the child's own, never needed by the finale
  // the chest is in the hold: after Pantsyr's pearl, which opens its door
  const secretItems = SEA_SECRETS.map((id) => marked(ws, { kind: 'secret', id, how: SECRET_HOW[id], at: secrets.at[id], active: () => secrets.active(id), ...(id === CHEST_FLAG ? { after: ['pearl_ship'] } : {}) }));
  // a scene goes on frame by frame with a tap (src/game/story.ts): the child's taps, the walkthrough's too
  const sceneOn = (id: string) => () => story.active && story.id === id;
  const introItem = marked(ws, { kind: 'scene', id: 'story_intro', how: 'tap', active: sceneOn('story_intro') });
  const pearlStoryItem = marked(ws, { kind: 'scene', id: 'story_pearl', how: 'tap', after: [FINALE], active: sceneOn('story_pearl') });
  const own: readonly WorldItem[] = [introItem, tourItem, ...pearlItems, ...secretItems, finaleItem, pearlStoryItem, ...potionItems(ws, 'sea', deepFoot())];
  const restore = () => playScene(stage, 'sea finale', async () => {
    finaleOn = true;
    g.cam.focus = g.above(throne, 2);
    sfx('fanfare');
    g.sparks.burst(g.above(throne, 2.4), '#bff4ff', 60, 5);
    const whole = g.speech.line('sea_pearl_whole', 'story');
    await new Promise<void>((done) => { finaleLeft = 2; finaleEnd = done; });
    ws.final = true; g.persist();
    await whole;
    // the queen's song of a sea that sings again (her arms open to it), then the cat's last words
    const queen = npc('khvylia').actor;
    if (queen.has('Sing')) queen.play('Sing');
    await g.speech.line('khvylia_song', 'story', 0, '🧜‍♀️');
    if (queen.has('Idle')) queen.play('Idle');
    await g.speech.line('sea_final_text', 'story');
    finaleOn = false; g.cam.focus = null;
  }).then(() => playStory(g, 'story_pearl')).then(() => finaleWord(g, 'sea_free'));
  const cabinPearl = pearls.find((p) => p.how === 'act')!;
  // the cat's word of the season, once a season of the sea, as soon as the pack of the seasons is here: a word
  // of an event
  const word = winter ? { key: WINTER_KEY, line: 'sea_winter_word' } : spring ? { key: SPRING_KEY, line: 'sea_spring_word' } : autumn ? { key: AUTUMN_KEY, line: 'sea_autumn_word' } : null;
  let wordAsked = !word || save.year?.said?.[word.key] === true;
  const seasonWord = () => {
    if (!word || wordAsked || !seasonsHere()) return;
    wordAsked = true;
    g.speech.later(word.line as SpokenKey, 2500, {
      life: Infinity,
      offer: 'world', then: (said) => { if (!said) { wordAsked = false; return; } const year = save.year ??= {}; year.said = { ...year.said, [word.key]: true }; g.persist(); },
    });
  };
  let swamFrom: THREE.Vector3 | null = null, swum = 0, quiet = 0;   // where she was a frame ago; m swum since the cat spoke of his bubble
  const cabin = point(CABIN);

  const errands = createErrands(g, scope, npcHost(npcs, ERRANDS, () => ws.final));
  return {
    frame: {
      spots: [
        // the secrets' first: where one's reach meets a character's or the cabin's, theirs is the button
        ...secrets.spots,
        ...hold.spots,
        // «🪟 До ілюмінатора» behind Pantsyr, out of his talk's reach (./voyage-play.ts)
        voyage.spot,
        dolphin.spot,
        hubWay.spot,
        // a resident the voyage holds (in the hold, in its window) has no talk; Pantsyr none while it goes on
        ...npcs.map((n) => {
          const s = talkSpot(n, () => finished(n), () => talkTo(n));
          const free = () => !voyage.holds(n) && !(n === pantsyr && voyage.on());
          return { ...s, on: () => free() };
        }),
        pip.spot(),
        grandpa.spot(),
        school.spot,
        { pos: cabin, r: CABIN_R, label: 'sea_cabin', on: () => waiting(cabinPearl), run: () => take(cabinPearl) },
        { pos: throne, r: THRONE_R, label: 'place', on: () => !finaleItem.done() && ready(finaleItem, all), run: () => { void restore(); } },
        // the errand of the day (src/game/errand-play.ts) last: by the one it is for «Віддати» stands over the talk while she carries
        ...errands.spots,
      ],
      tap: (screenDist) => player.tap(screenDist) || voyage.tap(screenDist) || corals.tap(screenDist) || secrets.tap(screenDist) || creatures.tap(screenDist) || wayside.tap(screenDist) || nest.tap(screenDist) || bigOnes.tap(screenDist),
      afterMove: (time, grounded) => gear.update(time, grounded),
      update: (dt, time, canMove) => {
        errands.update(dt, time, canMove);
        starLanes.update(dt, time, canMove);
        const hp = hero.root.position;
        school.update();
        seasonWord();
        for (const n of npcs) {
          // a resident the voyage holds: the scene turns them, not the heroine
          if (voyage.holds(n)) { n.mark.visible = false; n.actor.update(dt); continue; }
          n.actor.face(Math.hypot(n.pos.x - hp.x, n.pos.z - hp.z) < 7 ? Math.atan2(hp.x - n.pos.x, hp.z - n.pos.z) : n.def.heading, dt, 3);
          n.mark.visible = !finished(n) && !g.busy;
          n.mark.rotation.y = time * 2;
          const f = FIGURE[n.def.id];
          // over the model's head (MODELS: its height in the world, larger than its grey figure's since 2026-11-24)
          n.mark.position.set(n.pos.x, n.pos.y + Math.max(1.4, (f.lift ?? 0) + (MODELS[n.def.id] ?? f.h) + 0.7) + Math.sin(time * 2.5) * 0.15, n.pos.z);
          n.actor.update(dt);
        }
        for (const p of pearls) {
          p.mesh.visible = waiting(p);
          if (!p.mesh.visible) continue;
          p.mesh.position.y = groundY(p.at.x, p.at.z) + 1 + Math.sin(time * 2) * 0.12;
          if (p.how === 'walk' && canMove && Math.hypot(hp.x - p.at.x, hp.z - p.at.z) < TAKE_R) take(p);
        }
        // the way she swims herself: frame by frame, a jump of the walkthrough or a teleport (over 1 m a frame) not counted
        const step = swamFrom ? Math.hypot(hp.x - swamFrom.x, hp.z - swamFrom.z) : 0;
        if (canMove && !player.open && step < 1) swum += step;
        (swamFrom ??= new THREE.Vector3()).copy(hp);
        pip.update(dt, time, canMove);
        grandpa.update(dt, time);
        lock.update(dt, canMove);
        corals.update(dt, time, canMove);
        rings.update(dt);
        dolphin.update(dt, time, canMove);
        secrets.update(dt, time, canMove);
        potion.update(dt, time, canMove);
        hold.update(dt, time);
        floor.partAt.copy(hp);
        voyage.update(dt);
        // the cat's words of the first visit (ONCE): only while she is free and nobody speaks, so no line is cut
        // and never while a task in the world is open: closing one must leave the save as it was
        // and only after QUIET s of game time free so: never in the moment a task or a talk has just ended or begins
        quiet = canMove && !g.busy && !player.open && !speaking() && ws.flags[TOUR] === true && flyoverOf(g)?.active !== true ? quiet + dt : 0;
        if (quiet > QUIET) {
          const once = (flag: string, key: 'sea_cat_bubble' | 'sea_swim_first' | 'sea_cat_wet') => { ws.flags[flag] = true; g.persist(); quiet = 0; void g.speech.line(key, 'hint', 5000); };
          if (!ws.flags[ONCE.bubble]) { once(ONCE.bubble, 'sea_cat_bubble'); swum = 0; }
          else if (!ws.flags[ONCE.swim] && swum > SWIM_SAID_AT) once(ONCE.swim, 'sea_swim_first');
          else if (!ws.flags[ONCE.wet] && npcs.some(finished)) once(ONCE.wet, 'sea_cat_wet');
          else {
            // the sea waking, told by the cat at the 1st, 3rd and 5th pearl back (MAGIC_LINES), each once
            const k = magicWordDue(MAGIC_LINES, back(), (m) => ws.flags[toldFlag(m)] === true, ws.final);
            if (k !== undefined) { ws.flags[toldFlag(k)] = true; g.persist(); quiet = 0; void g.speech.line(MAGIC_LINES[k as keyof typeof MAGIC_LINES], 'story'); }
          }
        }
        if (finaleEnd && (finaleLeft -= dt) <= 0) { const done = finaleEnd; finaleEnd = null; done(); }
        pearlOfDeep.visible = ws.final;
        // the throne's lid opens under the pearl in the finale's seconds and stays open
        floor.throne.open(ws.final || lidShown ? 1 : finaleEnd ? 1 - finaleLeft / 2 : 0);
        chest.update(dt);
        creatures.update(dt);
        wayside.update(dt); nest.update(dt);
        magic.update(dt);
        fry?.update(time);
        if (butterflies) { butterflies.mesh.visible = !g.camTask; butterflies.update(time); }
        leaves?.update(time);
        stayed?.update(time);
        pearlOfDeep.rotation.y = time;
      },
      // Pip's command she walks to leads over everything else while it runs (its sparkles only at its last rung)
      goal: pip.goal(() => {
        const errand = errands.goal();
        if (errand) return errand;
        const l = lock.goal() ?? corals.goal();
        if (l) return l;
        const p = pearls.find(waiting);
        if (p) return p.mesh.position;
        const n = npcs.find((x) => !finished(x));
        if (n) return n.pos;
        // the easel when every piece is found and the picture not set (src/game/easel.ts): after the friends, before the finale
        return g.easel.goal() ?? (finaleItem.done() ? errands.invite() : throne);
      }),
      animate: (_dt, time) => { flies.update(time); hubWay.update(time); shafts.sway(time); surface.update(time); floor.sway(time); bigOnes.update(time); bubbles.update(time); player.update(time); },
      focusDist: () => 6.5,
      beforeRender: (hp) => {
        sky.sun.position.copy(hp).add(sky.sunOffset); sky.sun.target.position.copy(hp);
        floorLife.update(hp, g.renderer, g.camera);
        floorLife.keepOff(worldTaskOf(g));
      },
    },
    debug: {
      npcs,
      // the tour as the first world's: played without a mark, its points with the moment each is passed, its player
      // the episodes of the world for the walkthrough (tools/world-pass.mjs step 4e):       // a place to sit under water (src/game/perch.ts; the customer's «да» of 2026-12-09): the lookout of the whale, by its
      // rim (from its middle the edge of its gentle side is farther than she looks); the walkthrough's step of it
      // (tools/world-pass.mjs) puts her there
      more: { errands: errands.debug, rings: rings.debug, dolphin: dolphin.debug, episodes: [voyageEpisode(voyage, pantsyr.pos), schoolEpisode(school), dolphinEpisode(dolphin)], get perchAt() { const x = LOOKOUT.x + LOOKOUT.r - 0.3, z = LOOKOUT.z; return { x, z, y: ground.support?.(x, z, 99) ?? ground.height(x, z) }; }, flyoverPlayer: flyover, flyover: () => { void tour(g, { record: false }); }, flyoverPoints: SEA_FLYOVER.points.map((p, i) => ({ ...p, t: flyover.times[i] })),
        // what the walkthrough checks of the winter (tools/world-pass.mjs 5c): no snow under water, the garland a mesh of its own,
        // the numbers of the lanterns tapped as cards; the chest in the hold in the picture, not white
        winterCheck: { key: WINTER_KEY, resident: 'iskorka', task: 'lanterns', snowless: true, mesh: 'sea-winter-lanterns', cards: true, spots: [
          { name: 'season-winter-entry', where: 'the way in', x: SPAWN.x, z: SPAWN.z },
          { name: 'season-winter-hold', where: 'the chest in the hold', x: secrets.at.ship_chest.x, z: secrets.at.ship_chest.z },
        ] },
        // and of the spring: the school of fry that stays by Bulk a mesh of its own
        seasonChecks: { spring: { key: SPRING_KEY, resident: 'bulk', task: 'fry', snowless: true, mesh: 'sea-spring-made', spots: [
          { name: 'season-spring-entry', where: 'the way in', x: SPAWN.x, z: SPAWN.z },
          { name: 'season-spring-reef', where: 'the reef', x: ZONES.reef.x + 9, z: ZONES.reef.z },
        ] },
        // of the autumn: his things, set in order, one mesh by him
        autumn: { key: AUTUMN_KEY, resident: 'kleshnya', task: 'storm', snowless: true, mesh: 'sea-autumn-made', spots: [
          { name: 'season-autumn-entry', where: 'the way in', x: SPAWN.x, z: SPAWN.z },
          { name: 'season-autumn-grotto', where: 'by the grotto', x: ZONES.grotto.x - 8, z: ZONES.grotto.z },
        ] },
        // of the summer: the ring of shells about her; no word of the cat (the sea's own look)
        summer: { key: SUMMER_KEY, resident: 'khvylia', task: 'heaps', word: false, snowless: true, mesh: 'sea-summer-made', spots: [
          { name: 'season-summer-entry', where: 'the way in', x: SPAWN.x, z: SPAWN.z },
        ] } },
        // the map as the measurements of the grey build read it (tools/sea-grey.mjs): its stretch, zones, ways, landmarks
        seaMap: { scale: SCALE, zones: ZONES, paths: PATHS, landmarks: LANDMARKS, route: ROUTE, swim: SWIM_HEIGHT, ground: (x: number, z: number) => groundY(x, z) },
        bubbles: () => ({ cat: waterOf(g)?.catBubble.visible === true }),
        // Pip (Season 2, src/game/pip-world.ts): shown, his mark, the step of his request, the pieces; start() taps him
        pip: pip.debug,
        grandpa: grandpa.debug,
        // the school (./school-play.ts): its place, its bell, a lesson on, the mark of the save, the cat's word said
        school: school.debug,
        // the gate as the solved shell lock leaves it - its doors sunk into the floor (tools/sea-grey.mjs looks at the throne so)
        openGate: () => lock.opened(true),
        // the throne's lid as the finale leaves it (the pictures of the landmarks)
        openThrone: () => { lidShown = true; },
        // the creatures of no task (kind, state, position, taps), the middle of one's body over its point, one held still
        creatures: creatures.herd.all,
        creatureBody: (i: number) => creatures.bodyOf(creatures.herd.all[i]),
        holdCreature: (i: number, at: [number, number, number] | null) => creatures.herd.hold(creatures.herd.all[i], at && new THREE.Vector3(...at)),
        // the life by the ways (./wayside.ts): kind, where, how far out or puffed, taps
        wayside: wayside.herd.all,
        // up high (src/game/swim.ts): the shell on the yard, the turtles and the ray (where, rolling)
        nest: nest.state, bigOnes: bigOnes.state,
        // the cut-scenes' player (./story.ts): the tools skip a scene on the way (tools/sea-grey.mjs)
        story,
        // the magic of the sea (WORLD-09): `magic.value` shown, `magic.target` the save's; setMagic(v) shows v at once, null the save's
        magic, setMagic: (v: number | null) => magic.set(v),
        // the secrets (./secrets.ts): where each is found and its things, for their pictures and their draw calls
        seaSecrets: { at: secrets.at, ...secrets.debug },
        seaHold: { doorIn: { x: hold.doorIn.x, z: hold.doorIn.z }, doorOut: { x: hold.doorOut.x, z: hold.doorOut.z }, chest: { ...CHEST }, inside: () => hold.inside() },
        // a clip of the heroine held at her swimming height (tools/sea-grey.mjs pictures her talking and dancing in the
        // water): the game is busy meanwhile, as in a conversation, so her own moving does not take it back; null lets go
        pose: (clip: string | null) => { g.busy = clip !== null; if (clip) hero.play(clip, 0.2); } },
      talk: (id) => talkTo(npc(id)),
      // a pearl waiting in the world: the heroine is put on it (walk) or it is taken (act) - the walkthrough's way to `part`
      cheatWorld: () => {
        if (worldTaskDoor(g).solve()) return 'world task';
        if (lock.cheat()) return 'lock';
        if (corals.cheat()) return 'corals';
        const s = secrets.cheat();
        if (s) return s;
        const p = pearls.find(waiting);
        if (!p) return '';
        if (p.how === 'act') { take(p); return 'part'; }
        hero.root.position.set(p.at.x, groundY(p.at.x, p.at.z) + SWIM_HEIGHT, p.at.z);
        return 'part';
      },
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

/** The Underwater Kingdom: listed in src/worlds/index.ts in every build (published 2026-11-24). */
export const sea: WorldDef<SeaLoads, WorldSky> = {
  id: 'sea',
  shelf: 2,
  spawn: SPAWN,
  // out of the arch of the Great Tree east of the spawn, from the hub (./hub-way.ts); else where she was, or at the spawn
  arrive: arriveFrom,
  ground,
  characters: FRIENDS,
  strings,
  music: MUSIC,
  move: { kind: 'swim', height: SWIM_HEIGHT },
  worldTasks: [LOCK, HALF_STEP],
  collect: COLLECT,                  // shells and coral twigs (PLAY-25, ./collect.ts), the pieces of its picture (PLAY-29)
  easel: EASEL,                      // where she sets those pieces (./layout.ts)
  mystery: { spots: MYSTERY_SPOTS, play: (star, level) => ringsNow?.play(star, level) ?? null },   // the mysterious stars (PLAY-24, ./layout.ts, ./hiding.ts)
  daily: { places: DAILY_PLACES },   // the find of the day (PLAY-26)
  enPlaces: EN_PLACES,               // the places of Pip's command, the big shells (WORLD-27, ./en-places.ts)
  readPlaces: READ_PLACES,           // the big shells by their colours: what a scroll can name (LEARN-40, PLAY-42)
  // PLAY-07: the four secrets (./secrets.ts); the hold's chest is the world's chest (PLAY-08)
  secrets: SEA_SECRETS,
  chest: CHEST_FLAG,
  // PLAY-09: Bulchik, behind the great shell of the garden once Bulk's chain is done and he has asked for him
  pet: { species: 'bulchik', at: BULCHIK, after: 'bulk', found: 'sea_pet_found', follow: 'sea_pet_follow' },
  sky: buildSky,
  load: loadSea,
  build: buildSea,
};
