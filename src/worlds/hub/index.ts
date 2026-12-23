import * as THREE from 'three';
import { GARDEN_BEDS, GARDEN_FRUITS, anyRipe, fruitsLeft, pick, shownBeds, stageOf } from '../../game/garden';
import { bedAt, bedGeometry, paintBed, type BedLook } from './garden-look';
import type { Save, WorldState } from '../../core/save';
import { setCast, worldClips } from '../../core/voice';
import { dailyDay } from '../../game/daily-find';
import { COLLECT_KINDS } from '../../game/collections';
import { artifactBack, artifactCount, knownWorlds } from '../../game/artifacts';
import type { Game } from '../../game/context';
import { marked } from '../../game/describe';
import { flyoverOf, setTour } from '../../game/flyover';
import { createGear } from '../../game/gear';
import type { Spot } from '../../game/player';
import type { WorldScope } from '../../game/scope';
import { travel } from '../../game/travel';
import type { BuiltWorld, MusicParams, WorldDef, WorldGround, WorldLines, WorldSky } from '../../game/world';
import { HUB_FLYOVER } from './flyover-path';
import { PORTALS, RADIUS, RESERVE_WAY, RESERVE_WAY_ARRIVAL, WICKET, WICKET_ARRIVAL, arrivalAt, reserveWayStands } from './layout';
import { NEST_SEAT } from './nest-seat';
import { buildWicket } from '../../game/meadow/wicket';
import { archPassed, dozingArches, openArches, portalWorlds, sleepingToSpeakOf, somethingNew, wakingArches, woke } from './portals';
import { calmScreen } from '../../game/say-later';
import { HEARD_WAKE, archKept, pictureLeft } from '../../game/arch';
import { goldFrames, goldShelves } from './gold-frame';
import CLIPS from './clips.json';
import { strings } from './strings';
import { buildTreeLook, loadTreeLook, treeShape, treeStage, type TreeLoads, type TreeStage } from './tree-look';
import { buildKeepsakes } from './keepsakes';
import { CAULDRON, callGeometry, cauldronGeometry, paintCall } from './cauldron-look';
import { openCauldron } from '../../ui/cauldron';
import { brewable, shownRecipes } from '../../game/cauldron';
import { wingsWish } from '../../game/potion-wish';
import { SUPPLY_LOOK } from '../../ui/supplies';
import { BOARD, boardGeometry, paintBoard } from './board-look';
import { boardDots, boardState, chooseFind, openBoard } from '../../ui/trainer';
import { pictureOf } from '../../game/board-finds';
import { runTraining, sessionPay, trainDays } from '../../game/trainer';
import { adviceOf, homeworkDone, markHomework, streakPiece } from '../../game/homework';
import { dayKey } from '../../game/playtime';
import { fanfare } from '../../ui/ui';
import type { SkillId } from '../../game/skills';
import { playScene } from '../../game/stage';
import { ringNote, ringTapped } from './ring-notes';
import { HUB_COLLECT, birdAsleep, featherDay, featherOfDay, featherState, featherTaken, feathersFound } from './feathers';
import { loadOwnPets, ownFound, petShadows, steerPet } from '../../game/pets';
import { petBlob, petCastsShadow } from './pet-shadow';
import { dancePlay, ringPlay } from './ring-play';
import { DANCER, keptDance } from '../../game/dance-mark';
import { stumpAt } from './tree-look';
import { note, sfx, speaking } from '../../core/audio';
import { WAKE_S, buildArches, buildNestLook, loadArchLook, type ArchLoads } from './arch-look';
import { t, tf, type SpokenKey } from '../../ui/strings';
import { HUB_HEMI, buildHubWinter, dressHubWinter, hubPrint } from './winter-look';
import { carolersOf, createCustoms, customsDue } from './carols';
import { seasonsHere } from '../../game/season-pack';
/** The key of the cat's word of the hub's winter in `save.year.said` (src/game/year-map.ts keys). */
const HUB_WINTER_KEY = 'hub:winter';
import { amuletDue, amuletState, chooseSeason, chosenFor, hasAmulet, stoneLit } from '../../game/amulet';
import { placeSeason, type Season } from '../../game/season';
import { STONE_COLOUR, buildAmuletStones } from './amulet-stones';
import { QUEEN, createGift } from './amulet-gift';
import { createAmuletWord } from './amulet-word';
import { hourNow } from '../../game/daytime';
import { isWinter, summerThings } from '../../game/season';
import { buildHubSummer } from './summer-look';
import { buildGladeLook, loadGladeLook, type GladeLoads } from './glade-look';
import { buildRingLook, loadRingLook, placeRing, type RingLoads } from './ring-look';
import { buildLife } from './life-look';
import { staticGeo } from '../../core/assets';
import { buildGroundLook } from './ground-look';
import { hubPip } from './pip-meet';
import { meetsPip } from '../../game/pip';
import { bloomedIn } from '../../game/bloom';
import { createWorldCache } from '../../core/worldcache';
import { chapterDue } from './final';
import { createFinal, loadResidents, loadSome, type Loaded } from './final-play';
import { voices } from './voices';

/**
 * The hub, the Great Tree (WORLD-01, docs/worlds/hub.md): the home between the worlds the heroine comes back to after
 * every artifact. Its map, distances and tour are the grey build's the customer took (WORLD-12, R14); its look (H) is
 * of its own shapes: the Tree in four stages by the artifacts back (./tree-look.ts, R33), the stone arches with their
 * veils and the nests (./arch-look.ts).
 *
 * No tasks, no secrets, no pet of its own to find (R5, R30): the pet chosen walks after her here too, and plays round
 * the ring of mushrooms while she stands by the stump (./ring-play.ts). An arch whose world the registry has is open: it breathes, and walking up
 * to it changes the world (`travel`, through the gate: a world not downloaded, without the network, stays shut and
 * the cat says so, R16). The others sleep, grey and overgrown, with the sign of their world. A nest glows in the
 * colour of its world once that world's artifact is back (its light, not the artifact itself - R7). She appears at
 * the arch of the world she came from (R9, `arrive`); the cat leads to the next open arch whose world is not done
 * (R10). The tour flies from the roots up to the nest of the crystal, then round the arches (R12, R19), the cat
 * saying its line (R34). The hub is part of the installation (R31): no files of its own but its one clip, precached; the
 * models it loads (CommonTree, TwistedTree1 for its bark, TreeStump_Moss, the mushroom, Crystal2, and the Stylized
 * Nature MegaKit's pebbles, rocks, bushes, ferns, clover and flowers of nature2/) are the first world's.
 */

