/**
 * Pip's grandpa in a world of the worlds 3-5 (Season 2, step 3, part B: WORLD-28; plan §3): the figure and its airship
 * (./grandpa-figure.ts) of Pip's lazy folder, the rules of when (./grandpa.ts), here the doing of it in the world.
 *
 * - Met with the first piece of the worlds 3-5, in the scene of the piece (Pip's request gives it: `afterPiece`): the
 *   airship comes down beside Pip, the grandpa stands there; "Grandpa! Grandpa!", his "There you are!", "I'm a
 *   captain!", the cat's word of who he is, "We need the whole map", the cat's word of the map, Pip's "Hello, Grandpa!".
 * - His first story right after the meeting; then he stands beside Pip in the sea, the Sweet Land and the sky
 *   (`grandpaShown`) until Pip flies home; a tap on him: his story of the day in this world ("listen and touch" by his
 *   story, one a day a world, three a world round and round), else "Ahoy! Hello again!" (the cat tells what "ahoy" is,
 *   the first time in a session that has heard no story of his yet) and one of his questions (en_talk, `asker: 'grandpa'`).
 * - A later piece of the worlds 3-5: his "Thank you for helping Pip!"; the fifth piece - the map whole: Pip's "My map is
 *   ready!", his "Let's go home, Pip", the cat's word of the Great Tree (the farewell itself is the hub's, wave 4).
 * - The airship stands only in the sky (moored by the castle island); in the sea and the Sweet Land it comes down for
 *   the meeting and goes up out of sight after it (the draw calls of those worlds, plan §8).
 * No model (no network, an error): no grandpa; the meeting waits for the next piece or the next entry - nothing fails.
 */
import * as THREE from 'three';
import { levelFor, recordTask } from './skills';
import { enTalkExample, pairsFor } from './tasks/en_talk';
import { showTask, answerOf } from './taskviews/panel';
import type { Game } from './context';
import { GRANDPA_HEIGHT, balloonOf, buildAirship, createGrandpa, removeAirship, type GrandpaFigure } from './grandpa-figure';
import { STORY_WORD, farewellDue, grandpaShown, isGrandpaWorld, meetGrandpa, meetsGrandpa, mapWhole, nextStory, storyDue, tellStory } from './grandpa';
import { dayKey } from './playtime';
import { runStoryTap } from './story-tap';
import type { PipPlace } from './pip';
import { loadGrandpa } from './pip-load';
import type { Spot } from './player';
import type { WorldScope } from './scope';
import { pick } from '../core/util';
import { noteSubject } from '../s2/subjects';

/** The face of his lines in the bubble and of his questions on the panel. */
export const GRANDPA_FACE = '🧓';
/** m: where he stands beside Pip - to Pip's right, a little behind. */
const BESIDE = { side: 1.4, back: 0.4 } as const;
/** m: where the airship comes down - behind them, out of the way to Pip. */
const AIRSHIP_AT = { side: 3.6, back: 3.2 } as const;
/** s of game time the airship takes to come down, and to go up. */
const COME_S = 3, GO_S = 3;
/** m over its place the airship comes from and goes to. */
const HIGH = 14;

/** His place beside Pip at `pip`: the same heading. */
export function grandpaPlace(pip: PipPlace): PipPlace {
  const s = Math.sin(pip.heading), c = Math.cos(pip.heading);
  // right of Pip (his heading's right hand) and a little back
  return { x: pip.x - c * BESIDE.side - s * BESIDE.back, z: pip.z + s * BESIDE.side - c * BESIDE.back, heading: pip.heading };
}
/** Where the airship stands by them. */
export function airshipPlace(pip: PipPlace): { x: number; z: number; heading: number } {
  const s = Math.sin(pip.heading), c = Math.cos(pip.heading);
  return { x: pip.x - c * AIRSHIP_AT.side - s * AIRSHIP_AT.back, z: pip.z + s * AIRSHIP_AT.side - c * AIRSHIP_AT.back, heading: pip.heading + Math.PI / 2 };
}

/** What the grandpa does in a world: Pip's request calls `afterPiece` in the scene of its piece. */
export interface WorldGrandpa {
  /** His spot of talk beside Pip: on only while he stands. */
  spot(): Spot;
  /** Every frame: he turns to her, the airship comes or goes. */
  update(dt: number, time: number): void;
  /** In the scene of a piece just given (Pip's request): the meeting, his thanks, the end of the map. */
  afterPiece(): Promise<void>;
  debug(): GrandpaDebug;
}

