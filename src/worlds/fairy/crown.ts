/**
 * The queen and the suspiciously important stump (a story of a deed; the customer's word of 2026-12-07 ≈14:42 «давай
 * делаем все по очереди», 19:45 «по королеве - годится»; the scene: ./crown-play.ts): the places and the days, pure.
 *
 * The queen wants to play hide-and-seek, but as soon as she peeps out of a bush everyone bows: «I have not won once in
 * three hundred years». She takes off her crown and gives it to the Keeper. Where to put it? On a stump - and the fox
 * greets the stump most properly; or on the deer's antlers - the crown rides off round his meadow with the fox bowing
 * after it, and then it lies on the stump all the same. The queen hides behind one of three bushes by the stump and is
 * given away by her own giggle. The game is her chain (the step `hide`, ./quests.ts; the customer's word of
 * 2026-12-22, a game in place of a word problem). Since then, on the first visit of each later day, the crown lies on the stump and she is
 * hidden again near it - behind another bush each time. The world's mark `crown` (src/game/marks.ts): `<stump|horns>:played`.
 */
export interface Spot { x: number; z: number }
export const CROWN_MARK = 'crown';
export type Way = 'stump' | 'horns';
export const WAYS: readonly Way[] = ['stump', 'horns'];

/** The queen's home (./quests.ts) - a copy, so that this module stays pure (the test holds them the same). */
export const QUEEN_AT = { x: -7.2, z: -46.5 };
/** The deer's home (./quests.ts), a copy as the queen's. */
export const DEER_AT = { x: 29, z: 7 };
/** The suspiciously important stump: west of the queen on her hill, off the path to the castle. */
export const STUMP = { x: -13.5, z: -46.5 };
/** The three bushes by the stump she hides behind, each 4.5-5.5 m off it; the queen stands on the far side of one. */
export const BUSHES: readonly Spot[] = [{ x: -17, z: -50 }, { x: -17.5, z: -43 }, { x: -12.5, z: -41.5 }];
/** Where the button «Підстав роги» stands: 5 m east of the deer, out of his talk. */
export const HORNS_AT = { x: DEER_AT.x + 5, z: DEER_AT.z };
/** Where the fox comes running in from to the stump (out of the glade's sight, down the hill). */
export const FOX_IN = { x: STUMP.x, z: STUMP.z + 12 };
/** m: the reach of the buttons by the stump and by the deer; she finds the queen this near her bush; the queen counts as she comes this near. */
export const STUMP_R = 1.3, HORNS_R = 1.5, FOUND_R = 2.6, COUNT_R = 9;
/** m: the reach of a character's talk spot (src/game/talk-spot.ts `talkSpot`): no button of the scene overlaps it. */
export const TALK_R = 3.0;
/** m from the queen: further than this with the crown in her hands, it goes back to her (as far as the deer and a margin). */
export const CARRY_MAX = 80;
/** m: the deer's walk with the crown, a ring round his home. */
export const DEER_RING = 4;

/** m: near a bush - this near hers she is found, by itself, no button. */
export const BUSH_R = FOUND_R + 0.9;
/** s of the search on a calm screen by the stump: her bush drops leaves, then the sparkles lead to it; s between two falls of leaves. */
export const LEAVES_S = 10, LEAD_S = 20, LEAVES_EVERY_S = 2.5;
export type Hint = 'none' | 'leaves' | 'lead';
/** What gives her away after `searched` s: nothing at first, then her bush drops leaves, then the sparkles lead there too. */
export const hintAt = (searched: number): Hint => (searched >= LEAD_S ? 'lead' : searched >= LEAVES_S ? 'leaves' : 'none');
/** The empty bush she has come to (`hid` - the one the queen is behind), -1 - none: it only rustles. */
export const emptyBush = (hid: number, at: Spot): number => BUSHES.findIndex((b, i) => i !== hid && Math.hypot(b.x - at.x, b.z - at.z) < FOUND_R);
/** The bush `i`, or the next one she does not stand by as the queen hides: a game found the moment it begins is no game. */
export function clearOf(i: number, at: Spot): number {
  for (let k = 0; k < BUSHES.length; k++) {
    const j = (i + k) % BUSHES.length;
    if (Math.hypot(BUSHES[j].x - at.x, BUSHES[j].z - at.z) > BUSH_R + 0.5) return j;
  }
  return i;
}

/** m from her bush, rad round it from the heroine: where the queen found steps out to, beside the bush and in plain sight. */
export const OUT_R = 1.9, OUT_TURN = 1.1;
/** The queen found behind the bush `i` by the heroine at `at`: the way out round it, 0 (where she hid) … 1 (beside it). */
export function stepOut(i: number, at: Spot): (k: number) => Spot {
  const b = BUSHES[i], h = behind(i), from = Math.atan2(h.x - b.x, h.z - b.z), r0 = Math.hypot(h.x - b.x, h.z - b.z);
  const turn = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
  const her = Math.atan2(at.x - b.x, at.z - b.z), side = turn(from - her) < 0 ? -1 : 1;   // the side she hides nearer to
  const by = turn(her + side * OUT_TURN - from);
  return (k) => { const a = from + by * k, r = r0 + (OUT_R - r0) * k; return { x: b.x + Math.sin(a) * r, z: b.z + Math.cos(a) * r }; };
}

export interface State { way: Way; day: string }
/** The mark read: null - not played yet (or a value of another kind). */
export function readState(m: { v: string; day: string } | null): State | null {
  if (!m) return null;
  const parts = m.v.split(':'), [w, s] = parts;
  return parts.length === 2 && WAYS.includes(w as Way) && s === 'played' ? { way: w as Way, day: m.day } : null;
}
export const valueOf = (way: Way) => `${way}:played`;

/** She hides again today: played on an earlier day (not on a day later than today - the clock back). */
export const hidesToday = (st: State | null, today: string): boolean => !!st && today > st.day;

/** The bush of the hiding on `day`: never the same two days running (by the day's number), the first game's the first bush. */
export function bushOf(day: string | null): number {
  if (!day) return 0;
  const n = Math.round(Date.parse(`${day}T12:00:00Z`) / 86_400_000);
  return ((n % BUSHES.length) + BUSHES.length) % BUSHES.length;
}
/** The bush of a game on `today`: the day's own, but never the bush of the last game (`st`, played on its day). */
export function bushFor(st: State | null, today: string): number {
  const b = bushOf(today);
  return st && bushOf(st.day) === b ? (b + 1) % BUSHES.length : b;
}
/** Behind a bush: the far side of it from the queen's home, where she stands hidden. */
export function behind(i: number): Spot {
  const b = BUSHES[i], dx = b.x - QUEEN_AT.x, dz = b.z - QUEEN_AT.z, l = Math.hypot(dx, dz) || 1;
  return { x: b.x + (dx / l) * 0.9, z: b.z + (dz / l) * 0.9 };
}

/** The day `n` days after `day` (YYYY-MM-DD; n < 0 - before): the walkthrough's lever lives a day ahead. */
export function dayAfter(day: string, n = 1): string {
  const d = new Date(`${day}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}
export const dayBefore = (day: string) => dayAfter(day, -1);
