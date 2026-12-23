import * as THREE from 'three';
import { moveAll } from '../../game/chains';
import { lighten } from '../../game/own-tale';
import type { Rig } from '../../core/assets';
import { sfx } from '../../core/audio';
import type { Save } from '../../core/save';
import { Actor } from '../../game/actor';
import { createStage, type Game } from '../../game/context';
import { declared, finaleWaits, marked, ready } from '../../game/describe';
import { createDialogue } from '../../game/dialogue';
import { setCast, worldClips } from '../../core/voice';
import { speaking, willSay } from '../../core/audio';
import { wordsAfter } from '../../game/task-words';
import { flyoverOf, setTour, tour, type FlyoverPath } from '../../game/flyover';
import { createGear } from '../../game/gear';
import { loadOwnPets } from '../../game/pets';
import { buildWicket } from '../../game/meadow/wicket';
import type { Spot } from '../../game/player';
import type { WorldScope } from '../../game/scope';
import { createStarLanes } from '../../game/star-lanes';
import { LANES } from './lanes';
import { playStory, setStories } from '../../game/story';
import { playScene } from '../../game/stage';
import { travel } from '../../game/travel';
import type { Arrival, BuiltWorld, CharacterDef, MusicParams, Npc, WorldDef, WorldGround, WorldItem, WorldLines, WorldSky, WorldTask } from '../../game/world';
import { worldTaskDoor, worldTaskOf } from '../../game/worldtasks/core';
import { worldTaskPlayer, worldTaskProblems } from '../../game/worldtasks/play';
import { CLOCK, EASEL, FAN_SPOT, FROM_TREE, HOME_WICKET, HOMES, KHOVRASHOK, LANDMARKS, LANDS, MYSTERY_SHOW_R, MYSTERY_SPOTS, RADIUS, RINK_FAR, ROUTE, SPAWN, TREE_WICKET, landOf, printAt } from './layout';
import { createCamera } from './camera';
import { COLLECT, DAILY_PLACES, STEP_UP, SUPPORTS, support } from './collect';
import { FEED_STEP, createFeeding } from './feeding';
import { RINK_STEP, createRink } from './rink';
import { SAPLING_STEP, createSapling } from './sapling';
import { SCALES_STEP, createWeigh } from './scales';
import { TRACKS_STEP, createTracksStep } from './tracks';
import { createRescue } from './rescued';
import { loadResidentRigs, placeCub } from './residents';
import { createAurora } from './aurora';
import { createReserveCreatures } from './creatures';
import { createGathering } from './gather';
import { PART_MAGIC, followMagic, partsMagic } from '../../game/magic';
import { CHEST_FLAG, RESERVE_SECRETS, SECRET_HOW, createReserveSecrets } from './secrets';
import { buildScenery } from './scenery';
import { createStork } from './stork-play';
import { RESERVE_STORIES } from './story';
import { loadFlora, type Flora } from './look/flora';
import { CLEAR_DAY, createLandSky } from './land-sky';
import { createLandSound } from './land-sound';
import { strings } from './strings';
import { voices } from './voices';
import { magicWords } from './words';
import CLIPS from './clips.json';
import type { SpokenKey } from '../../ui/strings';
import { createErrands, npcHost } from '../../game/errand-play';
import { ERRANDS } from './errands';

/**
 * «Заповідник» (world 6, docs/worlds/world-6.md): the keeper's yard and the five lands round it on flat ground
 * (./layout.ts), their landmarks and things (./scenery.ts, ./look/), the five residents with their chains by the rule
 * «житель — одна задача» (their own story first, then the deed in the world), the two feathers that lie in the world,
 * the tour, the finale at the keeper's house and the wicket «Додому» back to «Моя галявина» - the way in is a wicket of
 * the glade (src/worlds/glade/), open once the Sky Islands are done. The measures of its draw: tools/reserve-grey.mjs.
 */

/**
 * The residents (docs/worlds/world-6.md «Персонажи»): the story `tale` (TALE_STEP, src/game/own-tale.ts), then the deed in
 * the world, which stands in, in step 1, as the panel task of its skill (LATER_IN_WORLD); then, for two of them, `part`
 * - the feather is not handed over, it lies in the world (in the feeding clock, on the rink's far edge; WORLD-08) and
 * she takes it there by the action button (FEATHERS). `plays`: the games again of «А ще одну?» (the document's table).
 */
