import { enterSeason, season, type Season } from './season';
import { chosenFor, forgetChoice } from './amulet';
import { wearPlaceSeason } from './wardrobe';
import { loadingGuard } from '../core/crash-guard';
import { warm } from '../core/warm';
import type * as THREE from 'three';
import { release, resetProgress, setProgressHandler, withScope } from '../core/assets';
import { beginTask, clearLater, endTask, setMusic } from '../core/audio';
import type { Save } from '../core/save';
import type { WorldCache } from '../core/worldcache';
import { wearSaved } from '../ui/shop';
import { addStrings } from '../ui/strings';
import { bubble, el, hideAnswers, setAct, showNotice } from '../ui/ui';
import type { Game, WorldEntry } from './context';
import { flyoverOf, markToured, setTour, type WorldTour } from './flyover';
import type { Gate } from './gate';
import type { Gear } from './gear';
import { openPets } from './pets';
import type { WorldFrame } from './loop';
import { createWorldScope, type WorldScope } from './scope';
import { transition } from './transition';
import type { BookInfo, BuiltWorld, WorldDef, WorldMeta, WorldSky } from './world';
import { playProloguePart, type ProloguePart } from './prologue';

/** The parts of the prologue on her way, by the change of world (`from>to`), and the world of the part of the Tree. */
const PART_ON_WAY: Record<string, ProloguePart> = { 'glade>hub': 'bridge', 'hub>fairy': 'arch' };
const TREE_PART_WORLD = 'hub';

/**
 * The change of world without reloading the page (TECH-15, TECH-09): `travel(<id of a world>)`.
 *
 * What stays and what changes. The heroine, the cat, the sparks, the butterflies' flock, the camera, the interface and
 * `g` itself are made once and are the same objects in every world. Of a world there is: its scope (src/game/scope.ts:
 * what it put into the scene and subscribed to), its models (src/core/assets.ts, recorded under its id), its part of
 * `g` (`GameWorld`: its ground, its progress in the save - swapped whole by `g.enter`), its parts of the frame
 * (`loop.setWorld`), its book and the heroine's items as it dressed her (`worldView`), its music, its sun for the
 * quality tier and its part of window.__game.
 *
 * The order of one change (`go`):
 *  0. the gate of the world (src/game/gate.ts) is asked, with the frame open and the heroine standing: a world that is
 *     not downloaded, without network, is refused right there - the frame never closes, the gate has had the cat say
 *     why, the controls come back and the game goes on in the world played;
 *  1. the controls are taken, a task that is open is closed by its own button, the world played is left (`g.leave`:
 *     a scene of it that still runs can no longer take the controls or give them back), the counters and the stick hide;
 *  2. the frame closes (src/game/transition.ts) - the rest happens behind it, between two frames;
 *  3. the voice and the music fall silent and stay so, the game is saved;
 *  4. the world left is taken out: its scope is disposed, THEN its models are released, the heroine's items get back
 *     what the world changed of them, the flock is emptied, the tour is forgotten;
 *  5. a world the gate lets in "from the network" is first downloaded in full into the cache of worlds
 *     (src/core/worldcache.ts `download`) under the loading ring: what the page asks for while a world is played is
 *     not all of it (a clip of a line not said, a picture of a scene not shown), and a world left "partial" would be
 *     refused next time without network. Then the new world is opened under the ring: its scope, its sky, its load
 *     (the ring follows it), then `g.enter` and its build. If the download does not make the world ready, or any of
 *     the opening fails, what it left is taken out the same way and the world left is opened again - its files are in
 *     the browser's cache - so the game is never without a world;
 *  6. the built world is handed to whoever shows it, one frame of it is drawn behind the closed frame (its shaders
 *     compile there), the frame opens, the controls come back, and the entry into the world goes on as after "play"
 *     (src/game/start.ts `enterWorld`: the tour of a world not visited yet, then the cat's line) - or, when the
 *     download did not make the world ready, the cat says that the network is needed (`refuse`). A download that
 *     ended 'changed' (the site was updated under the page: a file of its list is gone) does not come back at all:
 *     the world asked for is saved as the one where she stopped and the page reloads into the new version
 *     (`renew`), once per build - a second time it is refused as without network.
 *
 * The first world of a session is opened and built through the same two functions (`openWorld`, `begin`) by src/main.ts.
 */

