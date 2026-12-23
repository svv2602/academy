import './style.css';
import { setProgressHandler } from './core/assets';
import { holdSound, setMusic, setVolumes, volume } from './core/audio';
import { dropStaleDeletes, watchContext } from './core/contextloss';
import { createRng } from './core/rng';
import { loadSave, startNewEra, storeSave, worldState } from './core/save';
import { refundGonePotions } from './game/potion-refund';
import { beginHomeDay, homeMorning } from './game/home-day';
import { HOME_START } from './game/home-start';
import { dayKey } from './game/playtime';
import { applyControls } from './core/tuning';
import { startUpdater, type UpdateInfo } from './core/update';
import { createWorldCache, mayDownload } from './core/worldcache';
import { createQuality, createRenderer } from './core/renderer';
import { loadingGuard, watchLoading } from './core/crash-guard';
import { warm } from './core/warm';
import { installErrlog } from './core/errlog';
import { askPersist } from './core/persist';
import { dropOldCaches } from './core/old-caches';
import { setTaskRenderer } from './game/taskviews/diff-scene';
import { loadShared } from './game/boot';
import { createGame, type WorldEntry } from './game/context';
import { exposeDebug } from './game/debug';
import { createGate, probeNetwork } from './game/gate';
import { prefetchPip } from './game/pip-load';
import { prefetchHeroNew } from './game/hero-new-load';
import { hasAmulet, medallionLit } from './game/amulet';
import { bindSeasonWear, putSeason } from './game/wardrobe';
import type { SeasonThing } from './game/hero-season';
import { freeScreen } from './game/relaunch';
import { stagesFrom } from './game/pack';
import { PACK_LIST, createPackLoader } from './game/pack-load';
import { SEASONS_PACK, joinSeasons, type SeasonsPack } from './game/season-pack';
import { PROLOGUE_PACK, bringPrologueEarly, joinPrologue, prologueDebug, startPrologueAtHome, type ProloguePack } from './game/prologue';
import { stageOf } from './game/skills';
import { startLoop } from './game/loop';
import { installExploreLead } from './game/explore-lead';
import { installRiddleDay } from './game/riddle-day';
import { installGifts } from './game/gift-card';
import { installHeroPrints } from './game/hero-prints';
import { installJobs } from './game/job-offer';
import { createSpeech } from './game/speech';
import { enterWorld, initStartScreen } from './game/start';
import { installSupplies } from './game/supplyfx';
import { createTravel, openWorld, worldView, type Travel } from './game/travel';
import { launchWorld, type WorldDef } from './game/world';
import { addStrings } from './ui/strings';
import { strings as bookStrings } from './s2/strings-book';
import { strings as parentStrings } from './s2/strings-parents';
import { strings as pipStrings } from './s2/strings-pip';
import { strings as taskStrings } from './s2/strings-tasks';
import { strings as cpaStrings } from './game/tasks/strings-cpa';
import { bindUpdate, el, hideNotice, initStart, showNotice, showPack, showUpdate, showUpdateInfo } from './ui/ui';
import { initSupplyRow } from './ui/supplies';
import { tickPetHome } from './ui/pet-home';
import { initTuningPanel } from './ui/tuning';
import { watchIcons } from './ui/icons';
import { DEFAULT_WORLD, INSTALLED, WORLDS, nextWorlds } from './worlds';
import { knowWorlds } from './game/artifacts';

