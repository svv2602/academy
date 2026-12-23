import { createRide } from './ride-play';
import { createLedgePlay, ledgeEpisode } from './ledge-play';
import { feastDue } from '../../game/arch';
import { lighten } from '../../game/own-tale';
import { moveAll, type OldChain } from '../../game/chains';
import { createFlightPlay, flightEpisode, flown } from './flight-play';
import { createPostcardPlay, postcardEpisode } from './postcard-play';
import { postcardOf } from './postcard';
import { markOf } from '../../game/marks';
import { FLOWN_HEADING, FLOWN_HOME } from './flight';
import * as THREE from 'three';
import { rig, tint, type Rig } from '../../core/assets';
import { setCast, sfx, speaking, willSay } from '../../core/audio';
import type { Save } from '../../core/save';
import { worldClips } from '../../core/voice';
import { Actor } from '../../game/actor';
import { talkSpot } from '../../game/talk-spot';
import { loadFailed } from '../../game/boot';
import { createStage, type Game } from '../../game/context';
import { declared, finaleWaits, marked, ready } from '../../game/describe';
import { createDialogue } from '../../game/dialogue';
import { flyoverOf, setTour, tour } from '../../game/flyover';
import { playStory, setStories, storyOf } from '../../game/story';
import { createGear } from '../../game/gear';
import type { Spot } from '../../game/player';
import type { WorldScope } from '../../game/scope';
import { createStarLanes } from '../../game/star-lanes';
import { LANES, SHOW_R as LANE_SHOW_R } from './lanes';
import { loadOwnPets } from '../../game/pets';
import { playScene } from '../../game/stage';
import type { BuiltWorld, CharacterDef, MusicParams, Npc, WorldDef, WorldItem, WorldLines, WorldSky, WorldTask } from '../../game/world';
import { taskFrame, worldTaskDoor } from '../../game/worldtasks/core';
import { worldTaskPlayer, worldTaskProblems } from '../../game/worldtasks/play';
import { CLOUD_STEP, GAP_AT, createCloudBridge } from './cloud-bridge';
import { CLOCK_STEP, createClock } from './clock';
import { WINDS_STEP, createWinds, flightSeconds } from './ship';
import { createSkyCreatures, lambsAway } from './creatures';
import { SKY_DOME_NAME, SKY_STEPS, createSkyMagic } from './magic';
import { SEASON_MOTES, skyDome, uAurora, type SkyLook } from '../../game/meadow/meadow';
import { isWinter, season as seasonOfPlace } from '../../game/season';
import { dressSkyWinter } from './winter-look';
import { buildSkyWinterPack } from './winter-pack';
import { WINTER_KEY, createWinterRequest } from './winter-request';
import { dressSkyAutumn } from './autumn-look';
import { buildSkyAutumnPack } from './autumn-pack';
import { AUTUMN_KEY, createAutumnRequest } from './autumn-request';
import { SPRING_PETALS, dressSkySpring } from './spring-look';
import { buildSkySpringPack } from './spring-pack';
import { SPRING_KEY, createSpringRequest } from './spring-request';
import { KITE_MADE, SUMMER_KEY, buildKite, createSummerRequest } from './summer-request';
import { seasonsHere } from '../../game/season-pack';
import { buildSkyAir, buildSkyClouds, buildSkyFlowers, buildSkyGrass, buildSkyStones } from './life';
import { loadSkyProps, type SkyProps } from './props';
import { CHEST_FLAG, SECRET_HOW, SKY_SECRETS, createSkySecrets } from './secrets';
import { createSkyPotion, pathFoot } from './potion';
import { createLeap, leapEpisode } from './leap-play';
import { potionItems } from '../../game/potion-item';
import { worldPip } from '../../game/pip-world';
import type { SpokenKey } from '../../ui/strings';
import { worldGrandpa, type WorldGrandpa } from '../../game/grandpa-world';
import { createSkyLetter } from './letter';
import { signpostDebug } from '../../game/signpost-world';
import { AIRSHIP_MOORING, EN_GIVEN, EN_PLACES, PIP_PLACE, READ_PLACES, SIGN_POST } from './en-places';
import { SKY_FLYOVER } from './flyover-path';
import { SKY_STORIES } from './story';
import { tellWhenQuiet, wordsAfter } from '../../game/task-words';
import { voices } from './voices';
import { arriveFrom, createHubWay } from './hub-way';
import { COLLECT, DAILY_PLACES } from './collect';
import { BRIDGES, CLOUD_GAP, CLOCK, EASEL, GANGWAY, HALF, ISLANDS, LANDING, LANDMARKS, MILLS, MYSTERY_SPOTS, PATHS, RAIL, BRIDGE_W, RAY_ISLET, ROUTE, SCALE, SHRINE, SPAWN, ZONES } from './layout';
import { skyWay } from './way';
import { paintedAt } from './landmarks';
import { buildScenery } from './scenery';
import { SUN_OFFSET } from './cloud-sea';
import { strings } from './strings';
import CLIPS from './clips.json';
import { buildGround, colliders, ground, height, islandAt, pathDist } from './terrain';
import { TRADES } from './trade';
import { CHIRIKA_COLOURS, CHIRIKA_MARKS, GROMYKHALO_COLOURS, SKY_FIGURES, SKY_MODELS } from '../residents';
import { wearBirdMarks } from '../../game/bird-marks';
import type { WingsOffer } from '../../game/world-wings';
import { createErrands, npcHost } from '../../game/errand-play';
import { afterFinale } from '../../game/explore-lead';
import { standFor } from '../../game/final-party';
import { AFTER_FINALE, STAND } from './star-plane';
import { createStarPlane } from './star-plane-play';
import { ERRANDS } from './errands';

/** The world's wings (src/game/world-wings.ts): mertsal gives them for a potion of the world and 40 stars, once the chain is done. */
const WINGS: WingsOffer = { who: 'mertsal', wings: 'wings_cloud', potion: 'cloud', price: 40 };

/**
 * The Sky Islands (WORLD-05), the grey build (WORLD-12), step 1: the six islands of docs/worlds/world-5.md in simple
 * shapes at their real sizes, stretched by one number (./layout.ts SCALE, `?scale=`), the cloud bridges between them and
 * their closed edges (./terrain.ts), the observatory and the airship as the landmarks (./landmarks.ts), the five
 * characters as figures of their height with their chains of tasks the game already has, the two rays that lie in the
 * world, the finale at the observatory, the tour and the arch back to the Great Tree (./hub-way.ts). The airship's
 * flight (WORLD-23 later) stands in as an action at the gangway that takes her to the far islet and back. It loads no
 * file and speaks no line of its own: the conversations say the shared recorded lines, as the Sweet Land's grey build
 * did. The registry lists it only in a build made with `--mode grey` (src/worlds/index.ts): the published game does
 * not change. What the measurements of the grey build read: tools/sky-grey.mjs.
 */

/**
 * The characters (docs/worlds/world-5.md, the table «Персонажи»). Lazur's last step is the cloud bridge over the gap
 * in the bridge to the dragon island (WORLD-25, ./cloud-bridge.ts), played in the world since step 2; Mertsal's third,
 * the observatory's clock (WORLD-24, ./clock.ts: the gears found, the gears on the axle, the hands set), since step 3.
 * The wind route (WORLD-23, no skill) stands in as the number house of the Sweet Land's stand-in (LATER_IN_WORLD). `part`: the ray is not handed
 * over - the character says where it lies (in the clock, on the far islet; WORLD-08), and she takes it there by the
 * action button (RAYS). The colours of the rays: the Star's gold, each a little its own.
 */