export const FRIENDS: readonly CharacterDef[] = lighten([
  { id: 'burmylo', emoji: '🦡', ...HOMES.burmylo, steps: ['tale', TRACKS_STEP], plays: ['count', 'sort'], shard: '#f4efe6',
    hi: 'burmylo_hi', asks: [null, 'burmylo_t3'], thanks: 'burmylo_done', again: ['burmylo_again_1', 'burmylo_again_2'] },
  { id: 'leleka', emoji: '🪶', ...HOMES.leleka, steps: ['tale', SCALES_STEP], plays: ['add', 'sub'], shard: '#ffffff',
    hi: 'leleka_hi', asks: [null, 'leleka_t3'], thanks: 'leleka_done', again: ['leleka_again_1', 'leleka_again_2'] },
  { id: 'shustriachka', emoji: '🐿️', ...HOMES.shustriachka, steps: ['tale', SAPLING_STEP], plays: ['pattern', 'pairs'], shard: '#efe2c4',
    hi: 'shustriachka_hi', asks: [null, 'shustriachka_t3'], thanks: 'shustriachka_done', again: ['shustriachka_again_1', 'shustriachka_again_2'] },
  { id: 'povilna', emoji: '🐢', ...HOMES.povilna, steps: ['tale', FEED_STEP, 'part'], plays: ['compose', 'compare'], shard: '#e9dcc8',
    hi: 'povilna_hi', asks: [null, 'povilna_t3', null], thanks: 'povilna_done', again: ['povilna_again_1', 'povilna_again_2'] },
  { id: 'kovzanchyk', emoji: '🐧', ...HOMES.kovzanchyk, steps: ['tale', RINK_STEP, 'part'], plays: ['order', 'simon'], shard: '#f8f8ff',
    hi: 'kovzanchyk_hi', asks: [null, 'kovzanchyk_t3', null], thanks: 'kovzanchyk_done', again: ['kovzanchyk_again_1', 'kovzanchyk_again_2'] },
], ['burmylo']);

/**
 * The deeds of the chains in the world: whose chain, the number of the step, the step played now, its card and its
 * skill; `inWorld` - played in the world already, else standing in as the panel task of its skill until its piece
 * comes. The scales (WORLD-32, ./scales.ts) are played in the world, written to the measures - the grams and kilograms
 * of the reserve only (the lead's decision of 2026-12-11); the rink (WORLD-36, ./rink.ts) too, written to no skill
 * (WorldDef.noSkill); Burmylo's tracks (WORLD-15's sequel, ./tracks.ts) too, their cards written to «Класифікація».
 * Shustriachka's sapling (WORLD-35, ./sapling.ts): planted in the step, a stage taller each later day, written to the
 * measures. Babtsia Povilna's feeding clock (WORLD-33, ./feeding.ts): three steps, each written to «Час». The
 * trail camera (WORLD-34) is a deed of no chain: it comes with its step.
 */
export const LATER_IN_WORLD = [
  { owner: 'burmylo', step: 1, now: TRACKS_STEP, card: 'WORLD-15', skill: 'classify', inWorld: true },
  { owner: 'leleka', step: 0, now: SCALES_STEP, card: 'WORLD-32', skill: 'measure', inWorld: true },
  { owner: 'shustriachka', step: 0, now: SAPLING_STEP, card: 'WORLD-35', skill: 'measure', inWorld: true },
  { owner: 'povilna', step: 0, now: FEED_STEP, card: 'WORLD-33', skill: 'time', inWorld: true },
  { owner: 'kovzanchyk', step: 0, now: RINK_STEP, card: 'WORLD-36', skill: null, inWorld: true },
] as const;

/** The shape of each resident in the grey build: its height, its girth, its colour, the mark of its kind on its top. */
export const FIGURE: Record<string, { h: number; r: number; color: string; top: string }> = {
  burmylo: { h: 1.2, r: 0.4, color: '#6f6a66', top: '#f4efe6' },        // the badger keeper: grey with a white head
  leleka: { h: 1.5, r: 0.28, color: '#f4f4f0', top: '#e4572e' },         // the stork doctor: white, a red beak
  shustriachka: { h: 0.7, r: 0.22, color: '#c9a46a', top: '#8a6a3a' },   // the souslik: sandy, small
  povilna: { h: 0.8, r: 0.55, color: '#6f8a4a', top: '#c9b48a' },        // the tortoise: a green shell, low and wide
  kovzanchyk: { h: 0.8, r: 0.3, color: '#2f3640', top: '#ffffff' },      // the penguin: black and white
};

/**
 * The feathers that lie in the world (WORLD-08): whose chain says where, the flag of the feather taken (the id of its
 * item), where it is taken and the label of its action. In step 1 both are taken by the action at their place: feather 4
 * at the feeding clock (WORLD-33 later opens it after its last step), feather 5 at the rink's far edge (WORLD-36 later:
 * the penguin's slide brings her there).
 */
export const FEATHERS = [
  { owner: 'povilna', flag: 'feather_clock', hint: 'povilna_hint', spot: CLOCK, label: 'reserve_clock' },
  { owner: 'kovzanchyk', flag: 'feather_rink', hint: 'kovzanchyk_hint', spot: RINK_FAR, label: 'reserve_rink' },
] as const;
export const FINALE = 'final';
const TOUR = 'toured';
/** m: the action spot of a feather's place; the finale's; the wicket's. */
const FEATHER_R = 2.6, FAN_R = 3, WICKET_R = 2.2;
/** s of game time the five feathers fly up onto the roof in the finale. */
const GATHER_S = 2;
/** s of game time the scene holds while the animals of the lands walk in to the house (./gather.ts). */
const COME_S = 4.5;