// The code of the game ran: the start watchdog of index.html stands down (TECH-08).
(window as Window & { amwStarted?: () => void }).amwStarted?.();
// The journal of errors (src/core/errlog.ts): from the first moment the code runs, for the parents' section.
installErrlog(__BUILD_COMMIT__);
void dropOldCaches();   // the caches no build uses any more (src/core/old-caches.ts: the old bank of clips)
// The menus' drawn signs (src/ui/icons.ts): each sign coming into the page takes its picture; none in the build - nothing.
watchIcons();
const params = new URLSearchParams(location.search);
/** The part of the loading bar the download of the world where she stopped takes at the launch (when it is needed). */
const LAUNCH_DOWNLOAD_SHARE = 0.8;
// Debug tools (ARCH-11, ARCH-14): the frame counter, window.__game and the tuning panel exist only with ?debug in the
// address or on the development server. The frames are measured either way: the quality fallback needs them.
const debug = params.has('debug') || import.meta.env.DEV;
// ARCH-08: ?seed=<text> makes the tasks repeat (the same tasks in the same order); without it they are random.
const rng = createRng(params.get('seed'));
// The old game (a save of before the new heroine) is set aside and the game begins anew (src/core/save.ts startNewEra).
// Not under ?debug: the walkthroughs and the tools write saves of their own, and a pass is never the old game.
if (!debug) startNewEra();
const save = loadSave();
// The potions of the old shop that the game no longer has are paid back in stars, once, without a word (src/game/potion-refund.ts).
if (refundGonePotions(save) > 0) storeSave(save);
// TECH-09: the cache of the next worlds and the gate every change of world asks (src/game/gate.ts): a world that
// is not downloaded, without network, is refused and the cat says that the network is needed (its clip is in the core).
// The gate is made before the world is chosen (the launch asks it too); what a refusal says is set once the game is.
const worlds = createWorldCache();
// The pack of the logic tasks (LEARN-33, src/game/pack-load.ts): brought apart from the installation, by its own list
// into its own cache (no world: the worlds' list and cache know nothing of it), in the background from "Play" on; while
// it is not here the skills give their usual tasks. The stage of each of its kinds is the save's (src/game/skills.ts `stageOf`).
const packCache = createWorldCache(undefined, PACK_LIST);
const packs = createPackLoader({
  cache: packCache, load: async () => (await import('./logic')).pack,
  online: () => navigator.onLine !== false, mayDownload: () => mayDownload(),
});
// The pack of the seasons (WORLD-31, src/game/season-pack.ts): the texts and the voice of the requests of a season, brought
// the same way at the same moments; while it is not here the worlds show their season and the requests wait.
const seasonPack = createPackLoader<SeasonsPack>({
  cache: packCache, load: async () => (await import('./seasons')).pack, id: SEASONS_PACK, join: joinSeasons,
  online: () => navigator.onLine !== false, mayDownload: () => mayDownload(),
});
// The pack of the prologue «Ліра» (src/game/prologue.ts): its pictures, texts and voice, brought as soon as the start
// screen shows (and at "Play") while the prologue is not yet seen.
const prologuePack = createPackLoader<ProloguePack>({
  cache: packCache, load: async () => (await import('./prologue')).pack, id: PROLOGUE_PACK, join: joinPrologue,
  online: () => navigator.onLine !== false, mayDownload: () => mayDownload(),
});
const bringPrologue = () => prologuePack.ensure();
bringPrologueEarly(save, bringPrologue, () => mayDownload());   // the start screen gives it the time "Play" would not
// a first launch without network: the network back, the pack comes in the background for the next launch
addEventListener('online', () => { if (save.played) void bringPrologue(); });
const bringPacks = () => Promise.all([bringPrologue(), packs.ensure(), seasonPack.ensure()]);
stagesFrom((type) => stageOf(save, type));
showPack(packs.state);     // the parents' section says whether the pack is on the device
let refuse = () => {};
const gate = createGate({
  worlds: WORLDS.map((w) => w.id), installed: INSTALLED, status: (id) => worlds.status(id),
  online: () => navigator.onLine, probe: () => probeNetwork(), refuse: () => refuse(),
});
// ARCH-06, WORLD-01: the world to play, from the registry (src/worlds/index.ts): the world where she stopped, through
// the gate (src/game/world.ts `launchWorld`), else the default world; ?world=<id> only with debug. A world to be had
// from the network is downloaded first, under the loading bar (its first part; the load of the world fills the rest).
let barFrom = 0;
const launchEnv: Parameters<typeof launchWorld>[5] = {
  gate,
  download: async (id) => {
    const tick = setInterval(() => { const s = worlds.state(); if (s?.world === id && s.total > 0) el.bar.style.width = `${Math.round(LAUNCH_DOWNLOAD_SHARE * 100 * s.done / s.total)}%`; }, 200);
    const d = await worlds.download(id).catch(() => null);
    clearInterval(tick);
    const ready = d?.status === 'ready' || d?.status === 'core';
    if (ready) barFrom = LAUNCH_DOWNLOAD_SHARE;
    return ready;
  },
};
// The first launch of a day opens at home (src/game/home-day.ts), in her family's room on the glade. Its pack is not of
// the installation: not to be had - the launch is the usual one. Under ?debug only with ?morning (the walkthroughs
// play saves of their own). Without WebGL2 nothing is downloaded for it (TECH-07 below).
const today = dayKey(new Date());
const atGlade = (!debug || params.has('morning')) && !params.has('world') && homeMorning(save, today) && webgl2() ? await launchWorld(WORLDS, DEFAULT_WORLD, null, debug, 'glade', launchEnv) : null;
const atHome = atGlade?.world.id === 'glade';
if (atHome) {
  beginHomeDay(save, today);
  worldState(save, 'glade').pos = [...HOME_START];
}
const { world, refused: refusedAtLaunch } = atGlade && atHome ? atGlade : await launchWorld(WORLDS, DEFAULT_WORLD, params.get('world'), debug, save.lastWorld, launchEnv);
// ARCH-12: the texts of the world played and of the worlds of the installation join the shared ones before anything is
// shown (a key two worlds share is an error, one key per clip), and the start screen's subtitle is the one of the world
// played; a next world's join once its code is loaded, as she enters it (src/game/travel.ts).
// ARCH-06: the music is the one of the world played.
addStrings(world.strings, true);
for (const w of WORLDS) if (INSTALLED.includes(w.id) && w.id !== world.id) addStrings((await w.code()).strings, false);
// Season 2 (step 2): the texts of its parts - Pip, the new kinds of tasks, the talking book, the parents' shares - join
// the shared ones too, each from its own module (src/s2/strings-*.ts), so that the parts never share a file of texts.
for (const p of [pipStrings, taskStrings, bookStrings, parentStrings]) addStrings(p, false);
// the screen texts of the steps «things → picture → numbers» of the number tasks (src/game/tasks/cpa.ts)
for (const p of [cpaStrings]) addStrings(p, false);
knowWorlds(WORLDS);   // the artifacts and the shelf count the worlds of the registry (src/game/artifacts.ts)
setMusic(world.music ?? null);
if (debug) initTuningPanel(el.fps); else el.fps.remove();
// PLAY-22: the controls the parent chose (the heroine's speed, the camera, the joystick), before anything reads them.
applyControls(save.controls);
const applyVolume = () => { Object.assign(volume, save.vol); setVolumes(); };
applyVolume();
initStart(save, save.played, () => applyLook());
// TECH-13: a new version is switched on here, on the start screen before "Play" (one reload, when no other page of the
// game answers), or by the browser once every page of the game is closed; after "Play" only as the page comes back
// from half an hour in the background (src/core/update.ts).
let played = false;
el.play.addEventListener('click', () => { played = true; void askPersist(); }, { once: true, capture: true });   // the first play: the browser asked once to keep the save (src/core/persist.ts)
/** The build this tab already reloaded from once because the site was updated under it (src/game/travel.ts `renew`). */
const RENEWED = 'amw-renewed';
// A long absence is a launch (the customer's decision of 2026-12-02): a played page back after half an hour or more,
// a new version ready and the screen free (src/game/relaunch.ts) reloads into it. Until the game is made, never free.
let screenFree = () => false;
const updater = startUpdater({ playing: () => played, hold: (on) => { (el.play as HTMLButtonElement).disabled = on; }, idle: () => screenFree() });
updater.onState(showUpdate);
// The grown-up's button of the parents' section (the customer's word of 2026-12-01): "check" asks the site now, "update
// now" switches a new version on by the adult's own hand - the section stores the game before it calls.
updater.onInfo(showUpdateInfo);
bindUpdate({ check: () => updater.check(), apply: () => { updater.apply(); } });

