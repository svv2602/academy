import * as THREE from 'three';
import type { Save } from '../../core/save';
import { worldClips } from '../../core/voice';
import type { Game } from '../../game/context';
import { loadFailed } from '../../game/boot';
import { staticGeo } from '../../core/assets';
import { createGear } from '../../game/gear';
import { foundPets } from '../../game/pets';
import { residents } from './pet-homes';
import { createCreatures, treeTops } from '../../game/meadow/creatures';
import { cloudPack, grassTufts, motes, skyDome, type SkyLook } from '../../game/meadow/meadow';
import { buildWicket } from '../../game/meadow/wicket';
import type { WorldScope } from '../../game/scope';
import { travel } from '../../game/travel';
import type { BuiltWorld, MusicParams, WorldDef, WorldGround, WorldLines } from '../../game/world';
import CLIPS from './clips.json';
import { FAMILY_HOUSE, FROM_RESERVE, PLOT, PLOT_NORTH, RADIUS, RESERVE_WICKET, SPAWN, WICKET, kept, reserveWicketStands } from './layout';
import { knownWorlds } from '../../game/artifacts';
import { HILLS_FROM, buildLook, groundMesh, heightAt } from './look';
import { buildGladeSummer } from './summer-look';
import { summerThings } from '../../game/season';
import { createFlowerbeds } from './flowerbeds';
import { createGladePets, gladePetModels } from './pets-here';
import { createGladeBabies } from './babies';
import { pensOf } from './baby-homes';
import { createPlot, PLOT_SIZE, type GladePlot } from './plot';
import { createGuess } from './guess';
import { createVisitors } from './visitors';
import { createPetFeed } from './pet-feed';
import { createKitchen } from './kitchen';
import { createCloset } from './closet';
import { createGardenPlace } from './garden-place';
import { HOUSE_SPOTS, buildFamilyHouse, houseAt } from './family-house';
import { DOOR_SPOT, FAMILY_ROOM, WORLD_PICTURES, createFamilyRoom, inFamilyRoom, resolveInRoom, underFamilyRoom } from './family-room';
import { createFamily } from './family';
import { loadParents } from './parents';
import { wicketToTree } from '../../game/prologue';
export { FRIENDS } from './family-rules';
import { voices } from './voices';
import { setCast } from '../../core/audio';
import { moveSeedbed } from './early-move';
import { doorOf, housesOf, lodge, type Lodger } from './houses';
import { createFeeders } from './feeders';
import { HOMES, PLANT_OF } from './visitor-rules';
import { homeOf } from './pet-homes';
import { plantOfPet } from './pet-food';
import { cropsOf } from './harvest';
import type { Grid } from '../../game/build/grid';
import type { Plant } from '../../game/build/plants';
import type { BedState } from './plot-rules';
import { setPlot } from '../../game/glade-plot';
import { WORLD_SHAPES } from '../../game/build/pieces';
import { DECOR_SHAPES, loadYard } from '../../game/build/yard';
import { firstMorning, gladeWords } from './words';
import { createVushko } from './vushko';
import { nearVushko } from './vushko-rules';
import { createHeart } from './heart';

export { PLOT, RADIUS, SPAWN, WICKET, kept, onPlot } from './layout';
import { strings } from './strings';

/**
 * «Моя галявина» (WORLD-29, the customer's words of 2026-12-06): a place of her own, not a world of chains - a meadow in
 * the look of the first world (its sky, motes, clouds and grass, src/game/meadow/), a plot of 8×8 cells where she builds
 * and grows (the building - src/game/build/, PLAY-64; the garden beds - PLAY-68) and a wicket home. Downloaded as the
 * next worlds are, the first after the first world (src/worlds/index.ts): open as soon as the first world is played.
 *
 * Its look (./look.ts): the first world's trees round the meadow, the hills behind them, bushes, ferns, clover, flower
 * drifts, giant mushrooms; its fairies and birds (no pond, no fish), butterflies, motes and clouds in one pack, under the
 * first world's sky with all its magic back (the first world is played before the place opens). The building, the beds,
 * the guests and the cat's lines come next.
 */