/** A world being opened: its scope, its sky, and its load and its build bound to them. */
export interface Opening {
  readonly world: WorldDef;
  readonly scope: WorldScope;
  readonly sky: WorldSky;
  /** The world's own load; its models are recorded as the world's (`withScope`), so `release` frees them. Null = failed for good. */
  load(save: Save, touch: boolean): Promise<unknown>;
  build(g: Game, loads: unknown): BuiltWorld;
}

/**
 * Opens a world: its scope is made first, so the sky, the sun and the fog are the world's too (what is in the scene
 * at that moment is the game's - the heroine, the cat and the parts of the loop, once they exist).
 */
export function openWorld(world: WorldDef, scene: THREE.Scene, chosen?: Season | null): Opening {
  const scope = createWorldScope(scene);
  let sky: WorldSky;
  // A sky that broke half-made leaves nothing behind: nobody else holds this scope yet.
  try { sky = world.sky(scene, scope); } catch (e) { scope.dispose(); throw e; }
  return {
    world, scope, sky,
    // the season of the world is taken as it is entered (WORLD-31, ./season.ts): its load builds its look in it - the
    // one chosen at its arch with the amulet (./amulet.ts), once; she puts on her season things of it (./wardrobe.ts) -
    // on the first launch the game binds them later and puts them on then (src/main.ts)
    load: (save, touch) => {
      // (`chosen` given: the place built again where she is, `again` below - the season it was chosen in kept)
      void wearPlaceSeason(enterSeason(world.id, save, new Date(), chosen !== undefined ? chosen : chosenFor(world.id))); forgetChoice();
      // with the pet chosen in the book, from its own world's files if it is of another one (./pets.ts)
      return withScope(world.id, async () => (await Promise.all([world.load(scene, save, touch, scope), openPets(world.id, save, scope)]))[0]);
    },
    build: (g, L) => world.build(g, L, sky, scope),
  };
}

/**
 * The book and the heroine's items as the menus hold them (src/game/start.ts hands them to the book and to the shop
 * once, for the session): they answer for the world played at the moment of the question.
 */
export function worldView(now: () => BuiltWorld): { book: BookInfo; gear: Gear } {
  return {
    book: { parts: () => now().book.parts(), stats: () => now().book.stats() },
    gear: {
      set: (slot, id) => now().gear.set(slot, id), get: (slot) => now().gear.get(slot), tint: (color) => now().gear.tint(color),
      get color() { return now().gear.color; }, get parts() { return now().gear.parts; },
      update: (time, grounded) => now().gear.update(time, grounded),
    },
  };
}

/**
 * The heroine's items hang under her bones for the whole session (the shared load), but a world dresses her: its gear
 * (src/game/gear.ts) gives some of them materials of its own and shows what is worn. Call it before a world is built;
 * the function it returns puts the items back as they were - the materials they had (the world's copies are freed),
 * every item hidden - so the next world dresses the same heroine, not the one the last world left.
 */
export function keepHeroItems(g: Game): () => void {
  const parts = Object.values(g.heroRig.gear);
  const had: { mesh: THREE.Mesh; material: THREE.Material | THREE.Material[] }[] = [];
  for (const p of parts) p.object.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh) had.push({ mesh: m, material: m.material }); });
  return () => {
    for (const { mesh, material } of had) {
      if (mesh.material === material) continue;
      for (const m of [mesh.material].flat()) m.dispose();
      mesh.material = material;
    }
    for (const p of parts) p.object.visible = false;
  };
}

/** The frame between two worlds: nothing of a world moves, nothing can be walked up to. */
export const NO_WORLD: WorldFrame = {
  spots: [], tap: () => false, afterMove: () => {}, update: () => {}, goal: () => null, animate: () => {}, focusDist: () => 6.5, beforeRender: () => {},
};

/**
 * No tour: what the world left handed in (src/game/flyover.ts keeps one tour per game) is replaced by one that counts
 * as flown - a world without a tour of its own must not fly the path of the world before it.
 */