// ---------- TECH-07: no WebGL2, no game ----------
// Three.js 0.170 draws with WebGL2 only: without it the renderer below throws, and the page would stay on the loading
// bar with an error. The check asks a canvas of its own (a context made on #c would keep the attributes of the check).
// Without WebGL2 the start screen shows the message instead, and this module stops right here, before anything of
// Three.js is created - no renderer, no quality tier, no launch counted. The await never settles, on purpose.
function webgl2(): boolean {
  try { return !!document.createElement('canvas').getContext('webgl2'); } catch { return false; }
}
if (!webgl2()) { showNotice('no_webgl'); await new Promise<never>(() => {}); }

// ---------- renderer & quality tiers ----------
const { renderer, scene, camera } = createRenderer(el.canvas);
setTaskRenderer(renderer);   // the pictures of "find the differences" are drawn with it (LEARN-18)
const touch = matchMedia('(pointer: coarse)').matches;
// TECH-15: the world played first is opened the way every world travelled to is (src/game/travel.ts `openWorld`). Its
// scope owns what the world adds to the scene and subscribes to; it is made before the world's sky, so the sky and
// the sun are the world's too. What the game adds itself is marked with shared().
const opened = openWorld(world, scene);
// The tier, the launch counter and the frame meter (core/renderer.ts): the tier is chosen and stored right here.
const quality = createQuality({ renderer, scene, camera, sun: opened.sky.sun, save, param: params.get('q'), touch, debug,
  resAuto: params.get('res') === 'auto' });   // off until measured again on the phone (src/core/quality.ts res)