/** Gromykhalo's words of a meeting again before his first flight (after it: ./flight-play.ts, `gromykhalo_again_flown`). */
const GROMYKHALO_AGAIN: readonly SpokenKey[] = ['gromykhalo_again_1', 'gromykhalo_again_2'];
/** Chirika's words of a meeting again before her own letter (after it: ./postcard-play.ts, `chirika_post_again`). */
const CHIRIKA_AGAIN: readonly SpokenKey[] = ['chirika_again_1', 'chirika_again_2'];
export const FRIENDS: readonly CharacterDef[] = lighten([
  { id: 'lazur', emoji: '☁️', x: ZONES.castle.x - 3, z: ZONES.castle.z + 1, heading: 0.4, steps: ['tale', CLOUD_STEP], plays: ['compare', 'add'], shard: '#ffd54a',
    hi: 'lazur_hi', asks: [null, 'lazur_t3'], thanks: 'lazur_done', again: ['lazur_again_1', 'lazur_again_2'] },
  { id: 'gromykhalo', emoji: '🐉', x: ZONES.dragon.x + 3, z: ZONES.dragon.z + 2.5, heading: 1.3, steps: ['tale'], plays: ['count', 'sub', 'pattern'], shard: '#ffc93c',
    hi: 'gromykhalo_hi', asks: [null], thanks: 'gromykhalo_done', again: GROMYKHALO_AGAIN },
  { id: 'mertsal', emoji: '🔭', x: ZONES.observatory.x - 3, z: ZONES.observatory.z + 3, heading: 0.3, steps: ['tale', CLOCK_STEP, 'part'], plays: ['simon', 'pattern'], shard: '#ffe27a',
    hi: 'mertsal_hi', asks: [null, 'mertsal_t3', null], thanks: 'mertsal_done', again: ['mertsal_again_1', 'mertsal_again_2'] },
  { id: 'veterok', emoji: '🧭', x: ZONES.pier.x - 3, z: ZONES.pier.z + 1.5, heading: 2.8, steps: ['tale', WINDS_STEP, 'part'], plays: ['order', 'compose'], shard: '#ffb84a',
    hi: 'veterok_hi', asks: [null, 'veterok_t3', null], thanks: 'veterok_again_1', again: ['veterok_again_2', 'veterok_again_1'] },
  { id: 'chirika', emoji: '🐦', x: ZONES.mills.x - 3, z: ZONES.mills.z + 3, heading: 4.4, steps: ['tale'], plays: ['pairs', 'add', 'sort'], shard: '#fff09a',
    hi: 'chirika_hi', asks: [null], thanks: 'chirika_done', again: CHIRIKA_AGAIN,
    after: 'chirika_pet_ask' },
]);
/**
 * The chains before item 1 «житель — одна задача» (2026-12-11; src/game/chains.ts): a save begun under them is moved
 * once as she enters the world. `asked` - the indices of the questions the story took the place of.
 */
export const OLD_STEPS: Readonly<Record<string, OldChain>> = {
  lazur: { steps: ['compare', 'add', CLOUD_STEP], asked: [0, 1] },
  gromykhalo: { steps: ['count', 'sub', 'pattern'], asked: [0, 1, 2] },
  mertsal: { steps: ['simon', 'pattern', CLOCK_STEP, 'part'], asked: [0, 1] },
  veterok: { steps: ['order', 'compose', WINDS_STEP, 'part'], asked: [0, 1] },
  chirika: { steps: ['pairs', 'add', 'sort'], asked: [0, 1, 2] },
};

/**
 * The steps that become tasks in the world in a later step of the grey build, each standing in now as the panel task
 * of the same skill: whose chain, the number of the step, its stand-in, the card of the task in the world and its
 * skill (the wind route is written to no skill, docs/worlds/world-5.md question 3; the clock writes each of its steps to
 * its own skill - the last, the hands, to addition). Played in the world, the step's id becomes the task's own (the
 * world's `tasks` and `worldTasks`), as the Sweet Land's did.
 */
/** rad: how steeply the camera looks at the cloud bridge (a task's frame on the ground looks from FRAME_PITCH, 0.8). */
export const CLOUDS_PITCH = 0.42;

/** The steps played as tasks in the world (WorldDef.worldTasks): Lazur's cloud bridge, Mertsal's clock, Veterok's route of the winds. */
export const WORLD_TASKS: readonly string[] = [CLOUD_STEP, CLOCK_STEP, WINDS_STEP];

export const LATER_IN_WORLD: readonly { owner: string; step: number; now: string; card: string; skill: string | null }[] = [];

/** The shape of each character in the grey build: its height, its girth, its colour, the mark of its kind on its top. */
const FIGURE = SKY_FIGURES;

/**
 * The rays that lie in the world (WORLD-08): whose chain says where, the flag of the ray taken (the id of its item),
 * where it is taken and the label of its action. In step 1 both are taken by the action at their place: ray 3 at the
 * clock's stand (WORLD-24 later opens it at the end of the clock's three steps), ray 4 among the far islet's flowers
 * (the airship takes her there: WORLD-23 later, the gangway's action now).
 */
export const RAYS = [
  { owner: 'mertsal', flag: 'ray_clock', hint: 'mertsal_hint', spot: CLOCK, at: CLOCK, label: 'sky_clock', found: 'sky_ray_clock_found' },
  { owner: 'veterok', flag: 'ray_island', hint: 'veterok_hint', spot: RAY_ISLET, at: RAY_ISLET, label: 'sky_flowers', found: 'sky_ray_island_found' },
] as const;
export const FINALE = 'final';
/**
 * Does the ray of `owner`'s chain shine now? From the moment its step is the chain's next - the clock mended, the route of
 * the winds made - with no talk in between: the airship carries her off to the islet at once, and the ray is what she
 * finds there (2026-12-23; the hint flag of the conversation is not asked, a save stopped there shines too).
 */
export const rayShines = (quests: Readonly<Record<string, number>>, owner: string): boolean =>
  quests[owner] === FRIENDS.find((c) => c.id === owner)!.steps.indexOf('part');
/** The flag of the cat's word at the edge of an island, said once (the draft's f5_edge); m from the rail it is said. */
const EDGE_SAID = 'edge_said', EDGE_NEAR = 1.2;
const TOUR = 'toured';
/** m: the action spot of a ray's place; the shrine's; the gangway's. */
const RAY_R = 2.6, SHRINE_R = 3;
/** rad/s: the windmills' sails, still until the Star is whole (WORLD-09 later turns them by the rays back). */
export const SAILS_TURN = 0.6;
/** rad/s: the clock's hands once the Star is whole. */
export const HANDS_TURN = 0.8;
/** s of game time the five rays fly up over the dome in the finale. */
const GATHER_S = 2;

const LINES: WorldLines = { partGiven: 'npc_next', allParts: 'sky_all_rays', partTitle: 'sky_part', partText: 'sky_count' };
/** A wide Lydian mode of D, airy (the grey build's own; VOICE-12 later gives the world its own: «свой лад, широкий»). */
const MUSIC: MusicParams = {
  scale: [293.7, 329.6, 370, 415.3, 440, 493.9, 554.4],
  chords: [[146.8, 220, 370], [164.8, 246.9, 415.3], [110, 164.8, 277.2]],
};