/** m out along the house's own way where she comes out of its room: past the porch, facing away from the house. */
const HOUSE_OUT = 3.3;

/** Where she came from (the hub's wicket or the first world's): its wicket home takes her back there. */
let cameFrom: string = WICKET.to;
const ARRIVAL = { x: SPAWN.x, z: SPAWN.z, facing: Math.atan2(PLOT.x - SPAWN.x, PLOT.z - SPAWN.z) };

/** The sky of the first world with no magic back and with all of it (src/worlds/fairy/sky.ts SKY_LOOK, its numbers). */
export const GLADE_SKY: SkyLook = { fog: ['#d9ecf7', '#f9e0f0'], fogNear: 70, fogFar: [130, 140], hemi: [1.25, 1.55], sun: [2.6, 3.0] };
const SKY_RADIUS = 400;

/** The shared lines of a conversation (the place has no chains: never said here, the frame of a world asks for them). */
const LINES: WorldLines = { partGiven: 'npc_next', allParts: 'go_next', partTitle: 'glade_title', partText: 'glade_title' };

const MUSIC: MusicParams = {
  scale: [261.6, 293.7, 329.6, 392, 440, 523.3, 587.3],
  chords: [[130.8, 196, 329.6], [110, 164.8, 261.6]],
};

/** Flat ground: round obstacles and the edge of the meadow keep a walker in; then the walls of what she built (./plot.ts). */
const colliders: { x: number; z: number; r: number }[] = [];
/** The walls of each plot (./plot.ts circles: kept up to date by the plot itself). */
let walls: readonly (readonly { x: number; z: number; r: number }[])[] = [];
export const ground: WorldGround = {
  height: (x, z) => (underFamilyRoom(x, z) ? 0 : heightAt(x, z)),
  resolve(p, radius) {
    if (inFamilyRoom(p.x, p.z)) { resolveInRoom(p, radius); return; }
    for (const c of [...colliders, ...walls.flat()]) {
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
};

/** The first world's sky with all its magic (src/worlds/fairy/magic.ts at 1): its glow, haze and light, warmer and brighter. */
function buildGladeSky(scene: THREE.Scene) {
  const sky = skyDome(scene, GLADE_SKY, SKY_RADIUS);
  (sky.sky.material as THREE.ShaderMaterial).uniforms.uGlow.value = 1;
  sky.fog.color.set(GLADE_SKY.fog[1]); sky.fog.far = GLADE_SKY.fogFar[1];
  sky.hemi.intensity = GLADE_SKY.hemi[1]; sky.sun.intensity = GLADE_SKY.sun[1];
  return sky;
}
type GladeSky = ReturnType<typeof buildGladeSky>;

/** Kept clear of the look's tall things: what ./layout.ts keeps, and Вушко's places and burdocks (./vushko-rules.ts). */
const keptHere = (x: number, z: number, m = 0) => kept(x, z, m) || nearVushko(x, z, m);

/** The meadow and its look join the scene (./look.ts), the grass, the motes, the clouds (one pack); the bird's model. */
async function loadGlade(scene: THREE.Scene, save: Save, touch: boolean) {
  // the ground of both plots (./layout.ts PLOTS: the second right behind the first) - one plane, one draw call
  const span = PLOT.z + PLOT.d / 2 - (PLOT_NORTH.z - PLOT_NORTH.d / 2);
  const plot = new THREE.Mesh(new THREE.PlaneGeometry(PLOT.w, span), new THREE.MeshStandardMaterial({ color: '#9fd277', roughness: 1 }));
  plot.rotation.x = -Math.PI / 2; plot.position.set(PLOT.x, 0.005, PLOT.z + PLOT.d / 2 - span / 2); plot.receiveShadow = true;
  scene.add(groundMesh(), plot);
  const light = motes(scene, touch ? 120 : 180, 0);
  grassTufts(scene, touch ? 2200 : 3400, { ground: heightAt, radius: HILLS_FROM + 12, skip: (x, z) => keptHere(x, z, 0.6), range: 'one' });
  const drift = cloudPack(scene, { count: 12, radius: [50, 150], height: [36, 60], glowLevel: { base: 0.6, full: 0.6 } });
  // the pets found (PLAY-66, ./pets-here.ts): their worlds' models from the cache, or figures of our own
  // the pieces of the yard of the stash of decor (../../game/build/yard.ts): laid before the plots are made
  const loads = await Promise.all([buildLook(scene, keptHere, ground.block, touch ? 0.8 : 1), staticGeo('creatures/bird', 0.6), gladePetModels(foundPets(save)), loadYard(), loadParents()])
    .catch((e: unknown) => { loadFailed(e); return null; });
  if (!loads) return null;
  const [look, bird, pets, , parents] = loads;
  return { light, drift: drift.update, look, bird, pets, parents };
}
type GladeLoads = NonNullable<Awaited<ReturnType<typeof loadGlade>>>;

function buildGlade(g: Game, L: GladeLoads, sky: GladeSky, scope: WorldScope): BuiltWorld {
  const { scene, save, renderer, camera } = g;
  scope.own(() => { colliders.length = 0; });
  scope.own(() => { walls = []; });
  scope.own(worldClips(glade.id, CLIPS));
  setCast(voices);
  scope.own(() => setCast({ narrator: '', cast: {} }));
  const gear = createGear(g.heroRig, g.heroRig.gear, [], g.sparks, () => false);
  buildWicket(scene, WICKET.x, WICKET.z, 0, ground.block);
  // the corner of the summer indeed (./summer-look.ts): sunflowers, tomatoes and a basket of vegetables, one call
  if (summerThings()) buildGladeSummer(scene, heightAt, ground.block);
  buildFamilyHouse(scene, heightAt, ground.block);
  const wicket = new THREE.Vector3(WICKET.x, 0, WICKET.z);
  // the room of the family's house (./family-room.ts): in by its door, out by its own
  const familyRoom = createFamilyRoom(g, scope, { door: houseAt(HOUSE_SPOTS.door.x, HOUSE_SPOTS.door.z), out: { ...houseAt(HOUSE_SPOTS.door.x, HOUSE_OUT), facing: FAMILY_HOUSE.facing }, passed: WORLD_PICTURES.filter((id) => (save.worlds[id] as { final?: boolean } | undefined)?.final === true) });
  // the wicket to «Заповідник» (./layout.ts RESERVE_WICKET): only when the registry lists it, open once the sky is done
  const reserveOpen = () => (save.worlds.sky as { final?: boolean } | undefined)?.final === true;
  const toReserve = reserveWicketStands(knownWorlds().some((w) => w.id === RESERVE_WICKET.to), reserveOpen());
  if (toReserve) buildWicket(scene, RESERVE_WICKET.x, RESERVE_WICKET.z, Math.PI, ground.block);
  const reserveSpot = { pos: new THREE.Vector3(RESERVE_WICKET.x, 0, RESERVE_WICKET.z), r: 2.2, label: 'glade_to_reserve' as const, on: () => toReserve && reserveOpen(), run: () => { void travel(RESERVE_WICKET.to); } };
  // the plot (PLAY-64, PLAY-68): its building, its beds, the button «Будувати»
  // the guests (PLAY-68): the first crop of a plant brings its guest, fed with its crops
  // the cat's words of the place (VOICE-19), each once in the game at a quiet moment: hello on the first visit
  let lastGrid: Grid | null = null, lastNorth: Grid | null = null;
  // the second plot's own state (./layout.ts PLOT_NORTH; the customer's «Розширення», 2026-12-09): its building, edges,
  // beds, flowerbeds and feeders in `worlds.glade.north` - a game of an earlier version keeps the field as it is
  const gws = g.ws as unknown as Record<string, unknown>;
  if (!gws.north || typeof gws.north !== 'object' || Array.isArray(gws.north)) gws.north = {};
  const northWs = gws.north as Record<string, unknown>;
  // «this is your meadow, you may build» - not over what she has built already (the audit of 2026-12-22); then the third
  // wicket open (the sky's finale done), a whole world behind it: these two before every other word of the entry
  const bare = !gws.build && !northWs.build;
  const words = gladeWords(g, () => inFamilyRoom(g.hero.root.position.x, g.hero.root.position.z),
    [...(bare ? ['glade_hello_1' as const] : []), ...(toReserve ? ['glade_reserve_open' as const] : [])]);
  const ripeNow = () => [gws, northWs].some((f) => Object.values((f.beds ?? {}) as Record<string, BedState>).some((b) => b.steps >= 2));
  // the bed of «своё» by the first world's wicket moves onto the plot, with its rabbit (./early-move.ts): before the plot
  // and the guests are made, so they stand as they are
  if (moveSeedbed(save, g.ws as unknown as Record<string, unknown>)) { g.persist(); words.say('glade_bed_moved'); }
  if (bare) words.say('glade_hello_2');
  // the first set of dominoes is hers (src/game/gifts.ts payDominoStart): the cat says what to do with it, once
  if ((g.save.parts?.domino ?? 0) > 0) words.say('glade_domino_intro');
  // the heart over an animal she taps (./heart.ts): the guests', the pets'
  const heart = createHeart(scene, scope, camera);
  const visitors = createVisitors(g, scope, heightAt, {
    onArrived: (id) => words.say(`glade_guest_${id}`),
    onTapJoy: (id, at) => { heart.show(at); if (id === 'rabbit') vushkoNow.tapped(); },
    // the carrot Вушко asked for is thanked for each time, the first of any guest once in the game
    onFed: (id) => { if (id === 'rabbit' && vushkoNow.fed() && words.said('glade_fed')) g.speech.later('glade_fed', 4000); else words.say('glade_fed'); },
    onTreated: () => words.say('glade_fed'),
  });
  // Вушко (./vushko.ts): the rabbit a step nearer on each day of her visits, the book's rabbit
  const vushkoNow = createVushko(g, scope, visitors, (key) => words.say(key), heightAt, { heart, plots: () => (north ? [plot, north] : []) });
  // the flowerbeds grow by the days of her visits, the pets of the worlds live by the sides (PLAY-66)
  const flowerbeds = createFlowerbeds(scene, scope, g.ws as unknown as Record<string, unknown>, { x: PLOT.x, y: 0, z: PLOT.z }, PLOT_SIZE, () => g.persist());
  const flowerbedsNorth = createFlowerbeds(scene, scope, northWs, { x: PLOT_NORTH.x, y: 0, z: PLOT_NORTH.z }, PLOT_SIZE, () => g.persist());
  // her wardrobe (./closet.ts): «Переодягтися» at one on either plot; what she earned comes into it
  const closet = createCloset(g, words, () => [...plot.closets(), ...(north?.closets() ?? [])]);
  const placed = (kind: string, roofs: boolean) => {
      closet.placed(kind);
      words.say('glade_first_piece');
      if (([...WORLD_SHAPES, ...DECOR_SHAPES] as readonly string[]).includes(kind.split('_')[0])) words.say('glade_world_piece');
      if (kind === 'door') words.say('glade_door');
      if (roofs) words.say('glade_roof');
      if (kind === 'bed') { words.say('glade_first_bed'); words.say('glade_tomorrow'); }
  };
  const common = {
    onPick: (plant: Plant, first: boolean) => { if (first) words.say('glade_first_crop'); visitors.picked(plant, first); closet.tell(); },
    onPlaced: placed,
    // «came up, more tomorrow» and «ripe» at once contradict each other: with a bed ripe only that is said; gathered before
    // its turn comes, it is not said at all
    onGrown: (most: number) => { if (most >= 2) words.say('glade_ripe', undefined, ripeNow); else if (most >= 1) words.say('glade_sprout'); },
    onQuickRipe: () => words.say('glade_ripe', undefined, ripeNow),
  };
  // «Скільки впаде?» at the first domino of a chain of either plot (./guess.ts)
  const guess = createGuess(g, scope, () => (north ? [plot, north] : []));
  // «Ланцюжок доміно»: the cat's word at the end of a chain - how her guess came out, else a new record, else when every
  // domino of the plot is down (each time: a toy played again and again; said at a quiet moment, dropped if none comes soon)
  const chainDown = (at: GladePlot) => (n: number, record: boolean, all: boolean) => {
    const word = guess.ended(at, n) ?? (record ? 'glade_domino_record' : all ? 'glade_domino_all' : null);
    if (word) g.speech.later(word, 500, { life: 6000 });
  };
  // the two plots: a beautiful piece given is put once, on either (`elsewhere`)
  let north: ReturnType<typeof createPlot> | null = null;
  const plot: GladePlot = createPlot(g, scope, {
    ...common, onChain: (...a) => chainDown(plot)(...a), onGrid: (grid) => { flowerbeds.sync(grid); lastGrid = grid; }, onNextDay: () => flowerbeds.levers.nextDay(),
  }, { field: gws, at: PLOT, elsewhere: (k) => north?.standing(k) ?? 0 });
  north = createPlot(g, scope, {
    ...common, onChain: (...a) => chainDown(north!)(...a), onGrid: (grid) => { flowerbedsNorth.sync(grid); lastNorth = grid; }, onNextDay: () => flowerbedsNorth.levers.nextDay(),
  }, { field: northWs, at: PLOT_NORTH, elsewhere: (k) => plot.standing(k) });
  const plotNorth = north;
  // one «Будувати» at a time: each plot's only while she is nearer its middle than the other's
  const nearer = (a: { x: number; z: number }, b: { x: number; z: number }) => {
    const h = g.hero.root.position;
    return Math.hypot(h.x - a.x, h.z - a.z) <= Math.hypot(h.x - b.x, h.z - b.z);
  };
  const buildSpots = [
    { ...plot.spot, on: () => plot.spot.on() && nearer(PLOT, PLOT_NORTH) },
    { ...plotNorth.spot, on: () => plotNorth.spot.on() && !nearer(PLOT, PLOT_NORTH) },
  ];
  // the kitchen (./kitchen.ts): a treat cooked at a table of the plot, a guest or a pet treated with it
  const kitchen = createKitchen(g, scope, () => [...plot.tables(), ...plotNorth.tables()]);
  // what she earned away from home comes into the wardrobe, the cat tells of it (./closet.ts)
  closet.tell();
  flowerbeds.visit(); flowerbedsNorth.visit();
  const pets = createGladePets(g, scope, L.pets, heightAt, (at) => heart.show(at));
  // the babies saved in «Заповідник» (PLAY-69, ./babies.ts): at their places, three in each pen of a plot
  const babies = createGladeBabies(g, scope, heightAt);
  // the worlds' own crops feed the worlds' pets living here (the customer's «а - кормим питомцев миров», 2026-12-07)
  const petFeed = createPetFeed(g, scope, pets, heightAt, { onFed: () => words.say('glade_pet_fed'), onTreated: () => words.say('glade_pet_fed') });
  // the little houses of the plot (./houses.ts): a guest or a pet whose plant's crop is by one lives at its door; the
  // cat's word with the first who settles. Weighed again each second (the plot, the beds, the store change by her hand).
  let lodged: Record<string, { x: number; z: number; facing: number }> = {}, lodgeT = 1;
  const lodgeNow = () => {
    if (!lastGrid) return;
    babies.pens([...pensOf(lastGrid), ...(lastNorth ? pensOf(lastNorth, PLOT_NORTH) : [])]);
    const lodgers: Lodger[] = [
      // Вушко takes no house before his own burrow (his steps, ./vushko.ts): till then he sits at his step's place
      ...visitors.ids().filter((id) => id !== 'rabbit' || (vushkoNow.levers.state().step ?? 4) === 4).map((id) => ({ id, plant: PLANT_OF[id] ?? null, home: HOMES[id] })),
      ...pets.levers.list().map((p) => ({ id: p.id, plant: plantOfPet(p.id), home: homeOf(p.id) })),
    ];
    const houses = [...housesOf(lastGrid), ...(lastNorth ? housesOf(lastNorth, PLOT_NORTH) : [])];
    const bedsAt = (h: { at?: unknown }) => ((h.at ? northWs.beds : gws.beds) ?? {}) as Record<string, BedState>;
    const by = lodge(lodgers, houses, bedsAt, cropsOf(gws));
    lodged = Object.fromEntries(Object.entries(by).map(([id, h]) => [id, doorOf(h)]));
    for (const id of visitors.ids()) visitors.house(id, lodged[id] ?? null);
    for (const p of pets.levers.list()) pets.house(p.id, lodged[p.id] ?? null);
    if (Object.keys(lodged).length) words.say('glade_house_found');
  };
  // the feeders of the plot (./feeders.ts): «Насипати» fills one from the store; those whose plant is in it come by themselves
  const guestIds = new Set<string>();
  const feederHost = {
    g,
    animals: () => {
      guestIds.clear();
      const gs = visitors.levers.list().filter((v) => visitors.idle().includes(v.id)).map((v) => { guestIds.add(v.id); return { id: v.id as string, plant: PLANT_OF[v.id] ?? null, at: { x: v.at[0], z: v.at[1] } }; });
      return [...gs, ...pets.levers.list().map((p) => ({ id: p.id, plant: plantOfPet(p.id), at: { x: p.at[0], z: p.at[1] } }))];
    },
    visit: (id: string, at: { x: number; z: number }, eaten: () => boolean) => (guestIds.has(id) ? visitors.visit(id, at, eaten) : pets.visit(id, at, eaten)),
  };
  const feeders = createFeeders({ ...feederHost, grid: () => lastGrid });
  const feedersNorth = createFeeders({ ...feederHost, grid: () => lastNorth, field: northWs, at: PLOT_NORTH });
  // the tasks of her plot (src/game/glade-plot.ts): their right answer changes the glade while she is here
  const garden = createGardenPlace(g, plot, visitors, pets, petFeed, vushkoNow.asks);
  setPlot(g, garden.place);
  scope.own(() => setPlot(g, null));
  // a pet of a world come to live here (PLAY-66, ./pets-here.ts): the cat's word once in the game - with the first of them
  // she finds here (those found and not walking after her, ./pet-homes.ts residents)
  if (residents(foundPets(g.save), g.pets?.follower ? (g.save.pet ?? null) : null).length) words.say('glade_pet');
  walls = [plot.circles, plotNorth.circles];
  // mum and dad at home (./family.ts): a tap on one of them, no button
  const family = createFamily(g, L.parents, { scope, room: familyRoom, height: heightAt, go: (world) => { void travel(world); } });
  familyMet = family.met;
  let parentsSaid = false;
  void family.met().then(() => { parentsSaid = true; });
  const roomDoor = new THREE.Vector3(DOOR_SPOT.x, FAMILY_ROOM.y, DOOR_SPOT.z);
  // the creatures of no task, the first world's (../../game/meadow/creatures.ts): fairies at the drifts, birds on the
  // crowns round her; no pond here, so no fish - after the look, so the trees are there
  const creatures = createCreatures(g, { bird: L.bird }, { ground: heightAt, flowers: L.look.fairySpots, perches: treeTops(scene, SPAWN, 7) });
  // butterflies over the meadow, as over the first world's with its magic back; travel takes them all away (../../game/travel.ts)
  const palette = ['#ffd1ec', '#fff2a8', '#bfe8ff', '#e2ccff', '#ffffff'];
  for (let i = 0; i < 10; i++) {
    const a = i * 2.1 + 0.7, r = 7 + ((i * 23) % 13);
    g.flies.add(Math.cos(a) * r, Math.sin(a) * r, 2.5, palette[i % palette.length]);
  }

  return {
    frame: {
      spots: [...familyRoom.spots, ...buildSpots, plot.plantSpot, plotNorth.plantSpot, plot.pickSpot, plotNorth.pickSpot, plot.pushSpot, plotNorth.pushSpot, ...visitors.spots, ...vushkoNow.spots, petFeed.spot, petFeed.treatSpot, kitchen.spot, closet.spot, feeders.spot, feedersNorth.spot, reserveSpot, { pos: wicket, r: 2.2, get label() { return cameFrom === WICKET.to && wicketToTree(save) ? 'glade_to_tree' as const : 'glade_home' as const; }, on: () => true, run: () => { void travel(cameFrom); } }],
      tap: (screenDist) => family.tap(screenDist) || pets.tap(screenDist) || visitors.tap(screenDist) || babies.tap(screenDist) || creatures.tap(screenDist),
      afterMove: (time, grounded) => gear.update(time, grounded),
      update: (dt) => { L.drift(dt); creatures.update(dt); plot.update(dt); plotNorth.update(dt); guess.update(); visitors.update(dt); pets.update(dt); babies.update(dt); petFeed.update(dt); feeders.update(dt); feedersNorth.update(dt); kitchen.update(); family.update(dt); familyRoom.update(); words.update(dt); lodgeT += dt; if (lodgeT >= 1) { lodgeT = 0; lodgeNow(); } },
      // the first morning of the game: the road goes on to the Tree, so the sparks lead to the wicket (the audit of
      // 2026-12-15); other days she plays at home, nothing leads her
      // (in the room to its door, once mum and dad have had their say)
      goal: () => (!firstMorning(g.save) ? null : !inFamilyRoom(g.hero.root.position.x, g.hero.root.position.z) ? wicket : parentsSaid ? roomDoor : null),
      // the nudge after a stand-still (src/game/idle-lead.ts): only the first morning's road; another day nothing breaks her play
      nudge: () => (firstMorning(g.save) ? 'go_next' : null),
      // the heart and Вушко's tracks go on while a line is said too (`update` waits then)
      animate: (dt, time) => { g.flies.update(time); heart.update(dt); vushkoNow.update(dt); },
      focusDist: () => 6.5,
      beforeRender: (hp) => {
        sky.sun.position.copy(hp).add(sky.sunOffset); sky.sun.target.position.copy(hp);
        L.light.uCenter.value.copy(hp);
        L.light.uScale.value = renderer.domElement.height / (2 * Math.tan((camera.fov * Math.PI) / 360));
      },
    },
    debug: { npcs: [], more: { parents: L.parents, family: family.levers, familyRoom: { supper: (on: boolean) => familyRoom.supper(on) }, plot: PLOT, build: plot.levers, buildNorth: plotNorth.levers, plotNorth: PLOT_NORTH, harvest: plot.harvest, harvestNorth: plotNorth.harvest, domino: plot.domino, dominoNorth: plotNorth.domino, guess: guess.state, closet: closet.levers, kitchen: { ...kitchen.levers, quick: () => plot.quick(), tables: () => plot.tables().map((t) => [t.x, t.y, t.z]) }, guests: visitors.levers, vushko: vushkoNow.levers, heart: heart.levers, gladePets: pets.levers, gladeBabies: babies.levers, reserveWicket: { x: RESERVE_WICKET.x, z: RESERVE_WICKET.z, to: RESERVE_WICKET.to, built: toReserve, open: () => toReserve && reserveOpen() }, petFeed: petFeed.levers, feeders: feeders.levers, feedersNorth: feedersNorth.levers, gates: plot.gates, gatesNorth: plotNorth.gates, houses: { state: () => ({ ...lodged }), now: () => { lodgeNow(); return { ...lodged }; } }, garden: garden.levers, flowers: flowerbeds.levers, creatures: creatures.herd.all, trees: L.look.trees.length }, talk: () => {}, cheatWorld: () => '' },
    book: { parts: () => [], stats: () => [{ icon: '⭐', label: 'col_stars', value: String(save.stars) }] },
    lines: LINES,
    hud: () => '',
    hudIcon: '🌱',
    gear,
  };
}

/** The family of the glade built last has had its say (`WorldDef.greeted`). */
let familyMet: () => Promise<void> = () => Promise.resolve();
/** «Моя галявина»: listed in src/worlds/index.ts, downloaded first after the first world. */
export const glade: WorldDef<GladeLoads, GladeSky> = {
  id: 'glade',
  place: true,
  spawn: SPAWN,
  // back from «Заповідник»: in front of its wicket, and the wicket home still leads where she came from before it
  arrive: (from) => { if (from === RESERVE_WICKET.to) return FROM_RESERVE; cameFrom = from === 'fairy' ? 'fairy' : WICKET.to; return ARRIVAL; },
  ground,
  characters: [],
  // in her family's room mum and dad meet her (./family.ts)
  indoors: inFamilyRoom,
  greeted: () => familyMet(),
  strings,
  music: MUSIC,
  sky: buildGladeSky,
  load: loadGlade,
  build: buildGlade,
};