addEventListener('resize', () => quality.apply());
// the build of the first world is marked until it has been played a while (src/core/crash-guard.ts)
watchLoading();
loadingGuard.mark(world.id, quality.tier);

// ---------- boot ----------
setProgressHandler((f) => { el.bar.style.width = `${Math.round((barFrom + (1 - barFrom) * f) * 100)}%`; });
let applyLook = () => {};
quality.apply();
void boot();

async function boot() {
  // TECH-15: the shared load (the heroine with her items, the cat) and the load of the world run together under the one
  // loading bar. Either may fail (TECH-08): the notice with "try again" is on screen then, once, and nothing is built.
  const [shared, L] = await Promise.all([loadShared(save), opened.load(save, touch)]);
  if (!shared || !L) return;
  // Her season wear is not part of the installation: with her model built, it is brought into its cache in the
  // background, so that it is there at the next launch without network (src/game/hero-new-load.ts).
  void prefetchHeroNew();
  const speech = createSpeech();
  // What the game is told of a world (WorldEntry) - the first one and every world travelled to. The one place: a field
  // of a world's description that `g` needs is added to this literal. The counter is read only once the world is built
  // (the first frame, the start button, a reward).
  const entryOf = (world: WorldDef): WorldEntry => ({
    id: world.id, ground: world.ground, spawn: world.spawn, crystals: () => travel.built?.hud() ?? '', crystalsIcon: () => travel.built?.hudIcon ?? '💎',
    shelf: world.shelf, test: world.test, pet: world.pet, characters: world.characters, secrets: world.secrets, chest: world.chest, groundStars: world.groundStars,
    move: world.move, worldTasks: world.worldTasks, noSkill: world.noSkill, arrive: world.arrive?.bind(world), left: world.left?.bind(world), indoors: world.indoors, greeted: world.greeted, mystery: world.mystery, collect: world.collect,
    daily: world.daily, easel: world.easel, enPlaces: world.enPlaces, readPlaces: world.readPlaces,
    introAt: world.introAt, inOrder: world.inOrder,
    partLeft: () => travel.built?.items?.().some((i) => i.kind === 'part' && !i.done()) === true,
    npcs: () => (travel.built?.debug.npcs as ReturnType<NonNullable<WorldEntry['npcs']>> | undefined) ?? [],
  });
  // shared(): the heroine, the cat, the sparks and the butterflies - and the guide and the tap ring of the loop below -
  // join the scene after the world's sky and load, and are not the world's.
  const g = opened.scope.shared(() => createGame({
    scene, camera, renderer, save, touch, debug, speech, rng, shared,
    world: entryOf(world),
  }));
  // a new game that begins at home sees the prologue in parts on her way out (src/game/prologue.ts), not at "Play"
  if (atHome) startPrologueAtHome(g);
  applyLook = () => shared.heroRig.setLook(save);
  // her season wear (src/game/wardrobe.ts): put on by the season of her place, told on entering it (src/game/travel.ts
  // openWorld) - the first world was entered before her model was bound, so what it holds is put on here
  const wearSeason = shared.heroRig.wearSeason;
  if (wearSeason) { bindSeasonWear(save, (things) => wearSeason(things as SeasonThing[])); void putSeason(); }
  // the medallion of the amulet «Колесо року» (src/game/amulet.ts): on her once she has it, the stones of the seasons made lit
  if (hasAmulet(save)) void shared.heroRig.wearAmulet?.(medallionLit());
  screenFree = () => freeScreen(g);
  // Season 2: Pip's model is not part of the installation (src/game/pip-load.ts). It is brought in the background the
  // moment it may be needed - the first world finished, English on - so that it is in the cache by his meeting in the
  // hub: the finale of the fairies writes the save through g.persist (src/worlds/fairy/shrine.ts), so every save a
  // world writes asks; and, as the next world's download, the first "Play" and every arrival ask too (below). Until
  // then, and once it is there, the call does nothing.
  const persist = g.persist;
  g.persist = () => { persist(); void prefetchPip(save); };
  // TECH-09: a refusal of the gate - the cat says that the network is needed. The world where she stopped, refused at
  // the launch, is said once she plays (src/game/start.ts, after "Play" and the entry into the world).
  refuse = () => { void g.speech.line('need_net', 'hint'); };
  // The site was updated under this page and a world of it cannot be had any more: the new version is taken and the
  // page reloads into it (src/core/update.ts `renew`) - once per build, kept in the tab's session; a second time the
  // world is refused, so a site that lacks a file of its own list never reloads the page round and round.
  const renew = () => {
    try {
      if (sessionStorage.getItem(RENEWED) === __BUILD_COMMIT__) return false;
      sessionStorage.setItem(RENEWED, __BUILD_COMMIT__);
    } catch { return false; }
    updater.renew();
    return true;
  };
  // TECH-15: the change of world (src/game/travel.ts). The built world goes to the frame, the quality tier and
  // window.__game through it - the first one below, every next one from `travel(<id>)`.
  const travel: Travel = createTravel({
    g, scene, save, touch, worlds: WORLDS, entryOf,
    setFrame: (frame) => loop.setWorld(frame),
    show: (built, sky) => { quality.setSun(sky.sun); showDebug?.(built.debug); },
    drawn: () => loop.drawn(),
    welcome: (first) => enterWorld(g, first, 'travel'),
    arrived: (id) => { void bringPacks().finally(() => { void worlds.downloadNext(nextWorlds(id)); }); void prefetchPip(save); },
    gate, cache: worlds, refuse, renew,
  });
  // The world: its objects, tasks, conversations and parts of the frame (src/worlds/<id>/index.ts).
  const w = travel.begin(opened, L);
  loadingGuard.done();

  // ---------- start screen & menus ----------
  // The book and the heroine's items are the ones of the world played at the moment they are asked for.
  initStartScreen(g, {
    applyVolume, applyPin: () => quality.applyPin(), applyLook, lines: w.lines, ...worldView(() => travel.built ?? w),
    launched: { world: world.id, refused: refusedAtLaunch, refuse: () => refuse() },
    bringPrologue,
  });

  // ---------- the potions (src/game/supplyfx.ts): the game's own, through every world ----------
  const supplies = opened.scope.shared(() => installSupplies(g));
  // The cat's line answers the child's own tap: as the shop's lines, it is not a hint a sounding line turns away.
  const potions = initSupplyRow(supplies, { say: (key) => { void g.speech.line(key, 'story'); } });
  // the button over a tapped pet goes as she is held (a scene, a task, a menu), as the potions do
  supplies.onFrame((canMove, dt) => { potions(canMove); tickPetHome(canMove, dt); });

  // ---------- the explorer's key in the world (src/game/explore-lead.ts): the cat's word and lead after the final ----------
  // nothing in the scene: not made inside shared() (src/game/scope.test.ts counts those)
  installExploreLead(g, {
    way: (from, to) => travel.built?.way?.(from, to) ?? null,
    // the characters where they stand (each world gives them to window.__game as `debug.npcs`, def.id and pos)
    npcs: () => (travel.built?.debug.npcs as readonly { def: { id: string }; pos: import("three").Vector3 }[] | undefined) ?? [],
    // the arch back to the Great Tree: its spot's label ends `to_tree` (src/worlds/*/hub-way.ts, the fairies' tree-way)
    treeWay: () => travel.built?.frame?.spots.find((s) => s.label.endsWith('to_tree'))?.pos ?? null });

  // ---------- the funny word problem of the day (src/game/riddle-day.ts, PLAY-63): the cat's card in the hub and the first world ----------
  installRiddleDay(g);

  // ---------- the cards of the gifts of tasks for «Моя галявина» (src/game/gift-card.ts, PLAY-65) ----------
  installGifts(g);

  // ---------- her footprints in snow, sand and mud (src/game/hero-prints.ts): one mesh of the session, emptied at a change of world ----------
  // inside shared(): made outside it, the mesh was taken for the first world's and freed with it (the reserve, 2026-12-12)
  opened.scope.shared(() => installHeroPrints(g));

  // ---------- the orders of the building on «Моя галявина» (src/game/job-offer.ts, LEARN-45) ----------
  installJobs(g);

  // ---------- loop ----------
  // The parts of the loop every world shares are made inside shared(); the first frame is played outside it.
  const loop = opened.scope.shared(() => startLoop(g, quality, w.frame));
  warm.on = params.get('warm') === '1';   // off until measured on the phone (src/core/warm.ts)
  warm.pending = true;   // the first frame, behind the start screen, warms the first world up (src/core/warm.ts)
  loop.run();

  // ---------- the picture lost (src/core/contextloss.ts, decision of 2026-11-21) ----------
  // The game stands as on a hidden page; back by itself, it goes on. Not back in time: the save is written first, then
  // the grown-ups see "reload" over the start screen; should the picture come back even then, the game goes on.
  let over: boolean | null = null;   // the message is shown; true: over a started game
  const stale = dropStaleDeletes(renderer.getContext());   // the old objects' deletes after the context is back
  watchContext(el.canvas, {
    lost: () => { stale.lost(); g.dark = true; holdSound(true); },
    back: () => {
      g.dark = false; holdSound(false);
      if (over) hideNotice();
      over = over === false ? false : null;
    },
    gone: () => { g.persist(); over = g.started(); showNotice('gpu_lost', () => location.reload()); },
  });

  // ---------- TECH-09: the next world is downloaded while this one is played ----------
  // Not with the launch: the first press of "Play" starts it (the list of requests of the launch holds no file of
  // another world), one file at a time, and not at all when the browser saves data (src/core/worldcache.ts). A build
  // with one world has no next one: nothing is asked for.
  // From there on every change of world starts it again from the world entered (`arrived` above).
  // The pack of the logic tasks (LEARN-33) first: it is small, and the downloads go one at a time, the caches of the
  // worlds and of the packs alike - so the next world starts once the pack has ended, however it did.
  el.play.addEventListener('click', () => { void bringPacks().finally(() => { void worlds.downloadNext(nextWorlds(world.id)); }); void prefetchPip(save); }, { once: true });

  const showDebug = debug ? exposeDebug(g, w.debug, travel) : null;
  // The walkthrough of the cache (tools/worlds.mjs) reads the download and the cache through these.
  // The pack of the logic tasks: its state and the reason it is not here, and `ensure` to bring it now; `packCache` -
  // its own cache (the walkthrough without network brings its files through it, as it brings a world's); `seasonPack` -
  // the pack of the seasons, the same way.
  // `update.pretend`: the parents' section shown as in the state given, with no new build published (the walkthrough
  // measures the button and the view of every state in every size).
  // (an asking or a return pretended without its time is stamped with this moment)
  type Back = NonNullable<UpdateInfo['back']>;
  const pretend = (i: Partial<Omit<UpdateInfo, 'last' | 'back'>> & { last?: { result: NonNullable<UpdateInfo['last']>['result']; at?: number } | null; back?: Omit<Back, 'at'> & { at?: number } | null }) => {
    const all: UpdateInfo = {
      ...updater.info(), can: true, ...i,
      last: i.last === undefined ? updater.info().last : i.last && { at: Date.now(), ...i.last },
      back: i.back === undefined ? updater.info().back : i.back && { at: Date.now(), ...i.back },
    };
    showUpdate(all.state); showUpdateInfo(all);
  };
  if (debug) Object.assign((window as unknown as { __game: object }).__game, { worlds, update: { ...updater, pretend }, pack: packs, seasonPack, prologuePack, prologue: prologueDebug(g), packCache });
}