/** The heroine's first entry: from the arch of the Fairy Kingdom (R9). */
const SPAWN = arrivalAt(0);
/** m: how near the arch the action button opens it. */
const PORTAL_SPOT = 2.0;
/**
 * Nothing new in the hub (every open world done, the others asleep): as she comes in, the cat says so and its sparkles
 * lead to the arch of the fairies, back to the world she knows - not into the empty glade (the customer's decision
 * 2026-11-20, reversible: false - she comes in to silence and no sparkles, as before).
 */
export const LEAD_HOME = true;
/**
 * The wicket of «Заповідник» stands by the Tree and she has never been behind it (the audit of 2026-12-23: with every arch
 * done the sparkles led back to the fairies, and nothing told of a world still new): a new world, as an arch not done.
 */
export const reserveNew = (save: Save): boolean => save.worlds[RESERVE_WAY.world] === undefined
  && reserveWayStands(knownWorlds().some((w) => w.id === RESERVE_WAY.world), save.worlds.sky?.final === true);
/** Her world's final reached (read from the save, never creating its part). */
const doneIn = (save: Save) => (id: string) => (save.worlds[id] as { final?: boolean } | undefined)?.final === true;
/**
 * The cat's word for where she stopped, in the hub (WorldDef.left): with nothing new, "the other worlds still sleep,
 * shall we go back to the fairies?" - on a tap always (the shared words speak of friends, the hub has none), as she
 * comes in only while LEAD_HOME. With an open world not done yet - the shared words.
 */
export function hubLeft(save: Save, why: 'tap' | 'entry', leadHome = LEAD_HOME): SpokenKey | null {
  const { open, dozing } = archesIn(save);
  if (somethingNew(open, doneIn(save)) || reserveNew(save)) return null;
  // an arch dozing: the picture of the world before it waits, on a tap and as she comes in
  if (dozing.length > 0) return DOZE_LINE;
  // the cauldron calls (finds enough for a potion): after a new world, Pip's meeting (he is new too: he speaks first)
  // and a dozing arch - the way first
  if (meetsPip(save, doneIn(save)('fairy'))) return why === 'tap' || leadHome ? 'hub_asleep' : null;
  // the garden (src/game/garden.ts): ripe - to pick; sown today - planted; before the cauldron
  const day = dailyDay();
  if (anyRipe(save, day)) return 'hub_garden_ripe';
  if (shownBeds(save).some((b) => stageOf(save, b.world, day) === 'seed')) return 'hub_garden_planted';
  if (brewable(save)) return 'hub_cauldron_call';
  return why === 'tap' || leadHome ? 'hub_asleep' : null;
}
/**
 * A world ready for its next arch (../../game/arch.ts): its final reached and the picture of its easel set, or its final
 * alone with the parents' free pass (`Save.freeArches`).
 */
export const readyIn = (save: Save) => {
  const done = doneIn(save);
  return (id: string): boolean => {
    if (!done(id)) return false;
    if (save.freeArches === true) return true;
    const w = knownWorlds().find((k) => k.id === id);
    return !w || !pictureLeft(save, w);
  };
};
/** An arch kept open - none closes (../../game/arch.ts `archKept`). */
export const keptIn = (save: Save) => (shelf: number, id: string): boolean => archKept(save, shelf, id);
/** The hub's arches for a save: where each open one leads (null: asleep or dozing) and the dozing ones. */
export function archesIn(save: Save): { open: (string | null)[]; dozing: { shelf: number; before: string }[] } {
  const leadsTo = portalWorlds(knownWorlds()), open = openArches(leadsTo, readyIn(save), keptIn(save));
  return { open, dozing: dozingArches(leadsTo, open, doneIn(save)) };
}
/** The cat's word by a dozing arch and in a hub with one: a picture waits to be set. */
export const DOZE_LINE: SpokenKey = 'hub_picture';
/**
 * The flag of the hub's part of the save that the sea's word of waking set before the arches woke (`HEARD_WAKE`); its
 * words of coming home have the flags every world's have (`worldWord`): sea_home, sea_after.
 */
export const SEA_WORDS = { wake: 'sea_wake', home: 'sea_home', after: 'sea_after' } as const;
/** The two words of a world as she comes into the hub once it is done: its artifact home, then the tree grown. */
const WORLD_WORDS = ['home', 'after'] as const;
/**
 * The cat's words of a world done as she comes into the hub (the lines hub_<world>_home and hub_<world>_after of the
 * hub's strings - the sea's of docs/worlds/world-3.md, the forest's of world-2.md), each once, before the usual word,
 * one an entry: first a world's artifact home, then, the next time, the tree grown - every "home" of the worlds of the
 * shelf before any "after", the worlds in the order of their arches. A world with no such line has no word. Marks what
 * it returns (the flag <world>_home / <world>_after in the hub's part of the save); null - none. A world's word of
 * waking (hub_<world>_wake) is said by its arch waking (`wakeUp` below), not here. No line of code for a next world:
 * its lines in the hub's strings are enough.
 */
export function worldWord(ws: WorldState, save: Save, worlds: readonly (string | null)[], spoken: Readonly<Record<string, unknown>> = strings.spoken): SpokenKey | null {
  const done = doneIn(save);
  for (const which of WORLD_WORDS) {
    for (const w of worlds) {
      if (w === null || !done(w)) continue;
      const key = `hub_${w}_${which}`, flag = `${w}_${which}`;
      if (!(key in spoken) || ws.flags[flag] === true) continue;
      // the after of a world comes only once its home was said
      if (which === 'after' && ws.flags[`${w}_home`] !== true) continue;
      ws.flags[flag] = true;
      return key as SpokenKey;
    }
  }
  return null;
}
export { HEARD_WAKE };
/** The flag of the hub's part of the save that marks the tour done (the id of its item). */
export const TOUR = 'toured';