const NO_TOUR: WorldTour = { path: { points: [], seconds: 0, line: 'go_next' }, visited: () => true, mark: () => {} };

/** The part of the loading ring the download of a world takes; the load of the world from the cache fills the rest. */
export const DOWNLOAD_SHARE = 0.8;

/** What the change of world needs of the game (src/main.ts wires it). */
export interface TravelHost {
  g: Game; scene: THREE.Scene; save: Save; touch: boolean;
  /** The worlds of the registry (src/worlds/index.ts): the shared code is handed them, it imports no world. A world's code is loaded as she enters it (`WorldMeta.code`). */
  worlds: readonly WorldMeta[];
  /** What the game is told of a world (`WorldEntry`): the same function makes it for the first world. */
  entryOf(world: WorldDef): WorldEntry;
  /** The world's parts of the frame from the next frame on (the loop). */
  setFrame(frame: WorldFrame): void;
  /** The world built behind the closed frame goes to whoever shows it: its sun to the quality tier, its part of window.__game. */
  show(built: BuiltWorld, sky: WorldSky): void;
  /** Settles once the next frame of the game has been drawn (the loop). */
  drawn(): Promise<void>;
  /** The entry into the world once its frame is open (src/game/start.ts `enterWorld`, 'travel': no meeting); `first` - she has not been in it yet. */
  welcome(first: boolean): Promise<void>;
  /**
   * She is in the world `id` asked for, its frame open (called before `welcome`): the game starts the download of the
   * next world from there (TECH-09). Not called when the change did not happen.
   */
  arrived(id: string): void;
  /** The gate of the worlds (src/game/gate.ts): asked for every change, before anything of it is done. */
  gate: Gate;
  /** The cache of the worlds (src/core/worldcache.ts): a world let in "from the network" is downloaded through it in full. */
  cache: Pick<WorldCache, 'download' | 'state'>;
  /** What a world that could not be had after all does - the same as a refusal of the gate: the cat's line. */
  refuse(): void;
  /**
   * The site holds another version than this page (the download ended 'changed': a file of this page's list is gone
   * or other): the page takes the new version and reloads (src/core/update.ts `renew`). True - it does, the change of
   * world goes no further; false - it already did once for this build, the world is refused as without network.
   */
  renew(): boolean;
}

export interface Travel {
  /** The id of the world played (while a change is on: of the world that is being left, until the new one is built). */
  readonly world: string;
  /** A change of world is on: from the call of `go` until the frame is open again. */
  readonly active: boolean;
  /** What the world played built; null while there is none (between two worlds). */
  readonly built: BuiltWorld | null;
  /** Builds the first world of the session, opened and loaded by src/main.ts: the way every world travelled to is built. */
  begin(first: Opening, loads: unknown): BuiltWorld;
  /**
   * Changes the world. Settles when the frame is open again and the heroine can walk: true - in the world asked for,
   * false - not (the gate refused it and the frame never closed; its download or its load failed and the game is back
   * in the world before; a change is already on; it is the world played). An id the registry does not know is an error.
   */
  go(id: string): Promise<boolean>;
  /** Builds the place played anew where she stands, in the season it shows now (see `again` in createTravel). */
  again(): Promise<boolean>;
}

/** A world that is played: what opened it, what it built, and what gives the heroine's items back. */
interface Played { opening: Opening; built: BuiltWorld; undo: () => void }

let installed: Travel | null = null;

/**
 * Changes the world played to the world `id` (see `Travel.go`). For a world's own code - a portal is a spot whose
 * `run` calls it. Does nothing (false) before the game has made its travel.
 */
export function travel(id: string): Promise<boolean> {
  return installed ? installed.go(id) : Promise.resolve(false);
}
/** Builds the place played anew where she stands (see `Travel.again`); false before the game has made its travel. */
export function travelAgain(): Promise<boolean> {
  return installed ? installed.again() : Promise.resolve(false);
}
/** A change of world (or a build anew) is on. */
export const travelling = (): boolean => installed?.active ?? false;

