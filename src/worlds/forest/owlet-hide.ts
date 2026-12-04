/**
 * Hide-and-seek with the owlet in the squirrel grove (PLAY-60, the deferred episodes of the worlds Д6; the customer's word
 * of 2026-12-04 «После цепочки (Recommended)»): once Mudrena's chain is done and the owlet is found, it walks after her
 * as her pet; in the grove it asks for a game. She closes her eyes - the screen dims softly a moment - and it hides in
 * one of three places of the grove, each with a sign of its own that a child sees without the sound:
 * - the heap of leaves it waited under (OWLET_HEAP): the leaves stir;
 * - behind a root arching out of the ground: the tip of a wing sticks out over it;
 * - a hollow in the grove's great tree: at «Подай знак!» a feather flies out of it.
 * «📣 Подай знак!» anywhere in the grove: the sign of its place, stronger, and the cat's «Чуєш? Ух-ух!». Near its place
 * - found: it flies out, glad, and is back by her side. No timer, no score, no stars, no skill. She walks out of the
 * grove, a scene or a task or a card of another kind begins, or the world is left - the game ends quietly.
 *
 * Here the places and the course of a game, pure: a test reads it in Node. The world wires them to the pet, the card,
 * the sparks and the cat's voice (./owlet-play.ts).
 */
import { LANDMARKS, ZONES, type Place } from './layout';

/** Where the owlet waits under its heap of leaves before it is found (PLAY-09): the first of its places to hide. */
export const OWLET_HEAP = { x: ZONES.grove.x - 1.6, z: ZONES.grove.z + 1.2 };
/** m: the radius of the grove's great tree's trunk (./scenery.ts, its collider 1.1). */
export const TRUNK_R = 0.96;

/** The places to hide: the heap, the root, the hollow. */
export type HideId = 'heap' | 'root' | 'hollow';
/**
 * A place to hide: where the owlet stands (its pet's place, `x`, `z`: where she finds it), what shows it (`sign`), and
 * where that sign is (`mark`, with its height over the ground) and the way the sign faces (`face`).
 */
export interface HidePlace {
  readonly id: HideId; readonly x: number; readonly z: number; readonly mark: Place & { up: number }; readonly face: number;
  /** Where it flies out to once found: out of what hid it, on the side of the glade - in sight of her. */
  readonly out: Place;
  /** Where a child sees its sign from: VIEW m out on the side of the glade, a step aside (the pictures of each place). */
  readonly view: Place;
}

/**
 * The places of the grove (m from its middle, ZONES.grove): the heap; the root on the far side of the glade from the way
 * in, its arch turned to the glade's middle; the hollow on the great tree (LANDMARKS.grove), a quarter round from its door
 * (./tree-room.ts, turned to the glade): the owlet stands at the trunk's foot under it.
 */
export function hidePlaces(): HidePlace[] {
  const g = ZONES.grove, t = LANDMARKS.grove;
  const root = { x: g.x + 3.6, z: g.z + 3.4 };
  // a quarter round from the door, on the side of the glade where she meets the owlet (south-east)
  const door = Math.atan2(g.x - t.x, g.z - t.z), side = door - Math.PI / 2;
  const sx = Math.sin(side), sz = Math.cos(side);
  // the root: its arch turned to the glade's middle, the owlet behind it (away from the glade)
  const rf = Math.atan2(g.x - root.x, g.z - root.z), rx = Math.sin(rf), rz = Math.cos(rf);
  const toMeet = (p: Place, d: number) => { const l = Math.hypot(g.x - p.x, g.z - p.z) || 1; return { x: p.x + ((g.x - p.x) / l) * d, z: p.z + ((g.z - p.z) / l) * d }; };
  // seen from VIEW m along `face`, VIEW_ASIDE m to its right: she stands aside of the line from the camera to the sign
  const view = (m: Place, face: number) => ({ x: m.x + Math.sin(face) * VIEW + Math.cos(face) * VIEW_ASIDE, z: m.z + Math.cos(face) * VIEW - Math.sin(face) * VIEW_ASIDE });
  const heapFace = Math.atan2(g.x - OWLET_HEAP.x, g.z + 3 - OWLET_HEAP.z);
  const hollowMark = { x: t.x + sx * TRUNK_R, z: t.z + sz * TRUNK_R };
  return [
    { id: 'heap', ...OWLET_HEAP, mark: { ...OWLET_HEAP, up: 0.7 }, face: heapFace, out: toMeet(OWLET_HEAP, OUT), view: view(OWLET_HEAP, heapFace) },
    { id: 'root', x: root.x - rx * 0.5, z: root.z - rz * 0.5, mark: { ...root, up: 0.55 }, face: rf, out: { x: root.x + rx * OUT, z: root.z + rz * OUT }, view: view(root, rf) },
    { id: 'hollow', x: t.x + sx * (TRUNK_R + 0.5), z: t.z + sz * (TRUNK_R + 0.5), mark: { ...hollowMark, up: 1.8 }, face: side,
      out: { x: t.x + sx * (TRUNK_R + 0.5 + OUT), z: t.z + sz * (TRUNK_R + 0.5 + OUT) }, view: view(hollowMark, side) },
  ];
}
/** m: how far out of its place it flies once found, toward the glade. */
export const OUT = 1.4;
/** m: a place's sign is pictured from this far along its face, this far aside. */
export const VIEW = 4.5, VIEW_ASIDE = 1.6;

