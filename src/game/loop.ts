import { heroPrintsOf } from './hero-prints';
import { loadingGuard } from '../core/crash-guard';
import { daytime, daytimeState } from './daytime';
import { createDaytimeWords } from './daytime-words';
import { errPlace } from '../core/errlog';
import { frameTimes } from './frame-times';
import * as THREE from 'three';
import { speaking, tickLater } from '../core/audio';
import { tickNature } from '../core/nature';
import { dropHeld, pollInput } from '../core/input';
import type { Quality } from '../core/renderer';
import { meterTime } from '../core/quality';
import { warm, warmScene } from '../core/warm';
import { seeThrough, uTime } from '../core/materials';
import { createCamera } from './camera';
import { createCompanion } from './companion';
import { createWater } from './water';
import type { SpokenKey } from '../ui/strings';
import type { Game } from './context';
import { createGuide } from './guide';
import { createIdleLead } from './idle-lead';
import { createHandHint } from './hand-hint';
import { createPlayer, spotOrder, swimming, type Spot } from './player';
import { tickPlayTime } from './playtime';
import { tickSession } from './session';
import { calmScreen } from './say-later';
import { roadOn } from './arch';
import { offers } from './offers';
import { storyOf } from './story';
import { suppliesOf } from './supplyfx';
import { exploreLeadOf } from './explore-lead';
import { partyOf } from './final-party';
import { riddleDayOf } from './riddle-day';
import { giftsOf } from './gift-card';
import { jobsOf } from './job-offer';
import { signpostOf } from './signpost-world';

/**
 * The seam between the frame and the world (ARCH-05): the world's own parts of a frame, called at fixed places in it.
 * Every member is an arrow (or a plain function) - the loop calls them detached from any object.
 */
export interface WorldFrame {
  spots: readonly Spot[];
  /** A tap while a task of the world is on screen: true when the world takes it (even with nothing hit). */
  tap(dist: (p: THREE.Vector3) => number): boolean;
  afterMove(time: number, grounded: boolean): void;
  /** The world's own things (its characters, what lies about to collect, its finale), in the world's order. */
  update(dt: number, time: number, canMove: boolean): void;
  goal(): THREE.Vector3 | null;
  /** The word of the nudge after a stand-still (./idle-lead.ts) where the place knows better than the world's residents: 'sparkles' - the trail alone, null - silence, undefined - it does not. */
  nudge?(): SpokenKey | 'sparkles' | null | undefined;
  animate(dt: number, time: number): void;
  focusDist(): number;
  beforeRender(hp: THREE.Vector3): void;
  /**
   * The place of its sounds of nature now (src/core/nature-sets.ts NATURE), asked each frame: a world of lands of their
   * own sound names the land she is in (src/worlds/reserve/land-sound.ts). Not given: the world's id.
   */
  natureKey?(): string;
}

/** The frame loop once made (TECH-15): started apart from its making, and its world's parts can be swapped. */
export interface Loop {
  /** The first frame, and every next one by itself. Once. */
  run(): void;
  /** The world's parts of the frame from the next frame on (a change of world, src/game/travel.ts). */
  setWorld(frame: WorldFrame): void;
  /** Settles when the next frame has been drawn to its end. */
  drawn(): Promise<void>;
}

/**
 * The frame (ARCH-05). Its order is the game's behaviour: `canMove` is a snapshot of the start of the frame, while
 * `g.busy` and `g.started()` are read where they are used - a scene started by a tap or a spot in this frame holds
 * the rest of it at once.
 *
 * TECH-15: the parts every world is played with (the guide, the heroine in the frame with her tap ring, the cat, the
 * camera) are made here, once for the session - call it inside `scope.shared()`, so they are not the world's. Nothing
 * is drawn yet: `run()` plays the first frame, outside `shared()` - what a world adds to the scene in a frame is its own.
 * `world` is the frame of the world played first.
 */