export function createTravel(host: TravelHost): Travel {
  const { g, scene, save, touch } = host;
  let current: Played | null = null;
  let worldId = '';
  let active = false;

  function build(opening: Opening, loads: unknown): Played {
    const undo = keepHeroItems(g);
    try { return { opening, built: opening.build(g, loads), undo }; } catch (e) { undo(); throw e; }
  }

  /** Takes a world out: its scope first (what it undoes itself, then the scene), THEN its models, then what it left on the game's own. */
  function close(opening: Opening, undo: () => void) {
    // The pets leave the scene with the world, behind the closed frame: one shown later than the world's build joined
    // the scene outside shared(), and the scope would free the model every world shares.
    g.pets.dispose();
    g.mystery.dispose();
    g.easel.dispose();
    g.collect.dispose();
    try { opening.scope.dispose(); } catch (e) { console.error(`the world "${opening.world.id}" did not undo everything of its own:`, e); }
    release(opening.world.id);
    undo();
    g.flies.truncate(g.flies.flies.length);
    setTour(g, NO_TOUR);
  }

  /** Opens and builds `world` behind the closed frame. Null = it could not be: nothing of it is left in the scene or in the loader. */
  async function open(world: WorldDef, from: string | null, chosen?: Season | null): Promise<Played | null> {
    let opening: Opening | null = null, entered = false;
    try {
      resetProgress();
      const o = opening = openWorld(world, scene, chosen);
      const loads = await o.load(save, touch);
      if (loads !== null) {
        // The game's part of the world, then the world itself. What a watcher of the change (g.onWorld) adds to the
        // scene on "enter" is the game's, as what createGame adds is.
        o.scope.shared(() => g.enter(host.entryOf(world), from));
        entered = true;
        return build(o, loads);
      }
    } catch (e) {
      console.error(`the world "${world.id}" could not be opened:`, e);
    }
    if (entered) g.leave();
    if (opening) close(opening, () => {});
    return null;
  }

  /** A task that is open is closed by its own close button, the way the child closes it (PLAY-02); the tour ends where it is. */
  function endScenes() {
    const shown = (id: string) => { const e = document.getElementById(id); return e && !e.classList.contains('hidden') ? e : null; };
    if (shown('task')) document.getElementById('taskClose')?.click();
    shown('answersClose')?.click();
    flyoverOf(g)?.skip();
  }

  /** The counters, the stick and the jump button lie over the canvas: they would stay on the screen over the closed frame. */
  const hideControls = () => { for (const e of [el.hud, el.joy, el.btnJump, el.btnBoost, el.btnDown].filter(Boolean)) e.classList.add('hidden'); };

  /**
   * Whatever a scene of the world left had on the screen, in the air or in its hold is cleared: that scene will not do
   * it (a wait of the world's scope never settles once the scope is disposed, and its stage no longer gives the
   * controls back). The controls stay taken: `go` gives them back once the frame is open.
   */
  function quiet() {
    endScenes();
    endTask();                                   // the planner out of the task mode, the line that sounds cut
    g.speech.caption(null);
    hideAnswers(); setAct(null);
    document.getElementById('task')?.classList.add('hidden');
    el.fanfare.classList.add('hidden');
    hideControls();
    g.busy = true; g.auto = null; g.cam.focus = null; g.camOverride = null; g.camPitchMin = null; g.finale = 0;
    g.hero.play('Idle'); g.cat.play('Idle');
  }

  /** Where the heroine is on the screen, in parts of it from the top left corner: the iris closes and opens on her. */
  function heroOnScreen() {
    const v = g.hero.root.position.clone();
    v.y += 1;
    v.project(g.camera);
    return { x: v.x * 0.5 + 0.5, y: -v.y * 0.5 + 0.5 };
  }

  /**
   * Downloads the world `id` in full into the cache of worlds, the loading ring following the files that came (up to
   * DOWNLOAD_SHARE of it). True when the world is ready; a failure of the network or of the storage is false.
   */
  async function download(id: string): Promise<boolean> {
    let over = false;
    const going = host.cache.download(id).then((d) => d.status === 'ready' || d.status === 'core', () => false);
    void going.then(() => { over = true; });
    while (!over) {
      const s = host.cache.state();
      if (s?.world === id && s.total > 0) transition.setProgress(DOWNLOAD_SHARE * s.done / s.total);
      await Promise.race([host.drawn(), going]);
    }
    const ready = await going;
    if (ready) transition.setProgress(DOWNLOAD_SHARE);
    return ready;
  }

  async function go(id: string): Promise<boolean> {
    const next = host.worlds.find((w) => w.id === id);
    if (!next) throw new Error(`travel: no world "${id}" in the registry (src/worlds/index.ts)`);
    const was = current;
    if (active || !was || was.opening.world.id === id) return false;
    active = true;
    // a part of the prologue on her way (a new game that started at home, ./prologue.ts): the bridge as she leaves
    // her glade for the Tree, the arch as she steps from the Tree into the first world - before the gate, the game free
    const part = PART_ON_WAY[`${was.opening.world.id}>${id}`];
    if (part) await playProloguePart(g, part);

    // ---- 0. the gate: the heroine stands while it is asked (no step away from the portal, at most the time limit of
    // its probe of the network); refused, nothing of the change is done - the frame stays open, she walks again ----
    const free = !g.busy;
    g.busy = true;
    const gate = await host.gate.canEnter(id);
    if (!gate.enter) { if (free) g.busy = false; active = false; return false; }

    // ---- 1. the controls are taken, the scenes of the world end, the world is left ----
    g.busy = true; g.auto = null; setAct(null);
    endScenes();
    g.leave();
    hideControls();
    // ---- 2. the frame closes on the heroine ----
    transition.start({ center: heroOnScreen() });
    await transition.whenClosed();

    // ---- 3. behind the closed frame: silence, and the game is saved ----
    quiet();
    beginTask();                                 // until the frame opens no hint and no line of a story starts
    clearLater();                                // a word of the world left that still waited is never said in the next one
    setMusic(null);
    g.persist();
    // ---- 4. the world left is taken out ----
    current = null;
    host.setFrame(NO_WORLD);
    close(was.opening, was.undo);
    transition.hideWorld(true);                  // the scene unseen and not drawn until the new world is built (./transition.ts)
    // ---- 5. the new world under the loading ring (downloaded first when it comes from the network); if it cannot
    // be had or opened, the world left again ----
    loadingGuard.mark(id, save.tier ?? 2);           // its build marked until it has been played a while (src/core/crash-guard.ts)
    const first = save.worlds[id]?.pos == null;
    const fetched = gate.from === 'network' ? await download(id) : true;
    if (!fetched && host.cache.state()?.world === id && host.cache.state()?.error === 'changed') {
      // The site was updated under this page: its world is not to be had by this version. The game is saved with the
      // world asked for as the one where she stopped, and the page reloads into the new version, which opens it -
      // the frame stays closed till then. Refused instead when the page already did that once for this build.
      const before = save.lastWorld;
      save.lastWorld = id;
      g.persist();
      if (host.renew()) return false;
      save.lastWorld = before;
      g.persist();
    }
    const base = gate.from === 'network' ? DOWNLOAD_SHARE : 0;
    setProgressHandler((f) => transition.setProgress(base + (1 - base) * f));
    // The world's code (a next world's chunk, from the cache of worlds or the network), and its texts with it: not had,
    // the world left again, as a world that could not be opened.
    const def = fetched ? await next.code().catch((e: unknown) => { console.error(`the world "${id}" could not be loaded:`, e); return null; }) : null;
    if (def) addStrings(def.strings, false);
    // She comes from the world left: the new one may say where she appears (WorldDef.arrive); back in the world left,
    // she stands where she was.
    let now = def ? await open(def, was.opening.world.id) : null;
    const arrived = now !== null;
    if (!now) now = await open(was.opening.world, null);
    if (!now) {
      // Neither world could be opened (no network and nothing in the cache): the game says so, with "try again".
      endTask();
      active = false;
      transition.hideWorld(false);
      loadingGuard.clear();                      // nothing was built: no fall to remember
      el.start.classList.remove('hidden');
      showNotice('load_failed', () => location.reload());
      return false;
    }
    // ---- 6. the built world is shown, the frame opens ----
    await reveal(now);
    if (!fetched) {
      // Back in the world before: the world could not be downloaded - as without network, the cat says so.
      host.refuse();
    } else if (!arrived) {
      // Back in the world before. The world's load has said why on the start screen, which the game covers: the
      // same text goes to the bubble (text only, it is for the grown-ups), and the start screen gets its panel back.
      el.notice.classList.add('hidden'); el.setup.classList.remove('hidden');
      bubble('load_failed', 8000);
    } else {
      // The world asked for: it is where she stopped (src/core/save.ts `lastWorld`), and the next world is downloaded.
      save.lastWorld = id;
      g.persist();
      host.arrived(id);
      // the part of the Tree first (./prologue.ts), as she first comes to it: then the world's own entry
      // and its tour no more (./flyover.ts markToured): the frames have shown the Tree, the cat's sparkles lead on
      if (g.started()) void (async () => { if (id === TREE_PART_WORLD && await playProloguePart(g, 'tree')) markToured(g); await host.welcome(first); })();
    }
    return arrived;
  }

  /** Step 6 of a change: the built world is shown behind the closed frame, the frame opens, the heroine walks again. */
  async function reveal(now: Played) {
    current = now; worldId = now.opening.world.id;
    wearSaved(save, now.built.gear);
    host.show(now.built, now.opening.sky);
    host.setFrame(now.built.frame);
    g.refreshHud();
    transition.hideWorld(false);                 // the built world is drawn again, still behind the closed frame
    warm.pending = true;                         // that frame warms the world up: what it shows later drawn once (src/core/warm.ts)
    await host.drawn();                          // one frame of the new world behind the closed frame
    quiet();                                     // what a scene of the world left started meanwhile; the planner is free again
    const at = heroOnScreen();
    transition.setCenter(at.x, at.y);
    transition.ready();
    // The frame stays closed while the loading ring fades out; the music and the interface come back as it starts to
    // open: the counters once the game is started, the stick always (the frame itself shows the jump and the action
    // button when the heroine can move).
    while (transition.phase === 'hold') await host.drawn();
    setMusic(now.opening.world.music ?? null);
    el.hud.classList.toggle('hidden', !g.started()); el.joy.classList.remove('hidden');
    await transition.whenDone();
    g.busy = false;
    active = false;
    loadingGuard.done();
  }

  /**
   * The place played built anew where she stands (the parent changed its season, src/game/start.ts): the same closed
   * frame as a change of world, no gate, no download (its files are here), no entry and no tour; the season it was
   * chosen in with the amulet kept. False - a change is already on, or it could not be built (the notice with "try again").
   */
  async function again(): Promise<boolean> {
    const was = current;
    if (active || !was) return false;
    active = true;
    const chosen = season.chosen, id = was.opening.world.id;
    g.busy = true; g.auto = null; setAct(null);
    endScenes();
    g.leave();
    hideControls();
    transition.start({ center: heroOnScreen() });
    await transition.whenClosed();
    quiet();
    beginTask();
    clearLater();
    setMusic(null);
    g.persist();                                 // where she stands: the world built anew puts her there (`open` from null)
    current = null;
    host.setFrame(NO_WORLD);
    close(was.opening, was.undo);
    transition.hideWorld(true);
    loadingGuard.mark(id, save.tier ?? 2);
    setProgressHandler((f) => transition.setProgress(f));
    const now = await open(was.opening.world, null, chosen);
    if (!now) {
      endTask();
      active = false;
      transition.hideWorld(false);
      loadingGuard.clear();
      el.start.classList.remove('hidden');
      showNotice('load_failed', () => location.reload());
      return false;
    }
    await reveal(now);
    return true;
  }

  const api: Travel = {
    get world() { return worldId; },
    get active() { return active; },
    get built() { return current?.built ?? null; },
    begin(first, loads) {
      current = build(first, loads);
      worldId = first.world.id;
      return current.built;
    },
    go,
    again,
  };
  installed = api;
  return api;
}