const LINES: WorldLines = { partGiven: 'npc_next', allParts: 'reserve_all_feathers', partTitle: 'reserve_part', partText: 'reserve_count' };
/**
 * The reserve's music: a pentatonic of F (no half step, so no note of the bells ever grates) over four wide chords -
 * F, B flat, D minor, C with its second - open and unhurried, a walk out of doors; no other world's key.
 */
const MUSIC: MusicParams = {
  scale: [261.6, 293.7, 349.2, 392, 440, 523.3, 587.3],
  chords: [[87.3, 174.6, 261.6], [116.5, 174.6, 293.7], [73.4, 146.8, 349.2], [130.8, 196, 293.7]],
};

/** The sky of the reserve: the clear day of the yard and the ways (./land-sky.ts CLEAR_DAY); each land its own over it. */
export const SKY = CLEAR_DAY;
function buildSky(scene: THREE.Scene): WorldSky {
  scene.background = new THREE.Color(SKY.background);
  scene.fog = new THREE.Fog(SKY.haze, RADIUS * 0.9, RADIUS * 2.4);
  const sun = new THREE.DirectionalLight(SKY.sun, SKY.sunPower);
  sun.castShadow = true;
  sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.05;
  const cam = sun.shadow.camera;
  cam.left = -26; cam.right = 26; cam.top = 26; cam.bottom = -26; cam.near = 1; cam.far = 120;
  scene.add(new THREE.HemisphereLight(SKY.skyLight, SKY.groundLight, SKY.hemiPower), sun, sun.target);
  return { sun, sunOffset: new THREE.Vector3(-20, 34, 16) };
}

/**
 * The models of the world - its residents (./residents.ts) and the trees and stones of the first world's kit
 * (./look/flora.ts); everything else is shapes. Khovrashok, the pet, is a figure of our own (src/game/pet-shape.ts),
 * built as a pet's own load (src/game/pets.ts).
 */
interface Loaded { rigs: Record<string, Rig>; flora: Flora }
const loadReserve = async (_scene: THREE.Scene, _save: Save, _touch: boolean, scope: WorldScope): Promise<Loaded> => {
  const [rigs, flora] = await Promise.all([loadResidentRigs(), loadFlora(), loadOwnPets('reserve', ['khovrashok'], scope)]);
  return { rigs, flora };
};

/** Flat ground: round obstacles and the edge of the reserve keep a walker in (as the glade's). */
export const colliders: { x: number; z: number; r: number; top?: number }[] = [];
export const ground: WorldGround = {
  height: () => 0,
  resolve(p: { x: number; z: number; y?: number }, radius: number) {
    for (const c of colliders) {
      // a support she can be up on (./collect.ts SUPPORTS): from her feet at its step and above it does not keep her out
      if (c.top !== undefined && p.y !== undefined && p.y >= c.top) continue;
      const dx = p.x - c.x, dz = p.z - c.z, min = c.r + radius, d = Math.hypot(dx, dz);
      if (d < min && d > 1e-3) { p.x = c.x + (dx / d) * min; p.z = c.z + (dz / d) * min; }
    }
    const d = Math.hypot(p.x, p.z);
    if (d > RADIUS - 1) { p.x *= (RADIUS - 1) / d; p.z *= (RADIUS - 1) / d; }
  },
  raycast(origin, dir, out) {
    if (dir.y >= 0) return false;
    out.copy(origin).addScaledVector(dir, -origin.y / dir.y).setY(0);
    return true;
  },
  block: (x, z, r) => { colliders.push({ x, z, r }); },
  support,
  print: printAt,
};

/** Where she comes in from «Моя галявина»: in front of the wicket «Додому», facing the keeper's house. */
export const FROM_GLADE: Arrival = { x: SPAWN.x, z: SPAWN.z, facing: Math.PI };

/**
 * The tour of the grey build (WORLD-11): from over the yard round the five lands - forest, steppe, shore, desert,
 * polar - and back to the heroine at the wicket. The cat's `reserve_flyover` over it.
 */
export const RESERVE_FLYOVER: FlyoverPath = {
  seconds: 14,
  line: 'reserve_flyover',
  points: [
    { pos: [SPAWN.x + 4, 12, SPAWN.z + 10], look: [0, 2, -5] },
    { pos: [LANDS.forest.x + 14, 18, LANDS.forest.z + 10], look: [LANDS.forest.x, 2, LANDS.forest.z] },
    { pos: [LANDS.steppe.x - 14, 18, LANDS.steppe.z + 12], look: [LANDS.steppe.x, 1, LANDS.steppe.z] },
    { pos: [LANDS.shore.x - 12, 18, LANDS.shore.z + 14], look: [LANDS.shore.x, 0, LANDS.shore.z] },
    { pos: [LANDS.desert.x - 14, 16, LANDS.desert.z - 10], look: [LANDS.desert.x, 1, LANDS.desert.z] },
    { pos: [LANDS.polar.x + 14, 16, LANDS.polar.z - 8], look: [LANDS.polar.x, 1, LANDS.polar.z] },
    { pos: [SPAWN.x - 3, 4.5, SPAWN.z + 7], look: [SPAWN.x, 1.5, SPAWN.z] },
  ],
};