export function startLoop(g: Game, q: Quality, world: WorldFrame): Loop {
  const { hero, cat, sparks } = g;
  // The beacon and the trail before the tap ring: the order they always joined the scene in.
  const guide = createGuide(g);
  const idleLead = createIdleLead(g);
  const handHint = createHandHint(g);
  const player = createPlayer(g);
  const daytimeWords = createDaytimeWords(g);
  const companion = createCompanion(g);
  // under water: the cat's bubble, her bubbles, the motes (src/game/water.ts); seen only in a water world
  const water = createWater(g);
  const camera = createCamera(g, () => world.focusDist());
  const clock = new THREE.Clock();
  const middle = new THREE.Vector3();
  // The world's spots and the pets' (PLAY-09: the spot of the world's pet, without a change to the world), read anew
  // each frame into one list (`spotOrder`: a world's spot wins over the pet's treat): a world may change its own. Without
  // a pet's spot the world's list is used as it is.
  const spots: Spot[] = [];
  const allSpots = (): readonly Spot[] => {
    if (g.pets.spots.length === 0 && g.mystery.spots.length === 0 && g.easel.spots.length === 0) return world.spots;
    const out = spotOrder(world.spots, g.pets.spots, g.mystery.spots, spots);
    out.push(...g.easel.spots);
    return out;
  };
  const waiting: (() => void)[] = [];

  offers.read({ save: () => g.save, busy: () => g.busy, road: () => roadOn(g.save, g.worldId) });

  function frame() {
    requestAnimationFrame(frame);
    // The picture is lost (src/core/contextloss.ts): the frame is not played, as on a hidden page - the time of the
    // gap is not counted (the clock is read and thrown away), and the first frame after it starts from where it stood.
    if (g.dark) { clock.getDelta(); return; }
    const real = clock.getDelta(), dt = g.still ? 0 : g.frameStep ?? Math.min(real, 0.05);
    const time = (uTime.value += dt);
    // the light, the haze and the background back to what the world set: the hour's tint is laid anew below (./daytime.ts)
    daytime.undo();
    // The minutes played (R33): the real time of a seen frame once the game is started, a long gap (the page came back
    // from hidden, the tab slept) counted as one second at most. The usual saving writes it, not this frame.
    tickPlayTime(g.save, Math.min(real, 1), g.started() && !document.hidden);
    tickSession(g.save, Math.min(real, 1), g.started() && !document.hidden);   // PLAY-20, R56: the minutes of the session
    loadingGuard.tick(dt, g.started() && !document.hidden);
    if (g.debug) frameTimes.push(real * 1000);           // ?debug: the times of the frames, read block by block (./frame-times.ts)   // the world built and played a while: no fall (src/core/crash-guard.ts)
    pollInput();
    const hp = hero.root.position;
    const canMove = g.started() && !g.busy && !g.paused;
    // taken controls: a key or a finger held now does not steer her once they are back (src/core/input.ts)
    if (!canMove) dropHeld();

    camera.look();
    const here = allSpots();
    // a find of the collections touched takes the tap first (src/game/collect-items.ts): only while she is free to move -
    // a task of the world on screen (it holds her) takes every tap; the pet by her side last: it may stand on what the
    // world plays with (the tiles of a dance)
    player.tap(canMove, here, (dist) => (canMove && g.collect.tap(dist)) || world.tap(dist) || (canMove && g.pets.tap(dist)));
    const mag = player.move(dt, canMove);
    world.afterMove(time, player.grounded);
    player.prompt(canMove, here);
    companion.update(dt);
    g.pets.update(dt);
    g.mystery.update(time, canMove);
    g.easel.update(time);
    signpostOf(g)?.update(time, canMove);   // a signpost standing (LEARN-40, ./signpost-world.ts): she walks to its place
    g.collect.update(dt, time, canMove);
    world.update(dt, time, canMove);
    suppliesOf(g)?.update(dt, time, canMove);
    // The words of events that wait for a quiet moment (VOICE-17, src/core/voice.ts): after everything that may have put
    // one in this frame; they start only on a screen that is the heroine's (./say-later.ts).
    offers.tick(dt, g.started() && !g.paused && !document.hidden);   // the window between two offers of the game's own (./offers.ts)
    const party = partyOf(g);
    party?.update(dt, canMove);              // the flight after the world's final (./final-party.ts): while it is on, no other lead and no waiting word
    const partying = party?.on() === true;
    tickLater(dt, calmScreen(g, canMove) && !partying);
    riddleDayOf(g)?.update(dt, canMove);     // the funny word problem of the day: the cat's card (src/game/riddle-day.ts)
    giftsOf(g)?.update(dt, canMove);         // a gift earned by a task: the card of three (src/game/gift-card.ts)
    jobsOf(g)?.update(dt, canMove);          // an order of the building on the glade: the cat's card (src/game/job-offer.ts)
    exploreLeadOf(g)?.update(dt, canMove);   // the explorer's key: the cat's word of the points (src/game/explore-lead.ts)   // the potions: their time runs while she can walk (src/game/supplyfx.ts)
    // the lead to the easel after the world's first piece goes over the world's own goal for a while (src/game/easel.ts);
    // the world's own done, while the next arch dozes - to the nearest thing not found (src/game/explore-lead.ts)
    const ownTo = g.started() && !g.busy ? partying ? party!.goal() : signpostOf(g)?.goal() ?? g.easel.leading() ?? world.goal() ?? null : null;
    const guideTo = ownTo ?? (g.started() && !g.busy && !partying ? exploreLeadOf(g)?.leading() ?? null : null);
    guide.update(time, guideTo);
    handHint(dt, canMove);   // the hand that shows how to walk, first entry on a touch screen (./hand-hint.ts)
    // not while she sits up high, swims or the tab is hidden: nothing to say to her then
    idleLead(dt, canMove && !player.sitting && !swimming(g) && !document.hidden, guideTo, { byLead: !ownTo, own: partying ? () => 'sparkles' : world.nudge && (() => world.nudge!()) });   // the word and the sparkles after a stand-still (./idle-lead.ts)
    player.fadeRing(dt);

    hero.update(dt); cat.update(dt);
    heroPrintsOf(g)?.update(dt, player.grounded);   // her footprints in snow, sand and mud, where her feet now stand (./hero-prints.ts)
    world.animate(dt, time);
    sparks.update(dt);

    camera.update(dt, time, mag);
    water.update(dt, mag > 0.08, q.tier);   // after the cat and the camera: its bubble and the motes follow them
    world.beforeRender(hp);
    daytime.apply(g.scene, g.save.daytime === 'day');   // the hour of the device's clock over the world's own light (./daytime.ts)
    daytimeWords.tick(daytime.state, daytimeState.pinned, g.save.daytime === 'day');   // the cat's word of the night or the morning (./daytime-words.ts)
    // the sounds of nature of the place (the world's, or of its land: WorldFrame.natureKey), by the hour, down under a
    // line (src/core/nature.ts)
    tickNature(world.natureKey?.() ?? g.world.id, g.save.daytime === 'day' ? 0 : daytime.state.night, speaking());
    errPlace.id = g.world.id;     // where an error of the page happened (src/core/errlog.ts)
    // the scenery between the camera and the heroine's middle dissolves (src/core/materials.ts SEE_THROUGH)
    g.camera.updateMatrixWorld();
    seeThrough(g.camera, middle.copy(hp).setY(hp.y + 0.7 * hero.root.scale.y));

    // A cut-scene covers the whole screen with its own canvas (./story.ts): the world under it is neither drawn nor
    // measured - drawing both lost frames on the S22, and the quality would be judged by the scene's frames.
    if (storyOf(g)?.active !== true) {
      // the first draw of a world: everything it shows later drawn once, unseen - the draw below covers it (src/core/warm.ts)
      if (warm.pending) { warm.pending = false; if (warm.on) warmScene(g.renderer, g.scene, g.camera); }
      q.render(dt);
      q.meter(meterTime(real, g.still), g.persist);   // the real time of the frame, not the game's cut one
    }
    for (const done of waiting.splice(0)) done();
  }
  return {
    run: () => { g.refreshHud(); frame(); },
    setWorld: (next) => { world = next; },
    drawn: () => new Promise<void>((done) => { waiting.push(done); }),
  };
}