/** The sky of the islands: pale blue at the magic 0 over a haze of the sky's colour (docs/worlds/world-5.md «Край мира», «Мир оживает»). */
export const SKY = { background: '#cfe6ff', haze: '#dcecff', sun: '#fff6e6', sunPower: 2.4, skyLight: '#f0f7ff', groundLight: '#c8d8e8', hemiPower: 1.6 };
/** m: the radius of the dome of the sky (WORLD-30 K1), inside the camera's reach, round the camera as the first world's. */
export const SKY_RADIUS = 400;
/** The dome of the sky with no magic: the pale blue of the islands (./magic.ts SKY_STEPS leads it through the rays to the sunset). */
const SKY_DOME: SkyLook = {
  fog: [SKY.haze, SKY.haze], fogNear: HALF * 0.8, fogFar: [HALF * 2.2, HALF * 2.2], hemi: [SKY.hemiPower, SKY.hemiPower], sun: [SKY.sunPower, SKY.sunPower],
  horizon: [SKY_STEPS.horizon[0], SKY_STEPS.horizon[0]], mid: [SKY_STEPS.mid[0], SKY_STEPS.mid[0]], top: [SKY_STEPS.top[0], SKY_STEPS.top[0]],
  sunDir: [-20, 34, 16], disc: [1, 0.95, 0.85], warm: [1, 0.8, 0.55],
  hemiSky: SKY.skyLight, hemiGround: SKY.groundLight, sunColor: SKY.sun, shadow: { half: 26, far: 120 },
};
function buildSky(scene: THREE.Scene): WorldSky {
  // the colour behind everything stays (./magic.ts follows it); the dome (WORLD-30 K1) is drawn over it, named for the magic
  scene.background = new THREE.Color(SKY.background);
  // the evening over the islands (src/game/daytime.ts): their bright haze takes half of the peach, else it goes dull
  scene.userData.daytime = { haze: 0.45 };
  const dome = skyDome(scene, SKY_DOME, SKY_RADIUS);
  dome.sky.name = SKY_DOME_NAME;
  return { sun: dome.sun, sunOffset: new THREE.Vector3(SUN_OFFSET.x, SUN_OFFSET.y, SUN_OFFSET.z) };
}

/**
 * The characters' models (step 6, the customer's decisions of 2026-11-18 and 2026-11-25; CREDITS.md): Lazur, Mertsal
 * and Veterok from Meshy with our own skeletons and clips (Veterok keeps his hands on his hips: his arms have no bones),
 * Gromykhalo the CC0 Dragon Evolved (Quaternius) with its own clips named for the game, Chirika the first world's
 * bird, bigger (0.85 m: at 0.6 she did not read in the game, the lead's decision of 2026-11-25) and in her colours. The world's own files (models/sky/, TECH-09) by their height in metres - their figures' (FIGURE); the
 * bird is the core's (models/creatures/). Idle, Talk, and Cheer for the finale where a model has them.
 */
export const MODELS = SKY_MODELS;

/**
 * The files of the islands: the characters' models (the heroine and the cat are the game's) and the models of its
 * things (step 6b, ./props.ts: the airship's Sail Ship, the windmills, the little dragons), and Pushok's (the pet).
 * Null = failed (TECH-08).
 */
async function loadSky(_scene: THREE.Scene, _save: Save, _touch: boolean, scope: WorldScope): Promise<{ rigs: Record<string, Rig>; props: SkyProps } | null> {
  const loads = await Promise.all([
    Promise.all(Object.entries(MODELS).map(async ([id, m]) => [id, await rig(m.path, m.h)] as const)).then((e) => Object.fromEntries(e) as Record<string, Rig>),
    loadSkyProps(),
    // Pushok, the pet of the islands: a file of the world, loaded as a pet's (src/game/pets.ts); missing, he stays at home
    loadOwnPets('sky', ['pushok'], scope),
  ]).catch((e: unknown) => { loadFailed(e); return null; });
  if (!loads) return null;
  const [rigs, props] = loads;
  // the good dragon green and gold (docs/worlds/world-5.md), not the CC0 model's own brown and orange
  tint(rigs.gromykhalo.model, GROMYKHALO_COLOURS); tint(rigs.chirika.model, CHIRIKA_COLOURS);
  // Chirika a swallow, not a cockatiel: a rust throat and a forked tail (+1 call)
  const marks = wearBirdMarks(rigs.chirika.model, CHIRIKA_MARKS);
  scope.own(() => { marks.removeFromParent(); marks.geometry.dispose(); (marks.material as THREE.Material).dispose(); });
  return { rigs, props };
}
/** Gromykhalo's and Chirika's colours (../residents.ts): the hub tints them the same at the final chapter. */
export { CHIRIKA_COLOURS, GROMYKHALO_COLOURS };
type SkyLoads = NonNullable<Awaited<ReturnType<typeof loadSky>>>;

/**
 * Where Pushok waits (WorldDef.pet): 4.5 m from the east windmill (MILLS[1]) toward the little one, inside the rail -
 * out from under the CC0 mill's balcony (at 3.2 m he stood half under it).
 */
export const PUSHOK = { x: MILLS[1].x + Math.cos(1.5) * 4.5, z: MILLS[1].z + Math.sin(1.5) * 4.5 } as const;

/**
 * m: who sits up on a perch at her place and how high its top is. Chirika the bird has no clips and lay flat on the
 * ground; up on the windmills' mailbox she sits as a postwoman, talking down to the heroine (the lead's decision of
 * 2026-11-25). Her talk's camera and her mark go up with her: both are over her point (src/game/dialogue.ts).
 */
export const PERCH: Readonly<Record<string, number>> = { chirika: 1.2 };

/** The mailbox Chirika sits on: a post and a blue box with a red flag, its flat top `h` over `y` (one painted mesh). */
function mailbox(scene: THREE.Scene, def: CharacterDef, h: number, y: number): THREE.Mesh {
  const box = 0.42, post = h - box;
  return paintedAt(scene, `perch-${def.id}`, def.x, def.z, [
    [new THREE.CylinderGeometry(0.07, 0.09, post, 6).translate(0, post / 2, 0), '#8a5a3a'],
    [new THREE.BoxGeometry(0.5, box, 0.7).translate(0, post + box / 2, 0), '#4a7fd0'],
    [new THREE.BoxGeometry(0.52, 0.04, 0.72).translate(0, h - 0.02, 0), '#ff9a3c'],
    [new THREE.BoxGeometry(0.03, 0.26, 0.04).translate(0.27, h - 0.1, -0.2), '#6a4a2a'],
    [new THREE.BoxGeometry(0.03, 0.12, 0.18).translate(0.27, h - 0.03, -0.12), '#e8483c'],
  ], def.heading, y);
}

/** A character of the grey build: a figure of its height and colour on a rig with no clips (Actor plays none). */
function figure(id: string): Rig {
  const f = FIGURE[id], root = new THREE.Group(), model = new THREE.Group();
  const body = new THREE.Mesh(new THREE.CapsuleGeometry(f.r, Math.max(0.01, f.h - f.r * 2), 4, 10), new THREE.MeshStandardMaterial({ color: f.color, roughness: 0.8 }));
  body.position.y = f.h / 2; body.castShadow = true;
  const top = new THREE.Mesh(new THREE.SphereGeometry(f.r * 0.7, 10, 8), new THREE.MeshStandardMaterial({ color: f.top, roughness: 0.5 }));
  top.position.y = f.h + f.r * 0.3;
  model.add(body, top);
  root.add(model);
  return { root, model, clips: new Map() };
}

/** A ray of the Star: a golden spike of light (the parts in the world, the five of the finale). */
function rayMesh(color: string): THREE.Group {
  const g = new THREE.Group();
  const spike = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.9, 5), new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 0.8, roughness: 0.2 }));
  g.add(spike);
  return g;
}

let rideNow: ReturnType<typeof createRide> | null = null;