/** m: she is this near the heap's middle for the owlet to ask for a game; she finds it this near its place. */
export const OFFER_R = 6, FOUND_R = 2.2;
/** m from the grove's middle: farther, a game is over (she has left the grove). */
export const AWAY_R = 18;
/** ms: the soft dim of «заплющ очі» while it goes. */
export const BLINK_MS = 1200;
/** s of game time it stays out at its place, glad, before it is back by her side. */
export const FOUND_S = 2.5;

/** Where it hides this time: one of the places by `rnd` (0..1), never the place it hid at last time. */
export function nextPlace(places: readonly HidePlace[], last: HideId | null, rnd: number): HidePlace {
  const pool = places.length > 1 ? places.filter((p) => p.id !== last) : places;
  return pool[Math.min(pool.length - 1, Math.floor(rnd * pool.length))];
}

/** The game: `home` - by her side (none on, or over); `hidden` - it hides, she looks; `found` - out and glad, back soon. */
export type HidePhase = 'home' | 'hidden' | 'found';
/** Why a game ended: found; she walked out of the grove; something else began (a scene, a task, a card); the world left. */
export type HideEnd = 'found' | 'away' | 'busy' | 'left';

/** What the world does for the game (./owlet-play.ts): the pet, the signs, the cat's voice, the dim, the mark. */
export interface HideHost {
  /** The owlet goes to `at` (hidden there) or comes back by her side (null). */
  move(at: HidePlace | null): void;
  /** The sign of `at`, strong (`sign`: asked by «Подай знак!») or the joy of a found owlet (`found`). */
  show(at: HidePlace, why: 'sign' | 'found'): void;
  /** The cat's line: the start, the answer to «Подай знак!», found. */
  say(key: 'forest_owlet_go' | 'forest_owlet_here' | 'forest_owlet_found'): void;
  /** The soft dim of «заплющ очі», `ms` long. */
  blink(ms: number): void;
  /** Found: the world's mark `owlet_hide` (PLAY-46), stored. */
  found(): void;
}

export interface Hide {
  readonly phase: () => HidePhase;
  /** Where it hides now (null by her side). */
  readonly at: () => HidePlace | null;
  /** «🙈 Грати» chosen: she closes her eyes, it goes to a place by `rnd` (or to the place `id`: the pictures of ?debug). */
  start(rnd: number, id?: HideId): void;
  /** «📣 Подай знак!»: the sign of its place and the cat's word (nothing while it is by her side). */
  sign(): void;
  /**
   * Every frame (`dt` s of game time): found when she is near its place (then back after FOUND_S); over when she is out
   * of the grove or something else began (`busy`). Returns how a game ended this frame, null - it did not.
   */
  update(dt: number, hero: Place, busy: boolean): HideEnd | null;
  /** Over at once, quietly (the world left): it is back by her side. */
  stop(why: HideEnd): void;
  /** How the last game ended (?debug), how many signs she asked in it, where it hid. */
  readonly last: () => { end: HideEnd | null; signs: number; place: HideId | null };
}

export function createHide(host: HideHost, places: readonly HidePlace[] = hidePlaces()): Hide {
  let phase: HidePhase = 'home', at: HidePlace | null = null, lastPlace: HideId | null = null, end: HideEnd | null = null, signs = 0, glad = 0;
  const home = (why: HideEnd) => {
    if (phase === 'home') return;
    phase = 'home'; at = null;
    if (end === null) end = why;
    host.move(null);
  };
  return {
    phase: () => phase, at: () => at,
    start(rnd, id) {
      if (phase !== 'home' || !places.length) return;
      at = places.find((p) => p.id === id) ?? nextPlace(places, lastPlace, rnd);
      lastPlace = at.id; phase = 'hidden'; end = null; signs = 0; glad = 0;
      host.say('forest_owlet_go');
      host.blink(BLINK_MS);
      host.move(at);
    },
    sign() {
      if (phase !== 'hidden') return;
      signs++;
      host.show(at!, 'sign');
      host.say('forest_owlet_here');
    },
    update(dt, hero, busy) {
      if (phase === 'found') {
        if (busy || (glad += dt) >= FOUND_S) home('found');
        return null;
      }
      if (phase !== 'hidden') return null;
      if (busy) { end = 'busy'; home('busy'); return 'busy'; }
      if (Math.hypot(hero.x - ZONES.grove.x, hero.z - ZONES.grove.z) > AWAY_R) { end = 'away'; home('away'); return 'away'; }
      if (Math.hypot(hero.x - at!.x, hero.z - at!.z) <= FOUND_R) {
        phase = 'found'; end = 'found'; glad = 0;
        host.show(at!, 'found'); host.say('forest_owlet_found'); host.found();
        return 'found';
      }
      return null;
    },
    stop: (why) => { if (phase === 'hidden') end = why; home(why); },
    last: () => ({ end, signs, place: lastPlace }),
  };
}