const LINES: WorldLines = { partGiven: 'npc_next', allParts: 'go_next', partTitle: 'hub_title', partText: 'hub_count' };

const MUSIC: MusicParams = {
  scale: [261.6, 293.7, 329.6, 392, 440, 523.3, 587.3],
  chords: [[130.8, 196, 329.6], [110, 164.8, 261.6], [98, 146.8, 246.9]],
};

/** Flat ground: the trunk, the posts of the arches and the edge of the glade keep a walker in. */
const colliders: { x: number; z: number; r: number }[] = [];

const ground: WorldGround = {
  height: () => 0,
  // the nest: she stands on it from a jump or a flight over it (feet within 0.4 m under its top), not from the grass
  support: (x, z, feet) => (Math.hypot(x - NEST_SEAT.x, z - NEST_SEAT.z) <= NEST_SEAT.r && feet >= NEST_SEAT.top - 0.4 ? NEST_SEAT.top : null),
  resolve(p, radius) {
    for (const c of colliders) {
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
  print: hubPrint,   // her footprints in the winter's snow (./winter-look.ts)
};

/** A clear morning: the far plan goes into a fog of the colour of the sky (WORLD-10). */
function buildSky(scene: THREE.Scene): WorldSky {
  scene.background = new THREE.Color('#bfe3f7');
  scene.fog = new THREE.Fog('#bfe3f7', 32, 90);
  const sun = new THREE.DirectionalLight('#fff1d6', 2.1);
  sun.castShadow = true;
  sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.05;
  const cam = sun.shadow.camera;
  cam.left = -28; cam.right = 28; cam.top = 28; cam.bottom = -28; cam.near = 1; cam.far = 120;
  const hemi = new THREE.HemisphereLight('#e6f4ff', '#9ccf7a', 1.25);
  hemi.name = HUB_HEMI;
  scene.add(hemi, sun, sun.target);
  return { sun, sunOffset: new THREE.Vector3(16, 34, 12) };
}

/** What the hub loads: models already in the installation (the first world's), its look made of its own shapes (H). */
/** `residents`: the final chapter's (WORLD-06, ./final-play.ts), loaded only while it is due; null - not due. */
interface HubLoads { tree: TreeLoads; arch: ArchLoads; glade: GladeLoads; ring: RingLoads; bird: THREE.BufferGeometry; residents: Loaded[] | null; carolers: Loaded[] | null; queen: Loaded[] | null }
const loadHub = async (_scene: THREE.Scene, save: Save, _touch: boolean, scope: WorldScope): Promise<HubLoads> => {
  const [tree, arch, glade, ring, bird, , residents, carolers, queen] = await Promise.all([loadTreeLook(), loadArchLook(), loadGladeLook(), loadRingLook(), staticGeo('creatures/bird', 0.6),
    // the pets found whose model is a file of their world (the owlet of the forest): from that world's files, already
    // in the cache; one that does not come stays at home (src/game/pets.ts loadOwnPets)
    loadOwnPets('hub', ownFound(save), scope),
    // the residents of the five worlds for the final chapter: their worlds' files from the cache where they are whole or
    // the network is there, their figures where not (./final-play.ts loadResidents)
    chapterDue(save) ? loadResidents((w) => createWorldCache().status(w), () => navigator.onLine) : Promise.resolve(null),
    // the carollers of the winter evening (./carols.ts): the residents of the worlds done, by the same rule
    customsDue(save, hourNow()) ? loadSome(carolersOf(save), (w) => createWorldCache().status(w), () => navigator.onLine) : Promise.resolve(null),
    // the Queen who gives the amulet (./amulet-gift.ts): after the chapter, or at once for a game that played it before
    chapterDue(save) || amuletDue(save) ? loadSome([QUEEN], (w) => createWorldCache().status(w), () => navigator.onLine) : Promise.resolve(null)]);
  // Pip is not waited for here: his model comes on its own once the hub is built (./pip-meet.ts, src/game/pip-load.ts)
  return { tree, arch, glade, ring, bird, residents, carolers, queen };
};

/**
 * The stage of the Tree the walkthrough asks for (`?debug&hubStage=N`, 1-5): the budget of the hub is checked on the
 * fourth and the fifth stages, which the probe build reaches by no artifacts (tools/worlds.mjs, the hub's budget). Without ?debug - none.
 */
export function forcedStage(search = typeof location === 'undefined' ? '' : location.search): TreeStage | null {
  const q = new URLSearchParams(search), n = Number(q.get('hubStage'));
  return q.has('debug') && Number.isInteger(n) && n >= 1 && n <= 5 ? (n as TreeStage) : null;
}

function buildHub(g: Game, L: HubLoads, sky: WorldSky, scope: WorldScope): BuiltWorld {
  const { scene, save, ws, flies } = g;
  scope.own(() => { colliders.length = 0; });
  // The voice of the hub (R34): its clips are in voice/hub/, part of the installation; the list is taken back as it is left.
  scope.own(worldClips(hub.id, CLIPS));
  const gear = createGear(g.heroRig, g.heroRig.gear, [], g.sparks);

  // the ground in patches of shades, the grass in tufts, the hills behind the ring and the clouds (./ground-look.ts)
  const groundLook = buildGroundLook(scene, g.touch);
  // The Great Tree in the stage of the artifacts back (R33), the arches round it, the nests on its trunk.
  // the fifth (in bloom) only once the final chapter was played to its end (WORLD-06, src/game/bloom.ts); with the chapter
  // due the fifth is built closed, and it blooms in the chapter (./final-play.ts)
  const due = L.residents !== null && chapterDue(save);
  const stage = forcedStage() ?? treeStage(artifactCount(save), bloomedIn(ws) || due);
  const tree = buildTreeLook(scene, stage, L.tree, ground.block);
  if (due && !forcedStage()) tree.bloom(0);
  // each world's first says its thanks at the chapter in its own voice (./voices.ts); the cat tells everything else
  setCast(voices);
  scope.own(() => setCast({ narrator: '', cast: {} }));
  // the keepsakes of the secrets found and the sets gathered in the worlds, over the stage (./keepsakes.ts): drawn in
  // the nests' call (below)
  const keepsakes = buildKeepsakes(save);
  // the cauldron by the roots (PLAY-26, ./cauldron-look.ts): drawn in the nests' call (below), walked round, brewed at
  // the wicket of «Моя галявина» (WORLD-29): open once the first world is played (the customer's «5 - да»)
  const wicketAt = new THREE.Vector3(WICKET.x, 0, WICKET.z);
  buildWicket(scene, WICKET.x, WICKET.z, WICKET.facing, ground.block).name = 'glade-wicket';
  // the wicket of «Заповідник» (./layout.ts RESERVE_WAY): only once the registry lists it and the Sky Islands are done
  const reserveAt = new THREE.Vector3(RESERVE_WAY.x, 0, RESERVE_WAY.z);
  const toReserve = reserveWayStands(knownWorlds().some((w) => w.id === RESERVE_WAY.world), save.worlds.sky?.final === true);
  if (toReserve) buildWicket(scene, RESERVE_WAY.x, RESERVE_WAY.z, RESERVE_WAY.facing, ground.block).name = 'reserve-wicket';
  ground.block(CAULDRON.x, CAULDRON.z, CAULDRON.r);
  const cauldronAt = new THREE.Vector3(CAULDRON.x, 0, CAULDRON.z);
  // the wings of a world short of their potion (src/game/potion-wish.ts `wingsWish`, the customer's «ок, делаем» of
  // 2026-12-14): the sparkles lead to the cauldron first, before the arches, until she opens it in this visit
  let potSeen = false;
  const wingsCall = () => !potSeen && Object.keys(save.worlds).some((w) => wingsWish(save, w));
  const openPot = () => { potSeen = true; return openCauldron({ save, persist: () => g.persist(), pause: (v) => { g.paused = v; if (v) g.speech.caption(null); }, say: (k, text) => { void g.speech.line(k, 'hint', 5000, undefined, text); },}); };
  // the magic board by the roots (src/game/trainer.ts, ./board-look.ts): drawn in the nests' call too; its card picks a
  // skill, the session plays as a scene of the hub (the controls held, the task panel over it)
  ground.block(BOARD.x, BOARD.z, BOARD.r);
  const boardAt = new THREE.Vector3(BOARD.x, 0, BOARD.z);
  const training = { skill: null as string | null, end: null as 'done' | 'closed' | null };
  const boardPause = (v: boolean) => { g.paused = v; if (v) g.speech.caption(null); };
  /**
   * After a session played to its end (src/game/homework.ts): the homework of the day done - the cat's word of it, once a
   * day; a run of days at its step - the rare piece of a home, into her parts on the glade, its card and the cat's word.
   */
  const homework = async (skill: SkillId) => {
    const day = dayKey(new Date());
    if (markHomework(save, skill, day)) { g.persist(); await g.speech.line('board_homework', 'story'); }
    const piece = streakPiece(save, day);
    if (!piece) return;
    g.persist(); g.refreshHud();
    sfx('fanfare');
    const said = g.speech.line('board_streak', 'story');
    await fanfare('board_gift', tf('board_gift_text', { part: t(`part_${piece}`) }), '#ffd36b');
    await said;
  };
  // the chalk picture (LEARN-32): its stroke of a paid session shows from its trace to the chalk over CHALK_S
  const CHALK_S = 1.2;
  const chalk = { t: 1, shown: pictureOf(save) };
  // the cat's advice of the day (src/game/homework.ts): the button it advises wears the cat, a tick once the homework is done;
  // the cat says it while the homework is not done, its usual word after
  const advised = () => { const day = dayKey(new Date()); return { advice: adviceOf(save, day), done: homeworkDone(save, day) }; };
  const openTrainer = () => openBoard({ save, pause: boardPause, ...advised(), pay: (k) => sessionPay(save, k),
    say: () => { void g.speech.line(homeworkDone(save, dayKey(new Date())) ? 'board_hi' : 'board_advice', 'hint', 5000); },
    pick: (skill, offer) => {
      training.skill = skill; training.end = null;
      // the stage of src/game/context.ts taken when wanted: the hub's tests read this file without the game's canvas
      void import('../../game/context').then(({ createStage }) => playScene(createStage(g, () => {}), `board ${skill}`, async () => {
        g.cam.focus = g.above(boardAt, 0.6);
        training.end = await runTraining(g, skill, {
          offer,
          progress: (done, of) => boardDots(done, of),
          // the cat's word at the end: of a day going on from yesterday, or of any other
          said: (again) => { boardDots(null); return g.speech.line(again ? 'board_again' : 'board_done', 'story'); },
          pick: (kinds) => { boardDots(null); void g.speech.line('board_pick', 'hint', 5000); return chooseFind(kinds, boardPause); },
          // the stroke shows on the slate; a whole picture: the cat's word of its star dust
          drawn: async (whole) => {
            chalk.t = 0;
            await scope.wait(CHALK_S * 1000);
            if (whole) await g.speech.line('board_picture', 'story');
          },
        });
        if (training.end === 'done') await homework(skill as SkillId);
      })).finally(() => { boardDots(null); g.cam.focus = null; training.skill = null; });
    } });
  // the pet that walks after her plays round the ring of mushrooms while she stands by the stump (./ring-play.ts)
  // ... or Zheleyka hops her dance of the Sweet Land there, if the bear walks after her and it keeps one (PLAY-53); the
  // cat says once a visit that she remembers it
  const ring = ringPlay(stumpAt(), () => g.hero.root.position, () => g.busy), order = keptDance(g.save.worlds);
  let danceSaid = false;
  const danced: number[] = [];
  const dance = order && dancePlay(stumpAt(), () => g.hero.root.position, () => g.busy, order, () => {
    if (!danceSaid) { danceSaid = true; void g.speech.line('hub_pet_dance', 'hint', 5000); }
  }, (i) => { danced.push(i); });
  scope.own(steerPet((dt, pet) => (dance && g.save.pet === DANCER ? dance : ring)(dt, pet)));
  // the pet's shadow: none on the fourth stage (the budget of 80 draw calls), a spot under it instead (./pet-shadow.ts)
  const blob = petCastsShadow(stage) ? null : petBlob(scene);
  if (blob) scope.own(petShadows(false));
  // the ring's notes played (for the walkthrough: ?debug)
  const notes: number[] = [];
  // The feather of the day (./feathers.ts): when the hub's found grows, today is its day, the bird of the next one falls
  // asleep on its branch; the first feather ever - the cat's word.
  let foundN = feathersFound(ws).length;    // the feathers alone (an old save's found may hold other numbers)
  const sleep = () => tree.bird.show(birdAsleep(ws, featherDay()));
  sleep();
  const watchFeathers = () => {
    const n = feathersFound(ws).length;
    if (n === foundN) return;
    foundN = n;
    if (featherTaken(ws, featherDay())) g.speech.later('hub_feather', 6000);      // a word of an event (VOICE-17)
    g.persist();
    sleep();
  };
  const { open: leadsTo, dozing } = archesIn(save);
  const { arches: portals, update: breathe, wake } = buildArches(scene, leadsTo, ground.block, wakingArches(leadsTo, ws.flags, HEARD_WAKE));
  // The arches whose world opened since she was last here wake once she is free and the cat silent (docs/worlds/hub.md, step 4): the
  // vines fall, the stone warms, the veil and the runes light; the camera on the first of them, the controls held. Then
  // the cat's word of that world's waking (hub_<world>_wake), if the hub has it. `hold` keeps it at a moment (?debug).
  const waking = { t: 0, on: false, hold: null as number | null, end: null as (() => void) | null };
  // the controls held as a scene of the world holds them (src/game/context.ts createStage): given back only in the
  // entry it was taken in (a change of world gives them back itself)
  const visit = g.visit;
  // Pip on his root, met the first time she is free here after the first world (./pip-meet.ts)
  const pip = hubPip(g, doneIn(save)('fairy'), scope);
  // the final chapter at the Tree (WORLD-06, ./final-play.ts): due with all five artifacts back and the Tree not in bloom
  let freeNow = false;
  /** What made `freeNow` last frame (the walkthrough's diagnosis of a scene that did not begin, `__game.hub.amulet`). */
  let freeWhy: Record<string, boolean | null> = {};
  const final = due ? createFinal({ g, tree: () => tree, free: () => freeNow }, L.residents!, scope) : null;
  // the customs of the winter evening (./carols.ts): the first star, then the carollers - once she is free, after the chapter
  // the amulet «Колесо року» (WORLD-31 step 3, ./amulet-stones.ts, ./amulet-gift.ts): its stones at the open arches once
  // she has it (or grown in by the gift); the gift right after the chapter, or at once for a game that played it before
  const stoneArches = portals.filter((p) => p.world !== null).map((p) => ({ shelf: p.shelf, world: p.world! }));
  const stones = hasAmulet(save) || L.queen ? buildAmuletStones(scene, stoneArches, stoneLit, (w) => chosenFor(w) ?? placeSeason(w, save)) : null;
  if (stones) scope.own(() => stones.dispose());
  stones?.show(hasAmulet(save) ? 1 : 0);
  // the word of the stones, said once she comes up to an arch of them
  const stoneWord = createAmuletWord(g, ws.flags, stoneArches.map((a) => portals[a.shelf]));
  const gift = L.queen && stones ? createGift({ g, free: () => freeNow && !final?.on() && amuletDue(save), stones: (k) => stones.show(k), given: () => stoneWord.owe() }, L.queen[0], scope) : null;
  // the cat's word of the hub's winter (WORLD-31 step 2), once a winter, as soon as the pack of the seasons is here and
  // nothing of the hub's own holds it (the chapter, the gift): a word of an event (a quiet moment), kept said in the save
  let winterAsked = !isWinter() || save.year?.said?.[HUB_WINTER_KEY] === true;
  const winterWord = () => {
    if (winterAsked || !seasonsHere() || final?.on() || gift?.on() || amuletDue(save) || due) return;
    winterAsked = true;
    g.speech.later('hub_winter' as SpokenKey, 2500, {
      life: Infinity,
      offer: 'world', then: (said) => { if (!said) { winterAsked = false; return; } const year = save.year ??= {}; year.said = { ...year.said, [HUB_WINTER_KEY]: true }; g.persist(); },
    });
  };
  const customs = L.carolers ? createCustoms({ g, free: () => freeNow && !final?.on() && !gift?.on() && !amuletDue(save) }, L.carolers, scope) : null;
  const wakeUp = () => {
    if (!wake) return;
    const first = portals[wake.shelves[0]];
    waking.on = true;
    g.busy = true; g.auto = null;
    g.cam.focus = new THREE.Vector3(first.x * 0.92, 2.6, first.z * 0.92);
    sfx('chime');
    waking.end = () => {
      for (const shelf of wake.shelves) g.sparks.burst(new THREE.Vector3(portals[shelf].x, 2.4, portals[shelf].z), PORTALS[shelf].colour, 40, 3);
      wake.done();
      for (const shelf of wake.shelves) { ws.flags[woke(shelf)] = true; const own = HEARD_WAKE[portals[shelf].world ?? '']; if (own) ws.flags[own] = true; }
      g.persist();
      waking.on = false;
      if (g.visit !== visit) return;
      g.busy = false; g.cam.focus = null; g.hero.play('Idle');
      // the word of the first of them that has one (the forest's and the sea's waking together: the forest's, else the sea's)
      const key = wake.shelves.map((shelf) => `hub_${portals[shelf].world}_wake`).find((k) => k in strings.spoken);
      // after the scene's own last words (VOICE-17). A word of something that lasts: the arch stays awake, and the flag
      // of its waking is stored already - so it waits as long as she is in the hub (the queue is emptied when she
      // leaves), through whatever begins by itself right after the scene (the meeting with Pip is longer than the
      // life of a word of a moment: the walkthrough's piece "pip" lost it there, 2026-12-02)
      if (key) g.speech.later(key as SpokenKey, 6000, { life: Infinity });
    };
  };
  // the gold frames of the worlds explored whole (the explorer's key, ./gold-frame.ts): in the nests' call too
  const gold = goldShelves(save), frames = goldFrames(gold);
  // the cauldron calling (src/game/cauldron.ts `brewable`): its brew the potion's colour, written again as it changes
  const callColour = () => { const r = brewable(save); return r ? SUPPLY_LOOK[r.gives].color : null; };
  let calling = callColour(), callSince = 0;
  // the garden by the Tree (src/game/garden.ts, ./garden-look.ts): a bed a world, each written again in place as it grows
  const bedLook = (i: number): BedLook => { const w = GARDEN_BEDS[i].world, day = dailyDay(); return { shown: save.worlds[w] !== undefined, stage: stageOf(save, w, day), fruits: fruitsLeft(save, w, day) }; };
  const bedKey = (i: number) => { const b = bedLook(i); return `${b.shown}:${b.stage}:${b.fruits}`; };
  const beds = GARDEN_BEDS.map((_, i) => bedKey(i));
  const { nests, nestMesh, extraAt, update: glow } = buildNestLook(scene, L.arch, [cauldronGeometry(), callGeometry(calling), boardGeometry(chalk.shown.picture, chalk.shown.strokes), ...GARDEN_BEDS.map((_, i) => bedGeometry(i, bedLook(i))), ...(keepsakes.geometry ? [keepsakes.geometry] : []), ...(frames ? [frames] : [])]);
  const BED_AT = 3;     // the first bed's place among the extras (after the cauldron, its call and the board)
  const bedsAt = GARDEN_BEDS.map((_, i) => { const p = bedAt(i); return new THREE.Vector3(p.x, 0, p.z); });
  const repaintBeds = () => GARDEN_BEDS.forEach((_, i) => { const k = bedKey(i); if (k !== beds[i]) { beds[i] = k; paintBed(nestMesh.geometry, extraAt[BED_AT + i], i, bedLook(i)); } });
  /** A fruit picked from bed `i`: into the stash, the bed drawn again; the last - "all gathered", the bed sown again. */
  const pickBed = (i: number) => {
    const r = pick(save, GARDEN_BEDS[i].world, dailyDay());
    if (!r) return;
    sfx('good');
    g.sparks.burst(g.above(bedsAt[i], 0.6), COLLECT_KINDS[GARDEN_BEDS[i].fruit].color, 18, 2.5);
    g.persist();
    repaintBeds();
    if (r === 'all') void g.speech.line('hub_garden_all', 'hint');
  };
  /** The count of a ripe bed she stands by, in the bubble (the README's «на кущі 5 ягід, зібрала 2 — ще 3»): a picture, no task. */
  const BED_COUNT = '🌱';
  const bedCount = (canMove: boolean) => {
    const hp = g.hero.root.position, i = bedsAt.findIndex((p) => Math.hypot(hp.x - p.x, hp.z - p.z) < 2.2);
    const look = i >= 0 ? bedLook(i) : null, shown = g.speech.shown;
    if (look && look.shown && look.stage === 'ripe' && look.fruits > 0 && canMove && !g.busy) {
      const text = tf('garden_count', { fruit: COLLECT_KINDS[GARDEN_BEDS[i].fruit].icon, of: GARDEN_FRUITS, n: GARDEN_FRUITS - look.fruits, left: look.fruits });
      if (!shown || (shown.speaker === BED_COUNT && shown.text !== text)) g.speech.caption({ key: 'hub_garden_ripe', pri: 'hint', hold: 0, speaker: BED_COUNT, text });
    } else if (shown?.speaker === BED_COUNT) g.speech.caption(null);
  };
  const ripeBed = () => { const i = GARDEN_BEDS.findIndex((b) => save.worlds[b.world] !== undefined && fruitsLeft(save, b.world, dailyDay()) > 0); return i < 0 ? null : bedsAt[i]; };
  // the glade dressed (./glade-look.ts): paths to the tree from the open arches, bushes, rocks, ferns, the motes
  const dressed = buildGladeLook(scene, L.glade, portals.filter((p) => p.world !== null), ground.block);
  const ringItems = placeRing();
  buildRingLook(scene, L.ring, ringItems);
  // birds on the crowns of the ring, butterflies over the glade (./life-look.ts)
  const life = buildLife(g, L.bird, ringItems);

  // The light of each artifact back, in the nest of its place (read from the save: it comes back with the final).
  const shelfOf = (shelf: number) => knownWorlds().find((w) => w.shelf === shelf)?.id ?? null;
  const lit = () => nests.map((n) => { const id = shelfOf(n.shelf); return id !== null && artifactBack(save, id); });
  const paint = () => lit().forEach((on, i) => { nests[i].set(on, PORTALS[nests[i].shelf].colour); });
  paint();

  // The tour: the shared one, with the path of the glade; visited = toured (the flag is the item's mark).
  const tour = setTour(g, { path: HUB_FLYOVER, visited: () => ws.flags[TOUR] === true, mark: () => { ws.flags[TOUR] = true; g.persist(); } });
  const flyover = marked(ws, { kind: 'flyover', id: TOUR, how: 'auto', active: () => flyoverOf(g)?.active === true });

  const open = portals.filter((p) => p.world !== null);
  const done = doneIn(save);
  const sleeping = portals.filter((p) => p.world === null), heard = new Set<number>();
  const home = portals[0];   // the arch of the first world: the fairies' (R9)
  // The cat leads to the next open arch whose world is not done yet (R10); none - back to the fairies' (LEAD_HOME).
  // Every arch's world done, the wicket of «Заповідник» new - to it.
  // With an arch dozing - first of all to the arch of the world with the picture to set: that is the one thing left.
  const dozeGoal = dozing.length > 0 ? open.find((p) => p.world === dozing[0].before)?.at ?? null : null;
  // ... then, while the cauldron calls, to it
  // ... then to a ripe bed of the garden, then, while the cauldron calls, to it (the order of the cat's word, hubLeft)
  // the hub's winter (WORLD-31 step 2, ./winter-look.ts): once everything stands, the heroine and the cat as they are
  if (isWinter()) {
    dressHubWinter(scene, sky.sun, (o) => o === g.hero.root || o === g.cat.root || o === g.pets.follower?.root);
    // the fir with its garland, the drifts, the lights on the Tree's low branches (two draw calls)
    buildHubWinter(scene, treeShape().branches.map((b) => b.curve), ground.block);
  } else if (summerThings()) {
    // the hub's summer indeed (./summer-look.ts): sunflowers and a basket of bilberries in the fir's place, one call; in
    // its spring and autumn (not made yet: its summer shown) only the Tree's green crown
    buildHubSummer(scene, ground.block);
  }
  const frameGoal = () => dozeGoal ?? (wingsCall() ? cauldronAt : null) ?? open.find((p) => !done(p.world!))?.at ?? (reserveNew(save) ? reserveAt : null) ?? ripeBed() ?? (calling !== null ? cauldronAt : null) ?? (LEAD_HOME && home.world !== null ? home.at : null);
  let lastAt: { x: number; z: number } | null = null;
  const armed = new Set<(typeof open)[number]>();
  // the nudge after a stand-still (src/game/idle-lead.ts): the picture an arch dozes for, a world open and not played to its
  // end; the pot, the garden and the way back are hers to choose - silence
  const nudge = (): SpokenKey | null => (dozeGoal ? DOZE_LINE : !wingsCall() && (open.some((p) => !done(p.world!)) || reserveNew(save)) ? 'go_next' : null);
  return {
    frame: {
      nudge,
      spots: [...open.map((p): Spot => ({ pos: p.at, r: PORTAL_SPOT, label: 'open', on: () => true, run: () => { void travel(p.world!); } })),
        { pos: cauldronAt, r: 2.2, label: 'brew', on: () => shownRecipes(save).length > 0, run: openPot },
        { pos: wicketAt, r: 1.8, label: 'open', on: () => save.worlds.fairy?.final === true, run: () => { void travel(WICKET.world); } },
        { pos: reserveAt, r: 1.8, label: 'hub_to_reserve', on: () => toReserve, run: () => { void travel(RESERVE_WAY.world); } },
        // before the first world is done a tap by it is a tap on the ground: its practice is not what she came for (its button stays)
        { pos: boardAt, r: 2.2, label: 'board', on: () => training.skill === null, shy: () => save.worlds.fairy?.final !== true, run: openTrainer },
        ...bedsAt.map((pos, i): Spot => ({ pos, r: 1.3, label: 'take', on: () => fruitsLeft(save, GARDEN_BEDS[i].world, dailyDay()) > 0, run: () => pickBed(i) }))],
      // a tap on a mushroom of the ring round the stump: its note and its flash (./ring-notes.ts); only while she is free
      tap: (screenDist) => {
        if (g.busy || !g.started()) return false;
        // a stone of the amulet at an arch: the season that world is entered in next (a dark one takes no tap)
        const st = stones?.tapped(screenDist, g.touch ? 44 : 30) ?? null;
        if (st !== null) {
          const x = stones!.stones[st];
          if (chooseSeason(save, x.world, x.season)) { g.sparks.burst(x.pos, STONE_COLOUR[x.season], 18, 0.9); sfx('chime'); }
          return true;
        }
        const i = ringTapped(tree.ring.tops, screenDist, g.touch ? 56 : 40);
        if (i === null) return life.tap(screenDist);
        tree.ring.flash(i); note(ringNote(i, tree.ring.tops.length)); notes.push(i);
        return true;
      },
      afterMove: (time, grounded) => gear.update(time, grounded),
      // By a sleeping arch the cat says its world sleeps (D) - once as she comes near, not while something else is said.
      update: (dt, time, canMove) => {
        // through an open arch: into its world, as its button does (./portals.ts archPassed) - only while the screen is hers
        const hp = g.hero.root.position, calm = calmScreen(g, canMove);
        const through = archPassed(calm ? lastAt : null, hp, hp.y - g.groundY(hp.x, hp.z), open, armed);
        lastAt = { x: hp.x, z: hp.z };
        if (through) { void travel(through.world!); return; }
        watchFeathers();
        life.update(dt);
        // the call read again twice a second (a potion brewed, a feather taken): its vertices written again as it changes
        if ((callSince += dt) >= 0.5) { callSince = 0; const c = callColour(); if (c !== calling) { calling = c; paintCall(nestMesh.geometry, extraAt[1], c); } repaintBeds(); }
        // the board's stroke coming (LEARN-32): the picture as the save has it, its last stroke from trace to chalk
        if (chalk.t < 1) {
          chalk.t = Math.min(1, chalk.t + dt / CHALK_S);
          const p = pictureOf(save);
          paintBoard(nestMesh.geometry, extraAt[2], p.picture, p.strokes - 1, chalk.t);
          if (chalk.t === 1) chalk.shown = p;
        }
        bedCount(canMove);
        // the final chapter (WORLD-06): once she is free - after the tour, an arch waking and the word she came in to
        freeNow = canMove && !g.busy && !waking.on && !(wake && waking.t === 0) && !flyoverOf(g)?.active;
        freeWhy = { canMove, busy: g.busy, waking: waking.on, wakeDue: !!(wake && waking.t === 0), flyover: !!flyoverOf(g)?.active, final: final?.on() ?? null, due: amuletDue(save) };
        final?.update(dt);
        gift?.update(dt);
        stones?.update(time);
        customs?.update(dt);
        stoneWord.update(calm && freeNow && !final?.on() && !gift?.on());
        winterWord();
        pip?.update(dt, time, canMove && !g.busy && !waking.on && !(wake && waking.t === 0) && !flyoverOf(g)?.active && !final?.on() && !gift?.on());
        // once the cat is silent: after the tour's word, or the word she came in to
        if (wake && !waking.on && waking.t === 0 && canMove && !g.busy && !flyoverOf(g)?.active && !speaking()) wakeUp();
        if (waking.on && waking.end) {
          waking.t = waking.hold ?? Math.min(1, waking.t + dt / WAKE_S);
          wake!.set(waking.t);
          if (waking.t >= 1 && waking.hold === null) { const end = waking.end; waking.end = null; end(); }
        }
        if (!canMove || g.busy) return;
        const at = g.hero.root.position, shelf = sleepingToSpeakOf(at.x, at.z, sleeping, heard);
        // a dozing arch (the world before it done, its picture not set)
        if (shelf !== null) void g.speech.line(dozing.some((d) => d.shelf === shelf) ? DOZE_LINE : 'hub_sleeping', 'hint', 5000);
      },
      goal: frameGoal,
      animate: (_dt, time) => {
        flies.update(time);
        tree.update(time); breathe(time); glow(time); dressed.update(time); groundLook.update(_dt);
        blob?.place(g.pets.follower?.root.position ?? null);
      },
      focusDist: () => 6.5,
      beforeRender: (hp) => { sky.sun.position.copy(hp).add(sky.sunOffset); sky.sun.target.position.copy(hp); },
    },
    debug: {
      npcs: [],
      more: { perchAt: { x: NEST_SEAT.bowl.x, z: NEST_SEAT.bowl.z, y: NEST_SEAT.top }, flyoverPlayer: tour,
        // the final chapter (WORLD-06): its course; `quick` - every walk and wait at once (a slow runner)
        final: { due: () => due, state: () => final?.debug.state() ?? null, quick: (on: boolean) => { final?.debug.quick(on); }, stage: () => stage },
        hub: { reserveWay: () => ({ x: RESERVE_WAY.x, z: RESERVE_WAY.z }), portals: () => portals.map((p) => ({ shelf: p.shelf, world: p.world, x: p.x, z: p.z })), nests: lit, keepsakes: () => keepsakes.list.map((k) => `${k.world}/${k.id}`), gold: () => [...gold], dozing: () => dozing.map((d) => ({ ...d })), feathers: (day?: string | null) => { if (day !== undefined) { featherState.day = day; sleep(); } return { day: featherDay(), lying: featherOfDay(ws, featherDay()), bird: tree.bird.at() && { ...tree.bird.at()! } }; }, garden: () => GARDEN_BEDS.map((b, i) => ({ world: b.world, x: bedsAt[i].x, z: bedsAt[i].z, ...bedLook(i) })), cauldron: () => ({ x: CAULDRON.x, z: CAULDRON.z, recipes: shownRecipes(save).map((r) => r.id), calling, open: () => openPot() }), board: () => ({ x: BOARD.x, z: BOARD.z, open: () => openTrainer(), card: { ...boardState }, skill: training.skill, end: training.end, days: trainDays(save), train: save.train ? { ...save.train } : null, picture: { ...pictureOf(save) }, chalk: chalk.t }), petShadow: () => ({ stage, cast: petCastsShadow(stage), blob: blob?.mesh.visible ?? false }), ring: () => ({ tops: tree.ring.tops.map((p) => ({ x: p.x, y: p.y, z: p.z })), notes: [...notes] }), dance: () => ({ order, on: !!dance && g.save.pet === DANCER, said: danceSaid, danced: [...danced], stump: { ...stumpAt() } }), goal: () => { const v = frameGoal(); return v && { x: v.x, z: v.z }; }, left: (why: 'tap' | 'entry') => hubLeft(save, why),
        // the arches waking (or woken) in this entry: how far, whether it plays; `hold(t)` keeps it at t, null lets it go
        wake: (hold?: number | null) => { if (hold !== undefined) waking.hold = hold; return { shelves: wake?.shelves ?? [], t: waking.t, on: waking.on }; },
        // Pip on his root (Season 2): where he is, whether he is met, whether his meeting plays now
        pip: () => pip && { x: pip.place.x, z: pip.place.z, ...pip.state() },
        // the customs of the winter evening (./carols.ts): null - not due in this entry
        customs: () => customs?.debug.state() ?? null, customsQuick: (on: boolean) => { customs?.debug.quick(on); },
        // the amulet (./amulet-gift.ts, ./amulet-stones.ts): the gift (null - not due), the stones and the choice
        amulet: () => ({ gift: gift?.debug.state() ?? null, freeWhy, stones: stones ? stones.stones.map((x) => ({ world: x.world, season: x.season, lit: stoneLit(x.world, x.season), x: +x.pos.x.toFixed(2), y: +x.pos.y.toFixed(2), z: +x.pos.z.toFixed(2) })) : null,
          shown: stones?.mesh.visible ?? false, chosen: { ...amuletState } }),
        amuletQuick: (on: boolean) => { gift?.debug.quick(on); },
        choose: (world: string, season: Season) => chooseSeason(save, world, season) } },
      talk: () => {},
      cheatWorld: () => '',
    },
    book: { parts: () => [], stats: () => [{ icon: '⭐', label: 'col_stars', value: String(save.stars) }] },
    lines: LINES,
    hud: () => `${artifactCount(save)}/5`,
    // the artifacts back on the Great Tree, not the shards of a world: the tree's own icon by the counter
    hudIcon: '🌳',
    gear,
    items: () => [flyover],
  };
}

/** The hub: listed in src/worlds/index.ts. It has no place on the shelf: no artifact of its own. */
export const hub: WorldDef<HubLoads, WorldSky> = {
  id: 'hub',
  spawn: { x: SPAWN.x, z: SPAWN.z },
  // At the arch of the world she came from, facing the tree (R9, R30); a world with no arch here - where she stood.
  arrive: (from) => {
    if (from === WICKET.world) return WICKET_ARRIVAL;
    if (from === RESERVE_WAY.world) return RESERVE_WAY_ARRIVAL;
    const at = portalWorlds(knownWorlds()).indexOf(from);
    return at < 0 ? null : arrivalAt(at);
  },
  ground,
  // with the final chapter due she comes in to the chapter: its words are its own (./final-play.ts)
  left: (ws, save, why) => (why === 'entry' && chapterDue(save) ? null : (why === 'entry' ? worldWord(ws, save, portalWorlds(knownWorlds())) : null) ?? hubLeft(save, why)),
  characters: [],
  // the feathers of the Great Tree's bird, one a day (./feathers.ts, the customer's word of 2026-11-20)
  collect: HUB_COLLECT,
  strings,
  music: MUSIC,
  sky: buildSky,
  load: loadHub,
  build: buildHub,
};