function buildIslands(g: Game, L: SkyLoads, sky: WorldSky, scope: WorldScope): BuiltWorld {
  const { scene, hero, save, ws, flies, groundY } = g;
  // a save begun before item 1 «житель — одна задача» (2026-12-11): its chains counted again in the new steps, once
  if (moveAll(ws, FRIENDS, OLD_STEPS)) g.persist();
  // The colliders are one list of the module: the world empties it as it is left, a second entry starts from none.
  scope.own(() => { colliders.length = 0; });
  // its own voice (TECH-09): each character with its voice (./voices.ts), the clips of voice/sky/ (./clips.json) while
  // the world is played; the next world starts with the narrator's only
  setCast(voices);
  scope.own(() => setCast({ narrator: '', cast: {} }));
  scope.own(worldClips('sky', CLIPS));
  // the winter (WORLD-31): the ground in its own colours of snow (./terrain.ts groundColor), the rest by ./winter-look.ts
  const winter = isWinter();
  // the autumn (WORLD-31): rusty crowns (./scenery.ts AUTUMN_CROWNS), gold grass, a wedge of birds; the rest by ./autumn-look.ts
  const autumn = seasonOfPlace.now === 'autumn';
  // the spring (WORLD-31): fresh grass (./life.ts SPRING_GRASS), petals in the air; the rest by ./spring-look.ts
  const spring = seasonOfPlace.now === 'spring';
  // the summer: the islands' usual look; Lazur's kite over her once her «Повітряні змії» is done (./summer-request.ts)
  const summer = seasonOfPlace.now === 'summer';
  scene.add(buildGround(undefined, undefined, winter, spring));
  const scenery = buildScenery(scene, L.props, autumn, spring);
  // the arch back to the Great Tree on the castle island (./hub-way.ts): she comes out of it from the hub
  const hubWay = createHubWay(g);
  const gear = createGear(g.heroRig, g.heroRig.gear, [], g.sparks);
  const point = (p: { x: number; z: number }, y = 0) => new THREE.Vector3(p.x, groundY(p.x, p.z) + y, p.z);

  const starMat = new THREE.MeshStandardMaterial({ color: '#ffe066', emissive: '#ffb300', emissiveIntensity: 1.1, roughness: 0.3 });
  const markGeo = new THREE.OctahedronGeometry(0.22);
  const npcs: Npc[] = FRIENDS.map((def) => {
    const actor = new Actor(L.rigs[def.id] ?? figure(def.id));
    if (actor.has('Idle')) actor.play('Idle');
    // a character on a perch (PERCH) stands on its top: her point, her talk's camera and her mark all up with her
    const up = PERCH[def.id] ?? 0;
    if (up) mailbox(scene, def, up, groundY(def.x, def.z));
    // Gromykhalo lives by the edge once he has flown (./flight-play.ts)
    const by = def.id === 'gromykhalo' && flown(ws) ? { x: FLOWN_HOME.x, z: FLOWN_HOME.z, heading: FLOWN_HEADING } : def;
    const pos = point(by, up);
    actor.root.position.copy(pos); actor.heading = by.heading; actor.root.rotation.y = by.heading;
    g.ground.block(by.x, by.z, FIGURE[def.id].r + 0.3);
    const mark = new THREE.Mesh(markGeo, starMat);
    scene.add(actor.root, mark);
    return { def, actor, pos, mark, idle: 'Idle', timer: 0 };
  });
  const finished = (n: Npc) => (ws.quests[n.def.id] ?? 0) >= n.def.steps.length;
  const npc = (id: string) => npcs.find((n) => n.def.id === id)!;
  // the rays given back when she came in: the cat's words of the magic are for the ones given now (WORLD-09)
  let raysSaid = npcs.filter(finished).length;

  // ----- the rays that lie in the world (WORLD-08): the step `part` of Mertsal's and Veterok's chains -----
  const rays = RAYS.map((r) => {
    const def = FRIENDS.find((c) => c.id === r.owner)!;
    const mesh = rayMesh(def.shard);
    mesh.position.copy(point(r.spot, 1.6)); mesh.visible = false;
    scene.add(mesh);
    return { ...r, mesh, step: def.steps.indexOf('part') };
  });
  type Ray = (typeof rays)[number];
  const waiting = (r: Ray) => rayShines(ws.quests, r.owner);
  let stepDone: (n: Npc, k: number) => void = () => {};
  const take = (r: Ray) => {
    ws.flags[r.flag] = true; r.mesh.visible = false;
    sfx('chime'); g.sparks.burst(r.mesh.position, '#fff0b0', 36, 3);
    // the cat: where the ray was (the draft's f5_ray_*_found), to its end before the character's thanks
    void wordsAfter(g, r.found, '🐱').then(() => stepDone(npc(r.owner), r.step));
  };
  const part: WorldTask = {
    skill: 'count',     // a step of no skill: the conversation reads the skill of a task it runs, never of this one
    start: (n) => { const r = rays.find((x) => x.owner === n.def.id); if (r) { ws.flags[r.hint] = true; g.persist(); } },
    active: () => rays.some(waiting),
    owner: () => rays.find(waiting)?.owner ?? null,
  };


  // the creatures busy with their own things (PLAY-11, ./creatures.ts): birds, little dragons, cloud lambs
  const creatures = createSkyCreatures(g, scope, L.props.drakey, undefined, autumn);
  // the secrets (PLAY-07, ./secrets.ts): the chest on the nook behind the dragon island, the rainbow slide, the clouds
  // that turn into animals, the little dragons' nest
  const secrets = createSkySecrets(g, scope);
  // the place of the sky's potion (part C2b of the cauldron, ./potion.ts): the islet the cloud path leads to
  const potion = createSkyPotion(g, scope);
  // the leap «Хто далі» off the windmill island's north edge: a run, a jump at the line, a flag where she came down (./leap.ts)
  const leap = createLeap(g, scope);
  // Pip by the arch of the Great Tree (Season 2, step 3, WORLD-27, src/game/pip-world.ts): no resident, his model lazy; a
  // tap on him is his request - its signpost at the crossing of the bridges (SIGN_POST), his commands given at EN_GIVEN;
  // the white clouds of his command hang by the bridges (./en-places.ts)
  // his grandpa beside him from the first piece of the worlds 3-5 (WORLD-28, src/game/grandpa-world.ts): met in the scene of that piece
  let grandpa: WorldGrandpa | null = null;
  const starLanes = createStarLanes(g, g.starGeo, scope, LANES, LANE_SHOW_R);   // the yellow stars in lanes (A5a, ./lanes.ts)
  const pip = worldPip(g, PIP_PLACE, scope, EN_GIVEN, SIGN_POST, { afterPiece: () => grandpa?.afterPiece() ?? Promise.resolve() });
  grandpa = worldGrandpa(g, scope, PIP_PLACE, { pip: pip.say, cat: (key) => g.speech.line(key as SpokenKey, 'story') as Promise<void> }, AIRSHIP_MOORING);
  // Chirika's letter by a picture (PLAY-51, ./letter.ts): after her chain, a letter a day to an island by its picture; the
  // white clouds of Pip's command are drawn in one mesh with its mailboxes
  const chirika = FRIENDS.find((c) => c.id === 'chirika')!;
  const letter = createSkyLetter(g, scope, () => (ws.quests.chirika ?? 0) >= chirika.steps.length);
  // the life of the islands (WORLD-30, ./life.ts): grass on their tops, the fluff and the star-fireflies round her
  buildSkyGrass(scene, undefined, autumn ? 'autumn' : spring ? 'spring' : null);
  // the pebbles and the little star-crystals by the ways' edges and the rails (K7)
  buildSkyStones(scene);
  // the drifts of flowers in the sky's colours, more with the magic (K4)
  const flowers = buildSkyFlowers(scene);
  // the winter (WORLD-31): the snowflakes fall in place of the fluff and the star-fireflies; the autumn: the leaves
  const air = buildSkyAir(scene, winter ? { ...SEASON_MOTES.winter, seed: 83 } : autumn ? { ...SEASON_MOTES.autumn!, seed: 83 } : spring ? { ...SEASON_MOTES.spring!, ...SPRING_PETALS, seed: 83 } : undefined);
  // the clouds drifting with the wind between the islands and over them, the cloud mountains far away (K2)
  const clouds = buildSkyClouds(scene);
  // the islands come alive with the rays (WORLD-09, ./magic.ts): it turns the windmills' sails too
  const magic = createSkyMagic(g, scope, { sky, scenery, characters: FRIENDS, winter, autumn });
  const stage = createStage(g, () => g.speech.caption(null));
  // The tasks of the chains: the panel ones by the shared conversation; `part` here. The tasks in the world of a later
  // step (LATER_IN_WORLD) join this record under their own ids, with the world's `worldTasks`.
  // Lazur's cloud bridge (WORLD-25): she asks, the heroine walks to the gap in the bridge to the dragon island, the task
  // opens at its edge; its result is handed to the conversation, which records it in `add` as a panel task. Until it is
  // built the gap cannot be walked across (./terrain.ts): the way to Gromykhalo opens with it.
  // the lambs hidden while a task in the world is open (./creatures.ts lambsAway)
  const player = lambsAway(worldTaskPlayer(g, scope), g.scene);
  // the paper plane on its stand by the stargazer's edge: a flight through rings of stars (./star-plane-play.ts), and with
  // it the party after the finale (src/game/final-party.ts)
  const starPlane = createStarPlane({ g, ws, hidden: () => player.open !== null }, scope);
  const lazur = FRIENDS.find((c) => c.id === 'lazur')!;
  const bridge = createCloudBridge(g, player, scope, scenery.gapDeck);
  bridge.opened((ws.quests.lazur ?? 0) > lazur.steps.indexOf(CLOUD_STEP));
  // Mertsal's clock of the observatory (WORLD-24): the gears found on his island, then its two tasks at the stand; each
  // step recorded in its own skill by the clock itself, ray 3 shows in the clock at the end
  const mertsal = FRIENDS.find((c) => c.id === 'mertsal')!;
  const clock = createClock(g, player, scope, scenery.hands);
  scope.own(() => clock.dispose());
  clock.opened((ws.quests.mertsal ?? 0) > mertsal.steps.indexOf(CLOCK_STEP));
  // Veterok's route of the winds (WORLD-23) and the airship's flight it starts (WORLD-05): no skill; the gangways fly
  // her there and back once it is made
  const veterok = FRIENDS.find((c) => c.id === 'veterok')!;
  // the cloud ride: the first green add/sub star of the day is answered on a cloud in the open sky (./ride.ts)
  const ride = createRide({ g, ws }, scope);
  rideNow = ride; scope.own(() => { if (rideNow === ride) rideNow = null; });
  const winds = createWinds(g, player, scope, scenery.ship, () => rayShines(ws.quests, 'veterok'));
  winds.opened((ws.quests.veterok ?? 0) > veterok.steps.indexOf(WINDS_STEP));
  // the wonder of the sky (PLAY-62, ./ledge-play.ts): once his chain is done, the ledge by the pier's west edge and his sail
  const ledge = createLedgePlay({ g, ws, ship: scenery.ship, chainDone: () => (ws.quests.veterok ?? 0) >= veterok.steps.length }, scope);
  // Gromykhalo's first flight (./flight-play.ts): once his chain is done; after it his word of a meeting again is of it
  const gromykhalo = FRIENDS.find((c) => c.id === 'gromykhalo')!;
  const flightAgain = () => { gromykhalo.again = flown(ws) ? ['gromykhalo_again_1', 'gromykhalo_again_flown'] : GROMYKHALO_AGAIN; };
  flightAgain();
  const flight = createFlightPlay({ g, ws, npc: npc('gromykhalo'), chainDone: () => finished(npc('gromykhalo')), done: flightAgain }, scope);
  // Chirika's own letter (./postcard-play.ts): once her chain is done and a letter of hers delivered; after it her word of
  // a meeting again is of the postcard in her bag
  const postAgain = () => { chirika.again = postcardOf((k) => markOf(ws, k)) ? ['chirika_again_1', 'chirika_post_again'] : CHIRIKA_AGAIN; };
  postAgain();
  const postcard = createPostcardPlay({ g, ws, npc: npc('chirika'), chainDone: () => finished(npc('chirika')), done: postAgain }, scope);
  const tasks: Record<string, WorldTask> = { part, [CLOUD_STEP]: bridge, [CLOCK_STEP]: clock, [WINDS_STEP]: winds };
  const wrongTasks = worldTaskProblems(WORLD_TASKS, tasks);
  if (wrongTasks.length) throw new Error(`the Sky Islands: ${wrongTasks.join('; ')}`);
  // Chirika's request of the winter, «Годівничка» (./winter-request.ts): two feeders, how many grains go into the other;
  // Mertsal's of the autumn, «Відліт птахів» (./autumn-request.ts): a flock, some of it resting on a perch - how many fly
  // Veterok's of the spring, «Шпаківня» (./spring-request.ts): a wedge into a birdhouse, more on a perch - how many came
  // Lazur's of the summer, «Повітряні змії» (./summer-request.ts): which bow comes next on her kite's tail - solved, her
  // kite flies over her at once, and at every entry of the summer after
  let kite: ReturnType<typeof buildKite> | null = null;
  const flyKite = () => { if (!kite && summer) kite = buildKite(scene, { x: lazur.x, y: groundY(lazur.x, lazur.z), z: lazur.z, heading: lazur.heading }); };
  if (summer && save.year?.stickers?.[SUMMER_KEY] === true) flyKite();
  const season = { chirika: createWinterRequest(g, scope, (show) => player.play(show)), mertsal: createAutumnRequest(g, scope, (show) => player.play(show)), veterok: createSpringRequest(g, scope, (show) => player.play(show)),
    lazur: createSummerRequest(g, scope, (show) => player.play(show), flyKite) };
  const dialogue = createDialogue(g, stage, { characters: FRIENDS, lines: LINES, tasks, trades: TRADES, wings: WINGS, season });
  stepDone = dialogue.stepDone;
  // the cat's word of the snow, once a winter of the islands - of the rusty crowns, once an autumn -, as soon as the pack
  // of the seasons is here (its text and clip are the pack's): a word of an event (a quiet moment), kept said in the save
  const word = winter ? { key: WINTER_KEY, line: 'sky_winter' } : autumn ? { key: AUTUMN_KEY, line: 'sky_autumn' } : spring ? { key: SPRING_KEY, line: 'sky_spring' } : null;
  let seasonSaid = !word || save.year?.said?.[word.key] === true;
  const seasonWord = () => {
    if (seasonSaid || !word || !seasonsHere()) return;
    seasonSaid = true;
    g.speech.later(word.line as SpokenKey, 2500, {
      life: Infinity,
      offer: 'world', then: (said) => { if (!said) { seasonSaid = false; return; } const year = save.year ??= {}; year.said = { ...year.said, [word.key]: true }; g.persist(); },
    });
  };

  // ----- the cut-scenes, the tour, the finale -----
  // the cut-scenes (WORLD-13, ./story.ts): the way in at the first entry (src/game/start.ts enterWorld), the Star after the finale
  const story = setStories(g, SKY_STORIES, scope); // the heroine's own frames (./story.ts)
  const flyover = setTour(g, { path: SKY_FLYOVER, visited: () => ws.flags[TOUR] === true, mark: () => { ws.flags[TOUR] = true; g.persist(); } });
  const shrine = point(SHRINE);
  // the five rays of the finale: they fly from the shrine up over the dome and come together there into the Star
  const five = FRIENDS.map((f) => { const m = rayMesh(f.shard); m.visible = false; scene.add(m); return m; });
  const star = new THREE.Mesh(new THREE.OctahedronGeometry(1, 0).scale(1, 1, 0.4), new THREE.MeshStandardMaterial({ color: '#ffd54a', emissive: '#ffc21a', emissiveIntensity: 1, roughness: 0.15 }));
  star.position.copy(scenery.starTop);
  star.name = 'star-of-time';
  scene.add(star);
  // the finale's few seconds run in game time, counted down by the frame (update below)
  let finaleOn = false, finaleLeft = 0, finaleEnd: (() => void) | null = null;
  const tourItem = marked(ws, { kind: 'flyover', id: TOUR, how: 'auto', active: () => flyoverOf(g)?.active === true });
  const rayItems = RAYS.map((r) => marked(ws, { kind: 'part', id: r.flag, how: 'act', at: { x: r.at.x, z: r.at.z } }));
  // the finale waits for the chains, the tour and the rays; the pet (Pushok) and the easel are the child's own, never needed
  const before = [...declared(g).filter(finaleWaits), tourItem, ...rayItems];
  const finaleItem = marked(ws, { kind: 'finale', id: FINALE, how: 'act', at: { ...SHRINE }, after: before.map((i) => i.id), active: () => finaleOn });
  const all = [...before, finaleItem];
  // the secrets are found on the way, the finale does not wait for them
  const secretItems = SKY_SECRETS.map((id) => marked(ws, { kind: 'secret', id, how: SECRET_HOW[id], at: secrets.at[id], active: () => secrets.active(id) }));
  // a scene goes on frame by frame with a tap (src/game/story.ts): the child's taps, the walkthrough's too
  const sceneOn = (id: string) => () => story.active && story.id === id;
  const introItem = marked(ws, { kind: 'scene', id: 'story_intro', how: 'tap', active: sceneOn('story_intro') });
  const starStoryItem = marked(ws, { kind: 'scene', id: 'story_star', how: 'tap', after: [FINALE], active: sceneOn('story_star') });
  const own: readonly WorldItem[] = [introItem, tourItem, ...rayItems, ...secretItems, finaleItem, starStoryItem, ...potionItems(ws, 'sky', pathFoot())];
  const restore = () => playScene(stage, 'sky finale', async () => {
    finaleOn = true;
    g.cam.focus = g.above(shrine, 8);
    sfx('fanfare');
    five.forEach((m) => { m.visible = true; });
    // the cat as the five rays fly together over the dome (the draft's f5_star_whole)
    const whole = g.speech.line('sky_star_whole', 'story');
    await new Promise<void>((done) => { finaleLeft = GATHER_S; finaleEnd = done; });
    // the Star whole over the dome: the clock starts, golden sparks fall over the island
    five.forEach((m) => { m.visible = false; });
    ws.final = true; g.persist();
    // the five are glad of the Star whole again (each its clip of the finale, where it has one), then stand as before
    for (const n of npcs) if (n.actor.has('Cheer') && n.actor.has('Idle')) n.actor.once('Cheer', 'Idle');
    for (const [i, c] of ['#ffd54a', '#fff0b0', '#ffffff', '#cfe6ff'].entries()) g.sparks.burst(g.above(shrine, 5 + i * 2), c, 40, 6);
    g.sparks.burst(scenery.starTop.clone(), '#ffe27a', 60, 3);
    await whole;
    // the clock's chime: Mertsal thanks her for the time going again; then the cat's last words of the world
    await g.speech.line('mertsal_clock_chime', 'story', 0, '🔭');
    await g.speech.line('sky_final_text', 'story');
    finaleOn = false; g.cam.focus = null;
  }).then(() => afterFinale(g, () => {
    // under the scene, which covers the screen: she stands before the paper plane, so the party's picture shows it ahead
    const shown = playStory(g, 'story_star');
    if (storyOf(g)?.active) standFor(g, AFTER_FINALE, STAND);
    return shown;
  }, 'sky_tree_calls'));
  const raySpots = rays.map((r): Spot => ({ pos: point(r.spot), r: RAY_R, label: r.label, on: () => waiting(r), run: () => take(r) }));

  // the winter of the islands (./winter-look.ts), once everything stands, its things in one draw call in place of the
  // flowers and the grass it hides (./winter-pack.ts), and the northern lights in the dome at night
  if (winter) {
    const living = new Set<THREE.Object3D>([hero.root, g.cat.root, ...npcs.map((n) => n.actor.root)]);
    dressSkyWinter(scene, (o) => living.has(o));
    const chirika = FRIENDS.find((f) => f.id === 'chirika')!;
    buildSkyWinterPack(scene, { groundY, feeders: save.year?.stickers?.[WINTER_KEY] === true ? { x: chirika.x, z: chirika.z, heading: chirika.heading } : null });
    uAurora.value = 1;
    scope.own(() => { uAurora.value = 0; });
  }
  // the autumn of the islands (./autumn-look.ts): the flowers faded, its things in one draw call in their place
  // (./autumn-pack.ts) - the perch by Mertsal once his «Відліт птахів» is done
  if (autumn) {
    dressSkyAutumn(scene);
    buildSkyAutumnPack(scene, { groundY, perch: save.year?.stickers?.[AUTUMN_KEY] === true ? { x: mertsal.x, z: mertsal.z, heading: mertsal.heading } : null });
  }
  // the spring of the islands (./spring-look.ts): the pebbles hidden, birdhouses and nests in one draw call in their place
  // (./spring-pack.ts) - Veterok's own birdhouse by him once his «Шпаківня» is done
  if (spring) {
    dressSkySpring(scene);
    buildSkySpringPack(scene, { groundY, house: save.year?.stickers?.[SPRING_KEY] === true ? { x: veterok.x, z: veterok.z, heading: veterok.heading } : null });
  }

  const wayPoint = new THREE.Vector3();
  const errands = createErrands(g, scope, npcHost(npcs, ERRANDS, () => ws.final));
  return {
    frame: {
      spots: [
        // «👉 Покажи Вітерцю» by the pier's west edge while its ledge is open (PLAY-62): before Veterok's own talk
        ledge.spot,
        // «☁️ Допоможи Громихалу» on his way to the edge once his chain is done, out of his talk's reach, and «💪 Ти
        // зможеш!» at the edge (./flight-play.ts)
        ...flight.spots,
        // «✉️ Лист для Цвіріньки» before her, out of her talk's reach (./postcard-play.ts)
        postcard.spot,
        ...secrets.spots,
        ...leap.spots,
        ...starPlane.spots,
        ...npcs.map((n) => {
          const spot = talkSpot(n, () => finished(n), () => { void dialogue.talk(n); }, n.def.id === 'gromykhalo' ? 4.2 : 3.0);
          // Gromykhalo's talk is off while his flight's scene goes on: it walks with him to the edge, where «💪 Ти зможеш!» is
          if (n.def.id === 'gromykhalo') return { ...spot, on: () => !flight.on() && spot.on() };
          // and Chirika's while her own letter's scene goes on (./postcard-play.ts): her bag is tapped, not her talk
          return n.def.id === 'chirika' ? { ...spot, on: () => !postcard.on() && spot.on() } : spot;
        }),
        pip.spot(),
        grandpa.spot(),
        ...letter.spots,
        ...raySpots,
        ...clock.spots,
        ...winds.spots,
        { pos: shrine, r: SHRINE_R, label: 'place', on: () => !finaleItem.done() && ready(finaleItem, all), run: () => { void restore(); } },
        hubWay.spot,
        // the errand of the day (src/game/errand-play.ts) last: by the one it is for «Віддати» stands over the talk while she carries
        ...errands.spots,
      ],
      tap: (screenDist) => winds.tap() || flight.tap(screenDist) || postcard.tap(screenDist) || player.tap(screenDist) || creatures.tap(screenDist),
      afterMove: (time, grounded) => gear.update(time, grounded),
      update: (dt, time, canMove) => {
        errands.update(dt, time, canMove);
        starLanes.update(dt, time, canMove);
        bridge.update(dt, time, canMove);
        clock.update(dt, time, canMove);
        winds.update(dt, time, canMove);
        ride.update(dt);
        seasonWord();
        // over the gap the camera keeps to the step ahead: the cloud bridge's middle moves with her (clouds.ts `center`);
        // and it looks lower than a task's frame on the ground: from above it would see the white sea of clouds under
        // the gap, and the sunlit tops of everything washed out on it - lower, the clouds and their numbers stand against the sky
        if (player.open?.kind === 'clouds') g.camTask = { ...taskFrame(player.open, g.camera).cam, pitch: CLOUDS_PITCH };
        const hp = hero.root.position;
        ledge.update(dt, canMove);
        flight.update(dt, time);
        postcard.update(dt);
        for (const n of npcs) {
          // Veterok looks at the flag on the ledge a while once she has shown it to him (PLAY-62)
          const lookAt = n.def.id === 'veterok' ? ledge.look(n.pos) : null;
          // Gromykhalo in his flight's scene: it turns and moves him
          if (!(n.def.id === 'gromykhalo' && flight.on())) n.actor.face(lookAt ?? (Math.hypot(n.pos.x - hp.x, n.pos.z - hp.z) < 7 ? Math.atan2(hp.x - n.pos.x, hp.z - n.pos.z) : n.def.id === 'gromykhalo' && flown(ws) ? FLOWN_HEADING : n.def.heading), dt, 3);
          n.mark.visible = !finished(n) && !g.busy;
          n.mark.rotation.y = time * 2;
          n.mark.position.set(n.pos.x, n.pos.y + Math.max(1.4, FIGURE[n.def.id].h + 0.7) + Math.sin(time * 2.5) * 0.15, n.pos.z);
          n.actor.update(dt);
        }
        // the world comes alive (WORLD-09): the cat at the 1st, the 3rd and the 5th ray given back while she plays
        // (the draft's f5_magic_*); a ray given before this visit says nothing
        const given = npcs.filter(finished).length;
        if (given > raysSaid) {
          const key = given >= 5 && raysSaid < 5 ? 'sky_magic_5' : given >= 3 && raysSaid < 3 ? 'sky_magic_3' : given >= 1 && raysSaid < 1 ? 'sky_magic_1' : null;
          raysSaid = given;
          // after the character's thanks, not over them
          if (key) void tellWhenQuiet(g, scope, key, 'hint', 5000);
        }
        // the edge of an island, once (the draft's f5_edge): she has walked up to the cloud rail
        // in a quiet moment: a hint over another line would be turned away
        // not while the ray waits on the islet: she lands at its edge, and the word would cover the words of the ray
        if (!ws.flags[EDGE_SAID] && !rayShines(ws.quests, 'veterok') && !g.busy && canMove && !speaking() && willSay('hint')) {
          const isle = islandAt(hp.x, hp.z);
          // off the ways: every bridge leaves an island over its edge, and the edge there is not the edge she walked up to
          if (isle && pathDist(hp.x, hp.z) > BRIDGE_W && Math.hypot(hp.x - ISLANDS[isle].x, hp.z - ISLANDS[isle].z) > ISLANDS[isle].r - RAIL - EDGE_NEAR) {
            ws.flags[EDGE_SAID] = true; g.persist();
            void g.speech.line('sky_edge', 'hint', 5000);
          }
        }
        for (const r of rays) {
          r.mesh.visible = waiting(r);
          if (r.mesh.visible) { r.mesh.rotation.y = time * 1.6; r.mesh.position.y = groundY(r.spot.x, r.spot.z) + 1.6 + Math.sin(time * 2) * 0.12; }
        }
        // the finale: the five fly up from round the shrine over the dome over GATHER_S s of game time
        if (finaleEnd) {
          const k = 1 - Math.max(0, finaleLeft) / GATHER_S, top = scenery.starTop;
          five.forEach((m, i) => {
            const a = (i / five.length) * Math.PI * 2 + k * 3;
            const r = 2.5 * (1 - k);
            m.position.set(shrine.x + (top.x - shrine.x) * k + Math.sin(a) * r, shrine.y + 1.5 + (top.y - shrine.y - 1.5) * k * k, shrine.z + (top.z - shrine.z) * k + Math.cos(a) * r);
          });
          if ((finaleLeft -= dt) <= 0) { const done = finaleEnd; finaleEnd = null; done(); }
        }
        star.visible = ws.final;
        star.rotation.y = time;
        if (ws.final) scenery.hands.rotation.z -= dt * HANDS_TURN;
        secrets.update(dt, time, canMove);
        potion.update(dt, time, canMove);
        leap.update(dt, time, canMove);
        starPlane.update(dt);
        pip.update(dt, time, canMove);
        grandpa.update(dt, time);
        letter.update(canMove);
        creatures.update(dt);
        kite?.update(time);
        // the magic: the sky, the light, the clouds' drift, the sails, the glow (WORLD-09)
        magic.update(dt);
        air.grow(magic.value);
        flowers.grow(magic.value);
        clouds.update(dt);
        clouds.glow(magic.value);
      },
      // Pip's command she walks to leads over everything else while it runs (its sparkles only at its last rung)
      goal: pip.goal(() => {
        const errand = errands.goal();
        if (errand) return errand;
        const b = bridge.goal() ?? clock.goal() ?? winds.goal();
        if (b) return b;
        const r = rays.find(waiting);
        if (r) return r.mesh.position;
        const n = npcs.find((x) => !finished(x));
        if (n) return n.pos;
        // the easel when every piece is found and the picture not set (src/game/easel.ts): after the friends, before the finale
        return g.easel.goal() ?? (finaleItem.done() ? errands.invite() : shrine);
      }),
      animate: (_dt, time) => { flies.update(time); hubWay.update(time); player.update(time); },
      focusDist: () => 6.5,
      beforeRender: (hp) => { sky.sun.position.copy(hp).add(sky.sunOffset); sky.sun.target.position.copy(hp); air.follow(hp, g.renderer, g.camera); },
    },
    debug: {
      npcs,
      // the tour as the first world's: played without a mark, its points with the moment each is passed, its player
      // the cut-scenes' player (./story.ts): the tools skip a scene on the way (tools/sky-grey.mjs)
      // Pip and the signpost of his request (WORLD-27, LEARN-40): start() taps him; signpost.start(level, id?) sets a post at SIGN_POST
      // episodes: the world's (tools/world-pass.mjs step 4e) - the ledge shown to Veterok (PLAY-62)
      // a place to sit (src/game/perch.ts; the customer's «1,2,3,4 - да» of 2026-12-09): the east edge of the pier's island
      // over the sea of clouds - away from Veterok's ledge (west), the bridge (north) and the airship (south); the walkthrough's
      // step of it (tools/world-pass.mjs) puts her there
      more: { errands: errands.debug, ride: ride.debug, leap: leap.debug, starPlane: starPlane.debug, episodes: [ledgeEpisode(ledge), flightEpisode(flight), postcardEpisode(postcard), leapEpisode(leap)], perchAt: { x: ISLANDS.pier.x + ISLANDS.pier.r - RAIL - 0.4, z: ISLANDS.pier.z, y: height(ISLANDS.pier.x + ISLANDS.pier.r - RAIL - 0.4, ISLANDS.pier.z) }, pip: pip.debug, grandpa: grandpa.debug, letter: letter.debug, signpost: signpostDebug(g, scope, SIGN_POST), story, flyoverPlayer: flyover, flyover: () => { void tour(g, { record: false }); }, flyoverPoints: SKY_FLYOVER.points.map((p, i) => ({ ...p, t: flyover.times[i] })),
        // the map as the measurements of the grey build read it (tools/sky-grey.mjs): its stretch, zones, ways,
        // landmarks, the route, the islands and the bridges, the airship's stand-in
        // the seasons' step of the pass (tools/world-pass.mjs 5c, the part sky-late): the winter's Chirika's «Годівничка» in
        // the world, the autumn's Mertsal's «Відліт птахів»; the windmill island towards the castle (the heaviest of the
        // islands) and the castle island by the way in
        seasonChecks: {
          winter: { key: WINTER_KEY, resident: 'chirika', task: 'compose', spots: [
            { name: 'season-winter-mills', where: 'the windmill island towards the castle', x: ISLANDS.mills.x - 6, z: ISLANDS.mills.z - 2 },
            { name: 'season-winter-castle', where: 'the castle island', x: SPAWN.x + 2, z: SPAWN.z + 2 },
          ] },
          spring: { key: SPRING_KEY, resident: 'veterok', task: 'flock', snowless: true, spots: [
            { name: 'season-spring-mills', where: 'the windmill island towards the castle', x: ISLANDS.mills.x - 6, z: ISLANDS.mills.z - 2 },
            { name: 'season-spring-castle', where: 'the castle island', x: SPAWN.x + 2, z: SPAWN.z + 2 },
          ] },
          // the summer - the islands' usual season, no word of the cat: Lazur's kite over her after (a mesh of its own)
          summer: { key: SUMMER_KEY, resident: 'lazur', task: 'kite', word: false, mesh: KITE_MADE, spots: [
            { name: 'season-summer-mills', where: 'the windmill island towards the castle', x: ISLANDS.mills.x - 6, z: ISLANDS.mills.z - 2 },
            { name: 'season-summer-castle', where: 'the castle island', x: SPAWN.x + 2, z: SPAWN.z + 2 },
          ] },
          autumn: { key: AUTUMN_KEY, resident: 'mertsal', task: 'flock', snowless: true, spots: [
            { name: 'season-autumn-mills', where: 'the windmill island towards the castle', x: ISLANDS.mills.x - 6, z: ISLANDS.mills.z - 2 },
            { name: 'season-autumn-castle', where: 'the castle island', x: SPAWN.x + 2, z: SPAWN.z + 2 },
          ] },
        },
        skyMap: { scale: SCALE, zones: ZONES, paths: PATHS, landmarks: LANDMARKS, route: ROUTE, islands: ISLANDS, bridges: BRIDGES, gangway: GANGWAY, landing: LANDING, ground: (x: number, z: number) => groundY(x, z) },
        // the rays that shine now, by whose chain (the walkthrough: there with no talk after the clock and the route)
        skyRays: { shining: () => rays.filter(waiting).map((r) => r.owner) },
        // the airship's stand-in by the debug door: to the far islet (true) or back to the pier (false)
        // the airship (WORLD-05): its flight by the debug door - made flying, then there (true) or back; it settles with
        // the game seconds it took (tools/sky-grey.mjs times it, the walkthrough reaches the far islet so)
        // the magic (WORLD-09): `magic.value` shown, `magic.target` the save's; setMagic(v) shows v at once, null the save's
        magic, setMagic: (v: number | null) => magic.set(v),
        // the creatures (PLAY-11): each, the number of its body, held still (or let go) for a picture
        creatures: creatures.herd.all,
        creatureBody: (i: number) => creatures.bodyOf(creatures.herd.all[i]),
        holdCreature: (i: number, at: [number, number, number] | null) => creatures.herd.hold(creatures.herd.all[i], at && new THREE.Vector3(...at)),
        // the secrets (./secrets.ts): where each is found and its things
        skySecrets: { at: secrets.at, ...secrets.debug },
        skyShip: { flySeconds: flightSeconds(), far: () => winds.far, flying: () => winds.flying, fly: (out: boolean) => { winds.opened(true); return winds.fly(out); }, seek: (u: number) => winds.seek(u) },
        // the cloud bridge (WORLD-25): its gap, whether it is built, and the deck over it laid by the debug door (the
        // measurements walk every bridge, the one to the dragon island too, before Lazur's chain has built it)
        skyBridge: { gap: CLOUD_GAP, at: GAP_AT, built: () => bridge.built, build: () => bridge.opened(true) } },
      talk: (id) => { void dialogue.talk(npc(id)); },
      // a task in the world open: its right move (the walkthrough's door); else a ray waiting in the world is taken
      cheatWorld: () => {
        if (worldTaskDoor(g).solve()) return 'world task';
        const s = secrets.cheat();
        if (s) return s;
        if (bridge.cheat()) return 'bridge';
        if (clock.cheat()) return 'clock';
        if (winds.cheat()) return 'winds';
        const r = rays.find(waiting);
        if (!r) return '';
        take(r);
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
    way: (from, to) => { const p = skyWay(from, to, winds.flies); return p && wayPoint.set(p.x, groundY(p.x, p.z), p.z); },
  };
}

/** The Sky Islands, the grey build: listed in src/worlds/index.ts for `--mode grey` only. */
export const sky: WorldDef<SkyLoads, WorldSky> = {
  id: 'sky',
  shelf: 4,
  spawn: SPAWN,
  // out of the arch of the Great Tree on the castle island, from the hub (./hub-way.ts); else at the spawn
  arrive: arriveFrom,
  // every treasure back and the feast at the Tree not played yet: the Tree calls (src/game/arch.ts `wayOn` - the sparkles
  // lead there), on a tap on the cat, after a stand-still and as she comes in again
  left: (ws, save) => (ws.final && feastDue(save) ? 'sky_tree_calls' : null),
  ground,
  characters: FRIENDS,
  // PLAY-09: Pushok, the smallest cloud lamb, strayed from the flock: after Chirika's chain he shows himself by the
  // windmills, beside the east one on the little windmill's side (src/game/pets.ts PETS)
  pet: { species: 'pushok', at: PUSHOK, after: 'chirika', found: 'sky_pet_found', follow: 'sky_pet_follow' },
  strings,
  music: MUSIC,
  sky: buildSky,
  load: loadSky,
  build: buildIslands,
  // the tasks played in the world (src/game/worldtasks/play.ts): Lazur's cloud bridge
  worldTasks: WORLD_TASKS,
  // the route of the winds is written to no skill (the customer's decision 2026-11-18): the walkthrough checks it moves none
  noSkill: [WINDS_STEP],
  // PLAY-07: the four secrets (./secrets.ts); the chest on the nook behind the dragon island is the world's chest (PLAY-08)
  secrets: SKY_SECRETS,
  chest: CHEST_FLAG,
  collect: COLLECT,                  // little clouds and balloons (PLAY-25, ./collect.ts), the pieces of its picture (PLAY-29)
  easel: EASEL,                      // where she sets those pieces (./layout.ts)
  mystery: { spots: MYSTERY_SPOTS, play: (star, level) => rideNow?.play(star, level) ?? null },   // the mysterious stars (PLAY-24, ./layout.ts, ./hiding.ts)
  daily: { places: DAILY_PLACES },   // the find of the day (PLAY-26)
  enPlaces: EN_PLACES,               // the places of Pip's command, the white clouds (WORLD-27, ./en-places.ts)
  readPlaces: READ_PLACES,           // the ways to the islands a signpost or a scroll can name (LEARN-40, ./en-places.ts)
};
