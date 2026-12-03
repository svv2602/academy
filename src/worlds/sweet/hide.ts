/**
 * Hide-and-seek with Imbir (PLAY-52, the episodes of the worlds, wave 3; the customer's word of 2026-12-03 «по
 * рекомендации»: the first partner Imbir). His chain done and the question of his sign settled, he offers a game - a card
 * of a choice, «🙈 Грати» or ✕ (src/ui/choice-card.ts). She closes her eyes - the screen dims softly a moment
 * (src/ui/blink.ts) - and he is gone in a puff of icing sugar, to stand behind one of the houses of the gingerbread town
 * or its tower, an edge of him peeking past the corner as seen from his home. While she looks, the action button says
 * «📣 Подай знак!» anywhere in the town (any other place's button before it): a puff over his hiding place and his
 * «Хі-хі! Я тут!». Near him - found: he jumps out with joy and is home again in a puff; the world's mark `hide` (PLAY-46)
 * for the book's page of what changed. No timer, no score, no stars, no skill. She walks out of the town, a scene or a
 * task or a card of another kind begins, or the world is left - the game ends quietly and he is home.
 *
 * His model has no clip to walk (Idle, Talk, Cheer: tools/clips.mjs keeps what the code names): he moves by a puff.
 * Here the places and the course of a game; the world wires them to his figure, the card, the sparks and his voice
 * (./index.ts). No value import of the interface here: a test reads it in Node.
 */
import { HOUSE, LANDMARKS, ZONES, type Place } from './layout';
import { townHouses } from './scenery';

/**
 * m: where he stands at home (./index.ts FRIENDS imbir), and how near she must be for him to offer a game: nearer than
 * the point his sign is seen from (./sign.ts `signEpisode`, 6.6 m off) - the card of the game does not come in the middle
 * of the sign's episode.
 */
export const HIDE_HOME = { x: ZONES.town.x - 2.5, z: ZONES.town.z - 1 } as const;
export const OFFER_R = 6;
/** m: she finds him this near; out of this far from the town's middle the game ends. */
export const FOUND_R = 2.2, AWAY_R = 30;
/** m: his size (./index.ts FIGURE imbir): how much of him an edge of a house may leave to be seen. */
export const IMBIR = { r: 0.3, h: 1.1 } as const;
/**
 * m: seen from his home, the line to his outer edge passes this far outside what hides him - an edge of him out; the line
 * to his middle passes inside it (his radius, seen from home at the distance of what hides him, is wider than PEEK).
 */
export const PEEK = 0.1;
/** ms: the soft dim of «заплющ очі» while he goes. */
export const BLINK_MS = 1200;
/** s of game time he stays out at his place, glad, before he is home in a puff. */
export const FOUND_S = 2.5;

/** A place to hide: behind what (`by`: a house of the town or the tower), where he stands, the way he looks (to his home). */
export interface HidePlace { readonly id: string; readonly x: number; readonly z: number; readonly face: number; readonly by: { x: number; z: number; r: number } }

/** What hides him in the town: its houses and its tower, as their colliders (./scenery.ts) - each wider than him. */
export function hiders(): { id: string; x: number; z: number; r: number }[] {
  return [...townHouses().map((h, i) => ({ id: `house${i}`, x: h.x, z: h.z, r: 2.2 })), { id: 'tower', x: LANDMARKS.town.x, z: LANDMARKS.town.z, r: 1.9 }];
}
/** What she cannot walk into in the town (his own house among them): a place to hide must be clear of them. */
export function walls(): { x: number; z: number; r: number }[] {
  return [...hiders().map(({ x, z, r }) => ({ x, z, r })), { x: HOUSE.x, z: HOUSE.z, r: HOUSE.w / 2 + 0.6 }];
}

/**
 * The places to hide: behind each house and the tower, seen from his home - on the far side of it, just past its wall,
 * moved sideways so that the line from his home to his outer edge passes `PEEK` outside it: most of him behind it, an
 * edge of him out. Every place clear of every wall of the town.
 */
export function hidePlaces(home: Place = HIDE_HOME): HidePlace[] {
  const out: HidePlace[] = [];
  for (const h of hiders()) {
    const dx = h.x - home.x, dz = h.z - home.z, d = Math.hypot(dx, dz), ux = dx / d, uz = dz / d;
    // behind it: past its wall by his radius and a little more; sideways: as far as makes the line from home to his outer
    // edge (across the line from home to him) pass `r + PEEK` from its middle - found by halving
    const back = h.r + IMBIR.r + 0.35, at = (side: number) => ({ x: h.x + ux * back - uz * side, z: h.z + uz * back + ux * side });
    let lo = 0, hi = h.r + 2 * IMBIR.r + 1;
    for (let i = 0; i < 40; i++) { const mid = (lo + hi) / 2; if (edgePasses(home, at(mid), h) < h.r + PEEK) lo = mid; else hi = mid; }
    const p = at(hi);
    if (walls().every((w) => Math.hypot(p.x - w.x, p.z - w.z) > w.r + IMBIR.r)) {
      out.push({ id: h.id, x: p.x, z: p.z, face: Math.atan2(home.x - p.x, home.z - p.z), by: { x: h.x, z: h.z, r: h.r } });
    }
  }
  return out;
}