/** A resident with no model (none now): a figure of its height and colour on a rig with no clips (Actor plays none). */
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

/** A feather of the stork: a long white leaf of light (the parts in the world, the five of the finale). */
function featherMesh(color: string): THREE.Group {
  const g = new THREE.Group();
  const vane = new THREE.Mesh(new THREE.SphereGeometry(0.16, 8, 6).scale(1, 3.4, 0.35), new THREE.MeshStandardMaterial({ color, emissive: '#fff3c4', emissiveIntensity: 0.5, roughness: 0.3 }));
  g.add(vane);
  return g;
}

function buildReserve(g: Game, L: Loaded, sky: WorldSky, scope: WorldScope): BuiltWorld {
  const { scene, hero, save, ws, flies, groundY } = g;
  // a save begun while the stories stood in every chain (A3c, 2026-12-15): its chains counted again, once
  if (moveAll(ws, FRIENDS)) g.persist();
  // The colliders are one list of the module: the world empties it as it is left, a second entry starts from none.
  scope.own(() => { colliders.length = 0; });
  // its own voice (TECH-09): each resident with its voice (./voices.ts), the clips of voice/reserve/ (./clips.json) while
  // the world is played; the next world starts with the narrator's only
  setCast(voices);
  const starLanes = createStarLanes(g, g.starGeo, scope, LANES);   // the yellow stars in lanes (A5a, ./lanes.ts)
  scope.own(() => setCast({ narrator: '', cast: {} }));
  scope.own(worldClips('reserve', CLIPS));
  // the air of the lands keeps off the place of any task open in the world (./look/more.ts overTask)
  const scenery = buildScenery(scene, L.flora, ground.block, () => worldTaskOf(g));
  for (const s of SUPPORTS) colliders.push({ x: s.x, z: s.z, r: s.r, top: s.top - STEP_UP });
  // the wicket home to «Моя галявина»: the glade's own look (src/game/meadow/wicket.ts), she walks south through it
  buildWicket(scene, HOME_WICKET.x, HOME_WICKET.z, 0, ground.block);
  // the wicket «До Дерева» to the hub (./layout.ts TREE_WICKET): the same look, she walks out of the yard through it
  buildWicket(scene, TREE_WICKET.x, TREE_WICKET.z, TREE_WICKET.facing, ground.block).name = 'reserve-tree-wicket';
  const gear = createGear(g.heroRig, g.heroRig.gear, [], g.sparks);
  const point = (p: { x: number; z: number }, y = 0) => new THREE.Vector3(p.x, groundY(p.x, p.z) + y, p.z);

  const starMat = new THREE.MeshStandardMaterial({ color: '#ffe066', emissive: '#ffb300', emissiveIntensity: 1.1, roughness: 0.3 });
  const markGeo = new THREE.OctahedronGeometry(0.22);
  const npcs: Npc[] = FRIENDS.map((def) => {
    const actor = new Actor(L.rigs[def.id] ?? figure(def.id));
    const pos = point(def);
    actor.root.position.copy(pos); actor.heading = def.heading; actor.root.rotation.y = def.heading;
    actor.play('Idle');
    g.ground.block(def.x, def.z, FIGURE[def.id].r + 0.3);
    const mark = new THREE.Mesh(markGeo, starMat);
    scene.add(actor.root, mark);
    return { def, actor, pos, mark, idle: 'Idle', timer: 0 };
  });
  // the polar bear cub by the berg (./residents.ts CUB): no chain, it rests
  const cub = placeCub(g, L.rigs);
  const finished = (n: Npc) => (ws.quests[n.def.id] ?? 0) >= n.def.steps.length;
  // the feathers given back the cat has spoken of (the magic's words): those of the save are said already
  let featherSaid = npcs.filter(finished).length;
  // the babies saved as the residents' chains end (./rescued.ts): they go to live on «Моя галявина»
  const rescue = createRescue(g, ws, npcs, finished);
  // the northern lights over the polar land (./aurora.ts) and the secrets (PLAY-07, ./secrets.ts): the chest in the
  // burrow behind the mound, the lights at the floe, the camera by the storks' nest, the mirage at the dune
  const aurora = createAurora(scene);
  scope.own(() => aurora.dispose());
  const secrets = createReserveSecrets(g, scope, aurora);
  // the sky by the land she is in (./land-sky.ts): set each frame, the hour's tint over it
  const landSky = createLandSky(scene, sky.sun, CLEAR_DAY);
  // and the sound of nature by it (./land-sound.ts), the last land's on the ways between
  const landSound = createLandSound();
  // the creatures busy with their own things (PLAY-11, ./creatures.ts): gulls, larks, hares, fish, lizards
  // the magic of the reserve (WORLD-09, src/game/magic.ts): from the feathers given back and the finale in the save; the
  // creatures come back by it (./creatures.ts FROM_PARTS: the birds with the first feather, the others with the third)
  const magic = followMagic(() => partsMagic(npcs.filter(finished).length, ws.final === true), () => {});
  const creatures = createReserveCreatures(g, scope, () => (magic.target >= 1 ? npcs.length : Math.round(magic.target / PART_MAGIC)));
  // the animals of the five lands who come out to the house in the finale and stay there (./gather.ts)
  const gathering = createGathering(g, scope);
  let gatherLeft = 0, gatherEnd: (() => void) | null = null;
  const npc = (id: string) => npcs.find((n) => n.def.id === id)!;

  // ----- the feathers that lie in the world (WORLD-08): the step `part` of Povilna's and Kovzanchyk's chains -----
  const feathers = FEATHERS.map((f) => {
    const def = FRIENDS.find((c) => c.id === f.owner)!;
    const mesh = featherMesh(def.shard);
    mesh.position.copy(point(f.spot, 1.6)); mesh.visible = false;
    scene.add(mesh);
    return { ...f, mesh, step: def.steps.indexOf('part') };
  });
  type Feather = (typeof feathers)[number];
  const waiting = (f: Feather) => ws.flags[f.hint] === true && (ws.quests[f.owner] ?? 0) === f.step;
  let stepDone: (n: Npc, k: number) => void = () => {};
  const take = (f: Feather) => {
    ws.flags[f.flag] = true; f.mesh.visible = false;
    sfx('chime'); g.sparks.burst(f.mesh.position, '#fff0b0', 36, 3);
    // the cat: where the feather was, to its end before the resident's thanks
    void wordsAfter(g, `reserve_${f.flag}_found` as SpokenKey, '🐱').then(() => stepDone(npc(f.owner), f.step));
  };
  const part: WorldTask = {
    skill: 'count',     // a step of no skill: the conversation reads the skill of a task it runs, never of this one
    start: (n) => { const f = feathers.find((x) => x.owner === n.def.id); if (f) { ws.flags[f.hint] = true; g.persist(); } },
    active: () => feathers.some(waiting),
    owner: () => feathers.find(waiting)?.owner ?? null,
  };

  const stage = createStage(g, () => g.speech.caption(null));
  // The tasks played in the world (PLAY-01): opened in their frame by the shared player, their taps and time from below.
  const player = worldTaskPlayer(g, scope);
  // Leleka's scales with the feed (WORLD-32): a task in the foreground at the scales on the shore, recorded in `measure`
  const weigh = createWeigh(g, player, scope);
  scope.own(() => weigh.dispose());
  // Kovzanchyk's rink (WORLD-36): a background step ending in a task played on the ice, written to no skill (./rink.ts)
  const rink = createRink(g, player, scope);
  scope.own(() => rink.dispose());
  // Burmylo's tracks (WORLD-15's sequel): a background step - the trail to the finds, the cards «Чий це слід?» at its end
  const trail = createTracksStep(g, player, scope);
  scope.own(() => trail.dispose());
  // Shustriachka's sapling (WORLD-35): planted in the step, then a stage taller each later day (./sapling.ts)
  const sapling = createSapling(g, ws, () => npc('shustriachka'));
  scope.own(() => sapling.dispose());
  const camera = createCamera(g, ws);
  scope.own(() => camera.dispose());
  // Babtsia Povilna's feeding clock (WORLD-33): three steps at the clock by the oasis, each recorded in «Час» (./feeding.ts);
  // feather 4 shows in it after the last - the chain's `part` sets its hint itself
  const feeding = createFeeding(g, player, scope, () => {});
  scope.own(() => feeding.dispose());
  // the run after the stork: the first green add/sub star of the day is answered by running to a nest (./stork.ts)
  const stork = createStork({ g, ws }, scope);
  storkNow = stork; scope.own(() => { if (storkNow === stork) storkNow = null; });
  // The tasks of the chains: the panel ones by the shared conversation; `part` and the deeds in the world here (their
  // ids are the world's `worldTasks`); a deed of a later step (LATER_IN_WORLD) joins this record under its own id.
  const tasks: Record<string, WorldTask> = { part, [SCALES_STEP]: weigh, [RINK_STEP]: rink, [TRACKS_STEP]: trail, [SAPLING_STEP]: sapling, [FEED_STEP]: feeding };
  const wrongTasks = worldTaskProblems(reserve.worldTasks, tasks);
  if (wrongTasks.length) throw new Error(`the reserve: ${wrongTasks.join('; ')}`);
  const dialogue = createDialogue(g, stage, { characters: FRIENDS, lines: LINES, tasks });
  stepDone = dialogue.stepDone;
  // the chain past the clock (a save played on): it stands done, its animals at the feeder
  feeding.opened((ws.quests.povilna ?? 0) > FRIENDS.find((c) => c.id === 'povilna')!.steps.indexOf(FEED_STEP));

  // ----- the cut-scenes, the tour, the finale -----
  // the cut-scenes (WORLD-13, ./story.ts): the way in at the first entry (src/game/start.ts enterWorld), the Feather after the finale
  const story = setStories(g, RESERVE_STORIES, scope);
  const flyover = setTour(g, { path: RESERVE_FLYOVER, visited: () => ws.flags[TOUR] === true, mark: () => { ws.flags[TOUR] = true; g.persist(); } });
  const fanSpot = point(FAN_SPOT);
  // the five feathers of the finale: they fly from in front of the house up onto its roof and open there into the fan
  const five = FRIENDS.map((f) => { const m = featherMesh(f.shard); m.visible = false; scene.add(m); return m; });
  const fan = new THREE.Group();
  fan.name = 'reserve-fan';
  for (let i = 0; i < 5; i++) { const m = featherMesh(FRIENDS[i].shard); m.rotation.z = (i - 2) * 0.32; m.position.set(Math.sin((i - 2) * 0.32) * -0.5, 0, 0); fan.add(m); }
  fan.position.copy(scenery.fanTop);
  scene.add(fan);
  let finaleOn = false, finaleLeft = 0, finaleEnd: (() => void) | null = null;
  const tourItem = marked(ws, { kind: 'flyover', id: TOUR, how: 'auto', active: () => flyoverOf(g)?.active === true });
  const featherItems = FEATHERS.map((f) => marked(ws, { kind: 'part', id: f.flag, how: 'act', at: { x: f.spot.x, z: f.spot.z } }));
  // the finale waits for the chains, the tour and the feathers; the pet and the easel are the child's own, never needed
  const before = [...declared(g).filter(finaleWaits), tourItem, ...featherItems];
  const finaleItem = marked(ws, { kind: 'finale', id: FINALE, how: 'act', at: { ...FAN_SPOT }, after: before.map((i) => i.id), active: () => finaleOn });
  const all = [...before, finaleItem];
  // the secrets are found on the way, the finale does not wait for them
  const secretItems = RESERVE_SECRETS.map((id) => marked(ws, { kind: 'secret', id, how: SECRET_HOW[id], at: secrets.at[id], active: () => secrets.active(id) }));
  // a scene goes on frame by frame with a tap (src/game/story.ts): the child's taps, the walkthrough's too
  const sceneOn = (id: string) => () => story.active && story.id === id;
  const introItem = marked(ws, { kind: 'scene', id: 'story_intro', how: 'tap', active: sceneOn('story_intro') });
  const featherStoryItem = marked(ws, { kind: 'scene', id: 'story_feather', how: 'tap', after: [FINALE], active: sceneOn('story_feather') });
  const own: readonly WorldItem[] = [introItem, tourItem, ...featherItems, ...secretItems, finaleItem, featherStoryItem];
  const restore = () => playScene(stage, 'reserve finale', async () => {
    finaleOn = true;
    g.cam.focus = g.above(fanSpot, 8);
    sfx('fanfare');
    five.forEach((m) => { m.visible = true; });
    await new Promise<void>((done) => { finaleLeft = GATHER_S; finaleEnd = done; });
    // the fan open on the roof: the northern lights flare over the polar land (./aurora.ts, faint ever after), sparks
    // over the yard, and the animals of the five lands walk in to the house (./gather.ts)
    five.forEach((m) => { m.visible = false; });
    ws.final = true; g.persist();
    for (const [i, c] of ['#ffffff', '#fff0b0', '#bff5d6', '#cfe6ff'].entries()) g.sparks.burst(g.above(fanSpot, 5 + i * 2), c, 40, 6);
    secrets.flare();
    gathering.come();
    // the cat as the fan opens, then its last words of the world while the animals come
    const whole = g.speech.line('reserve_fan_whole', 'story');
    g.cam.focus = g.above(fanSpot, 1.5);
    await new Promise<void>((done) => { gatherLeft = COME_S; gatherEnd = done; });
    await whole;
    await g.speech.line('reserve_final_text', 'story');
    finaleOn = false; g.cam.focus = null;
  }).then(() => playStory(g, 'story_feather')).then(() => g.speech.line('reserve_go_home', 'hint', 6000));
  const featherSpots = feathers.map((f): Spot => ({ pos: point(f.spot), r: FEATHER_R, label: f.label, on: () => waiting(f), run: () => take(f) }));

  const errands = createErrands(g, scope, npcHost(npcs, ERRANDS, () => ws.final));
  return {
    frame: {
      spots: [
        ...npcs.map((n): Spot => ({ pos: n.pos, r: 3.0, label: 'talk', on: () => true, run: () => { void dialogue.talk(n); } })),
        ...featherSpots,
        ...secrets.spots,
        camera.spot,
        { pos: fanSpot, r: FAN_R, label: 'place', on: () => !finaleItem.done() && ready(finaleItem, all), run: () => { void restore(); } },
        { pos: point(HOME_WICKET), r: WICKET_R, label: 'reserve_home', on: () => true, run: () => { void travel(HOME_WICKET.to); } },
        { pos: point(TREE_WICKET), r: WICKET_R, label: 'reserve_to_tree', on: () => true, run: () => { void travel(TREE_WICKET.to); } },
        // the errand of the day (src/game/errand-play.ts) last: by the one it is for «Віддати» stands over the talk while she carries
        ...errands.spots,
      ],
      tap: (screenDist) => player.tap(screenDist) || creatures.tap(screenDist),
      afterMove: (time, grounded) => gear.update(time, grounded),
      update: (dt, time, canMove) => {
        errands.update(dt, time, canMove);
        starLanes.update(dt, time, canMove);
        weigh.update(dt, time);
        rink.update(dt, time, canMove);
        trail.update(dt, time, canMove);
        sapling.update(dt, time, canMove);
        camera.update(time);
        feeding.update(dt, time, canMove);
        stork.update(dt);
        rescue.update();
        magic.update(dt);
        // the magic of the feathers given back (WORLD-09), the cat's word at the first, the third and the fifth: after
        // the resident's thanks, not over them - each waits for the next calm screen however long the talks and tasks
        // after it last (./words.ts `magicWords`, VOICE-17), and every step passed is said
        const given = npcs.filter(finished).length;
        if (given > featherSaid) {
          for (const key of magicWords(featherSaid, given)) g.speech.later(key, 5000, { life: Infinity, still: () => true });
          featherSaid = given;
        }
        secrets.update(dt, time, canMove);
        landSky.update(hero.root.position.x, hero.root.position.z);
        // the cat's word of a land, the first time she walks into it (each once in the game), in a quiet moment
        const land = landOf(hero.root.position.x, hero.root.position.z, 0);
        if (land && land !== 'yard' && !ws.flags[`zone_${land}`] && !g.busy && canMove && !speaking() && willSay('hint')) {
          ws.flags[`zone_${land}`] = true; g.persist();
          void g.speech.line(`reserve_zone_${land}`, 'hint', 4000);
        }
        creatures.update(time);
        aurora.update(dt, time);
        // the house gives way only to the camera that follows her: the tour, the finale and a task show it whole
        const follows = !g.cam.focus && !g.camTask && !flyoverOf(g)?.weight();
        scenery.update(time, hero.root.position, follows ? g.camera.position : undefined);
        const hp = hero.root.position;
        for (const n of npcs) {
          n.actor.face(Math.hypot(n.pos.x - hp.x, n.pos.z - hp.z) < 7 ? Math.atan2(hp.x - n.pos.x, hp.z - n.pos.z) : n.def.heading, dt, 3);
          n.mark.visible = !finished(n) && !g.busy;
          n.mark.rotation.y = time * 2;
          n.mark.position.set(n.pos.x, n.pos.y + FIGURE[n.def.id].h + 0.8 + Math.sin(time * 2.5) * 0.15, n.pos.z);
          n.actor.update(dt);
        }
        cub?.update(dt);
        for (const f of feathers) {
          f.mesh.visible = waiting(f);
          if (f.mesh.visible) { f.mesh.rotation.y = time * 1.6; f.mesh.position.y = groundY(f.spot.x, f.spot.z) + 1.6 + Math.sin(time * 2) * 0.12; }
        }
        // the finale: the five fly up from in front of the house onto the roof over GATHER_S s of game time
        if (finaleEnd) {
          const k = 1 - Math.max(0, finaleLeft) / GATHER_S, top = scenery.fanTop;
          five.forEach((m, i) => {
            const a = (i / five.length) * Math.PI * 2 + k * 3, r = 2.5 * (1 - k);
            m.position.set(fanSpot.x + (top.x - fanSpot.x) * k + Math.sin(a) * r, fanSpot.y + 1.5 + (top.y - fanSpot.y - 1.5) * k * k, fanSpot.z + (top.z - fanSpot.z) * k + Math.cos(a) * r);
          });
          if ((finaleLeft -= dt) <= 0) { const done = finaleEnd; finaleEnd = null; done(); }
        }
        fan.visible = ws.final;
        gathering.update(dt, ws.final === true);
        if (gatherEnd && (gatherLeft -= dt) <= 0) { const done = gatherEnd; gatherEnd = null; done(); }
      },
      goal: () => {
        const errand = errands.goal();
        if (errand) return errand;
        const r = rink.goal() ?? trail.goal() ?? sapling.goal() ?? feeding.goal();
        if (r) return r;
        const f = feathers.find(waiting);
        if (f) return f.mesh.position;
        const n = npcs.find((x) => !finished(x));
        if (n) return n.pos;
        // the easel when every piece is found and the picture not set (src/game/easel.ts): after the friends, before the finale
        return g.easel.goal() ?? (finaleItem.done() ? errands.invite() : fanSpot);
      },
      animate: (_dt, time) => { flies.update(time); player.update(time); },
      focusDist: () => 6.5,
      beforeRender: (hp) => { sky.sun.position.copy(hp).add(sky.sunOffset); sky.sun.target.position.copy(hp); },
      // the sounds of nature of the land she is in (./land-sound.ts, src/core/nature-sets.ts `reserve:*`)
      natureKey: () => landSound.at(hero.root.position.x, hero.root.position.z),
    },
    debug: {
      npcs,
      more: { errands: errands.debug,
        // the cut-scenes' player (./story.ts): the tools skip a scene on the way (tools/reserve-grey.mjs)
        story, flyoverPlayer: flyover, flyover: () => { void tour(g, { record: false }); }, flyoverPoints: RESERVE_FLYOVER.points.map((p, i) => ({ ...p, t: flyover.times[i] })),
        // the map as the measurements of the grey build read it (tools/reserve-grey.mjs): its lands, the route, the
        // landmarks, the wicket home, and the land a point stands in
        // the sapling's days (./sapling.ts): its walk by the day's lever is the world's own pass of piece 10
        sapling: sapling.debug,
        // the trail camera (./camera.ts): its fullest window for the measurements, its day's lever (piece 10)
        trailCamera: camera.debug,
        reserveRescued: rescue.list,
        // the secrets (./secrets.ts): where each is found, what shows now
        reserveSecrets: { at: secrets.at, ...secrets.debug },
        stork: stork.debug,
        reserveGather: gathering.state,
        reserveSky: landSky.now,
        // the magic (WORLD-09): `magic.target` the save's, setMagic(v) shows v at once, null the save's again
        magic, setMagic: (v: number | null) => magic.set(v),
        // the creatures (./creatures.ts): each, where it is now
        reserveCreatures: { herd: creatures.herd, poses: creatures.poses, shown: creatures.shown },
        reserveMap: { lands: LANDS, route: ROUTE, landmarks: LANDMARKS, wicket: HOME_WICKET, spawn: SPAWN, radius: RADIUS, landOf },
      },
      talk: (id) => { void dialogue.talk(npc(id)); },
      // a task in the world open: its right move (the walkthrough's door); else a feather waiting in the world is taken
      cheatWorld: () => {
        if (worldTaskDoor(g).solve()) return 'world task';
        // the rink waiting: she is brought to its stand (./rink.ts `cheat`) - the field opens there
        if (rink.cheat()) return 'rink';
        if (trail.cheat()) return 'tracks';
        if (sapling.cheat()) return 'sapling';
        if (feeding.cheat()) return 'feed';
        const f = feathers.find(waiting);
        if (!f) return '';
        take(f);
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

let storkNow: ReturnType<typeof createStork> | null = null;

/** «Заповідник»: listed in src/worlds/index.ts, after the Sky Islands. */
export const reserve: WorldDef<Loaded, WorldSky> = {
  id: 'reserve',
  spawn: SPAWN,
  // in front of the wicket «Додому» coming from the glade; else at the spawn (the same place)
  arrive: (from) => (from === HOME_WICKET.to ? FROM_GLADE : from === TREE_WICKET.to ? FROM_TREE : null),
  ground,
  characters: FRIENDS,
  strings,
  music: MUSIC,
  sky: buildSky,
  load: loadReserve,
  build: buildReserve,
  // the deeds played in the world (./scales.ts); the others stand in as panel tasks until their pieces (LATER_IN_WORLD)
  worldTasks: [SCALES_STEP, RINK_STEP, TRACKS_STEP, FEED_STEP],
  noSkill: [RINK_STEP],
  // Khovrashok, Shustriachka's little brother, by the burrows once her chain is done, with the cat's words of the world
  // PLAY-07: the four secrets (./secrets.ts); the chest in the burrow behind the mound is the world's chest (PLAY-08)
  secrets: RESERVE_SECRETS,
  chest: CHEST_FLAG,
  collect: COLLECT,                  // pebbles, eggshells and the drops up high (PLAY-25, ./collect.ts)
  daily: { places: DAILY_PLACES },   // the find of the day (PLAY-26)
  mystery: { spots: MYSTERY_SPOTS, showR: MYSTERY_SHOW_R, play: (star, level) => storkNow?.play(star, level) ?? null },   // the mysterious stars (PLAY-24, ./layout.ts)
  easel: EASEL,                      // where she sets the pieces of the picture (./layout.ts)
  pet: { species: 'khovrashok', at: KHOVRASHOK, after: 'shustriachka', found: 'reserve_pet_found', follow: 'reserve_pet_follow' },
};