export interface GrandpaDebug {
  shown: boolean; met: boolean; loaded: boolean; airship: boolean; place: { x: number; z: number };
  /** A tap on him (his hello and a question). */
  tap(): void;
}

/** He says a line of his in English, his bubble with the translation; a clip of his figure with it. */
type Say = (id: string) => Promise<void>;

/**
 * The grandpa of the world `g.worldId` beside Pip at `pip`: his model asked when he may be met or shown here (the lazy
 * folder - asked anyway for Pip), never waited for. `voices.pip` - Pip's lines (./pip-world.ts), `voices.cat` - the cat's;
 * `mooring` - where the airship stays moored (the sky's), else it comes down behind Pip for the meeting only.
 */
export function worldGrandpa(g: Game, scope: WorldScope, pip: PipPlace, voices: { pip: Say; cat: (key: string) => Promise<void> },
  mooring?: { readonly x: number; readonly z: number; readonly heading: number }): WorldGrandpa {
  // the sky moors it by the island's edge; elsewhere it comes down behind Pip and goes up again
  const place = grandpaPlace(pip), ship = mooring ?? airshipPlace(pip);
  let figure: GrandpaFigure | null = null, airship: THREE.Group | null = null, gone = false, loaded = false;
  // the airship's way: down to its place, or up out of sight; null - it stands (or is not there)
  let flight: { from: number; to: number; t: number; s: number; done: () => void } | null = null;
  scope.own(() => { gone = true; figure?.dispose(); if (airship) removeAirship(g.scene, airship); });
  const ground = (x: number, z: number) => g.groundY(x, z);
  // moored over the sea of clouds it floats at the island's height, a little over it; elsewhere it stands on the ground
  const shipY = () => (mooring ? ground(pip.x, pip.z) + 0.6 : ground(ship.x, ship.z));
  const wanted = () => g.save.english !== false && (grandpaShown(g.save, g.worldId) || (g.save.pip.met && !g.save.pip.home));
  const ready = wanted() ? loadGrandpa().then((m) => {
    if (!m || gone) return false;
    figure = createGrandpa(g.scene, m.rig, place, ground, (x, z, r) => g.ground.block(x, z, r), false);
    figure.show(grandpaShown(g.save, g.worldId));
    airship = buildAirship(m.hull, balloonOf(g.save));
    airship.position.set(ship.x, shipY(), ship.z); airship.rotation.y = ship.heading;
    // moored in the sky once he is met; elsewhere only for the meeting
    airship.visible = g.worldId === 'sky' && grandpaShown(g.save, g.worldId);
    g.scene.add(airship);
    loaded = true;
    return true;
  }) : Promise.resolve(false);

  const say: Say = async (id) => {
    if (figure?.actor.has('Talk')) figure.actor.once('Talk', 'Idle');
    await g.speech.english(id, GRANDPA_FACE);
  };
  /** The airship down to its place (`down`) or up out of sight; settles when it is there. */
  const fly = (down: boolean) => new Promise<void>((done) => {
    if (!airship) { done(); return; }
    const base = shipY();
    airship.visible = true;
    flight = { from: down ? base + HIGH : base, to: down ? base : base + HIGH, t: 0, s: down ? COME_S : GO_S, done };
  });

  /** The meeting (plan §3.1): the airship comes down, he stands by Pip; their lines; met and stored. */
  async function meet() {
    if (!(await ready) || !figure) return;
    const at = g.above(new THREE.Vector3(place.x, ground(place.x, place.z), place.z), 0.6);
    g.cam.focus = at;
    await voices.pip('pip_grandpa');
    figure.show(false);
    await fly(true);
    figure.show(true);
    figure.once('Wave');
    await say('gp_found');
    figure.once('Salute');
    await say('gp_hello');
    await voices.cat('pip_cat_gp_who');
    await say('gp_map');
    await voices.cat('pip_cat_gp_map');
    await voices.pip('pip_hello_gp');
    meetGrandpa(g.save);
    g.persist();
    // the airship stays moored in the sky; elsewhere it goes up out of sight
    if (g.worldId !== 'sky') void fly(false).then(() => { if (airship) airship.visible = false; });
  }

  /** The end of the map (plan §4): Pip's "ready", his "let's go home", the cat's word of the Great Tree. */
  async function ready5() {
    await voices.pip('pip_ready');
    await say('gp_ready');
    await voices.cat('pip_cat_ready');
  }

  /**
   * His story of the day in this world (plan §3.3): "Listen to my story!", the cat's word the first time ever, the story
   * as the question of "listen and touch" (./story-tap.ts), "Can you find it?" said before it; solved - told (one a day a
   * world, the next one tomorrow), en_words recorded, 3 stars, his praise. Closed - not told: it waits for the next tap.
   */
  async function story(): Promise<boolean> {
    const world = g.worldId, id = nextStory(g.save, world), day = dayKey(new Date());
    if (!id || !isGrandpaWorld(world) || !storyDue(g.save, world, day)) return false;
    const first = !(g.save.pip.stories ?? []).length;
    await say('gp_listen');
    if (first) await voices.cat('pip_cat_gp_story');
    const res = await runStoryTap(g, { clip: id, word: STORY_WORD[id], level: levelFor(g.save, 'en_words'), face: GRANDPA_FACE });
    if (!res.solved) return true;
    tellStory(g.save, world, id, day);
    recordTask(g.save, 'en_words', res.wrong, res.helped === true, { type: 'en_tap', ...answerOf(res) });
    g.addStars(3, g.above(g.hero.root.position, 1.4));
    g.persist();
    figure?.once('Yes');
    await say('gp_yes');
    return true;
  }

  let hiTold = false;
  // his first story plays by itself once the scene of the meeting is over (the world's frame starts it, `update`)
  let firstStory = false;
  /** A tap on him: his hello (the cat tells "ahoy" the first time) and one of his questions at her level of phrases. */
  async function tap() {
    if (!figure || g.busy) return;
    if (await story()) return;
    figure.once('Wave');
    await say('gp_hi');
    if (!hiTold && !(g.save.pip.stories ?? []).length) { hiTold = true; await voices.cat('pip_cat_gp_hello'); }
    const level = levelFor(g.save, 'en_phrases'), ids = pairsFor(level, 'grandpa');
    if (!ids.length) return;
    const spec = enTalkExample(level, pick(ids, g.rng), g.rng);
    const res = await g.task(() => showTask(spec, g.hooksFor(GRANDPA_FACE)));
    if (!res.solved) return;
    recordTask(g.save, 'en_phrases', res.wrong, res.helped === true, { type: 'en_talk', ...answerOf(res) });
    noteSubject(g.save, 'en');
    g.addStars(1, g.above(g.hero.root.position, 1.4));
    g.persist();
    figure.once('Yes');
    await say('gp_yes');
  }

  return {
    spot: () => ({
      pos: new THREE.Vector3(place.x, ground(place.x, place.z), place.z), r: 2.4, label: 'talk',
      on: () => figure !== null && figure.actor.root.visible && !g.busy, run: () => { void tap(); },
      talker: { done: () => true, top: () => GRANDPA_HEIGHT + 0.4 },
    }),
    update(dt) {
      if (flight && airship) {
        flight.t = Math.min(flight.s, flight.t + dt);
        const u = flight.t / flight.s, e = u * u * (3 - 2 * u);
        airship.position.y = flight.from + (flight.to - flight.from) * e;
        if (u >= 1) { const done = flight.done; flight = null; done(); }
      }
      if (!figure) return;
      if (g.save.english === false) figure.show(false);
      if (firstStory && !g.busy && !flight) { firstStory = false; void story(); }
      figure.update(dt, g.hero.root.position);
    },
    async afterPiece() {
      // his own word of the piece first: the sea on his map, the sky he loves (plan §6)
      if (g.worldId === 'sea' && meetsGrandpa(g.save)) await voices.pip('pip_map_sea');
      if (g.worldId === 'sky') await voices.pip('pip_sky');
      if (meetsGrandpa(g.save)) { await meet(); if (mapWhole(g.save)) await ready5(); else firstStory = true; return; }
      if (!grandpaShown(g.save, g.worldId)) return;
      if (farewellDue(g.save)) { await ready5(); return; }
      await say('gp_thanks');
    },
    debug: () => ({
      shown: figure !== null && figure.actor.root.visible, met: g.save.pip.grandpa?.met === true, loaded,
      airship: airship?.visible === true, place: { x: place.x, z: place.z }, tap: () => { void tap(); },
    }),
  };
}