/** m: how far the line from `a` to `b` passes from `c`. */
export function passes(a: Place, b: Place, c: Place): number {
  const dx = b.x - a.x, dz = b.z - a.z;
  return Math.abs((c.x - a.x) * dz - (c.z - a.z) * dx) / Math.hypot(dx, dz);
}
/** Seen from `home`, how far the line to his edge on the side away from `by`'s middle (him at `p`) passes from that middle. */
export function edgePasses(home: Place, p: Place, by: Place): number {
  const dx = p.x - home.x, dz = p.z - home.z, l = Math.hypot(dx, dz), nx = -dz / l, nz = dx / l;
  const s = Math.sign((by.x - home.x) * nx + (by.z - home.z) * nz) || 1;
  return passes(home, { x: p.x - s * nx * IMBIR.r, z: p.z - s * nz * IMBIR.r }, by);
}

/** Where he hides this time: one of the places by `rnd` (0..1), never the place he hid at last time. */
export function nextPlace(places: readonly HidePlace[], last: string | null, rnd: number): HidePlace {
  const pool = places.length > 1 ? places.filter((p) => p.id !== last) : places;
  return pool[Math.min(pool.length - 1, Math.floor(rnd * pool.length))];
}

/** The game: `home` - he is home (none on, or over); `hidden` - he hides, she looks; `found` - out and glad, home soon. */
export type HidePhase = 'home' | 'hidden' | 'found';
/** Why a game ended: found; she walked out of the town; something else began (a scene, a task, a card); the world left. */
export type HideEnd = 'found' | 'away' | 'busy' | 'left';

/** What the world does for the game (./index.ts): his figure, the puff, his voice, the dim, the mark. */
export interface HideHost {
  /** He stands at `at` looking `face` - his hiding place - or at home (null). */
  move(at: HidePlace | null): void;
  /** A puff of icing sugar at `at` (the shared sparks: no draw call of its own). */
  puff(at: Place): void;
  /** His line in his own voice: the start, his answer to «Подай знак!», found. */
  say(key: 'imbir_hide_go' | 'imbir_hide_here' | 'imbir_hide_found'): void;
  /** His joy when found (his clip Cheer). */
  cheer(): void;
  /** The soft dim of «заплющ очі», `ms` long. */
  blink(ms: number): void;
  /** Found: the world's mark `hide` (PLAY-46), stored. */
  found(): void;
}

export interface Hide {
  readonly phase: () => HidePhase;
  /** Where he hides now (null at home). */
  readonly at: () => HidePlace | null;
  /** «🙈 Грати» chosen: she closes her eyes, he goes to a place by `rnd`. */
  start(rnd: number): void;
  /** «📣 Подай знак!»: a puff over his place and his answer (nothing while he is home). */
  sign(): void;
  /**
   * Every frame (`dt` s of game time): found when she is near him (then home after FOUND_S); over when she is out of the
   * town or something else began (`busy`). Returns how a game ended this frame, null - it did not.
   */
  update(dt: number, hero: Place, busy: boolean): HideEnd | null;
  /** Over at once, quietly (the world left): he is home. */
  stop(why: HideEnd): void;
  /** How the last game ended (?debug), how many signs she asked in it. */
  readonly last: () => { end: HideEnd | null; signs: number; place: string | null };
}

export function createHide(host: HideHost, places: readonly HidePlace[] = hidePlaces()): Hide {
  let phase: HidePhase = 'home', at: HidePlace | null = null, lastPlace: string | null = null, end: HideEnd | null = null, signs = 0, glad = 0;
  // he is home: a puff where he was and one at home
  const home = (why: HideEnd) => {
    if (phase === 'home') return;
    const was = at!;
    phase = 'home'; at = null;
    if (end === null) end = why;
    host.puff(was);
    host.move(null);
    host.puff(HIDE_HOME);
  };
  return {
    phase: () => phase, at: () => at,
    start(rnd) {
      if (phase !== 'home' || !places.length) return;
      at = nextPlace(places, lastPlace, rnd);
      lastPlace = at.id; phase = 'hidden'; end = null; signs = 0; glad = 0;
      host.say('imbir_hide_go');
      host.blink(BLINK_MS);
      host.puff(HIDE_HOME);
      host.move(at);
    },
    sign() {
      if (phase !== 'hidden') return;
      signs++;
      host.puff(at!);
      host.say('imbir_hide_here');
    },
    update(dt, hero, busy) {
      if (phase === 'found') {
        // out and glad a moment; then home - at once if something else began
        if (busy || (glad += dt) >= FOUND_S) home('found');
        return null;
      }
      if (phase !== 'hidden') return null;
      if (busy) { end = 'busy'; home('busy'); return 'busy'; }
      if (Math.hypot(hero.x - ZONES.town.x, hero.z - ZONES.town.z) > AWAY_R) { end = 'away'; home('away'); return 'away'; }
      if (Math.hypot(hero.x - at!.x, hero.z - at!.z) <= FOUND_R) {
        phase = 'found'; end = 'found'; glad = 0;
        host.cheer(); host.say('imbir_hide_found'); host.puff(at!); host.found();
        return 'found';
      }
      return null;
    },
    stop: (why) => { if (phase === 'hidden') end = why; home(why); },
    last: () => ({ end, signs, place: lastPlace }),
  };
}
