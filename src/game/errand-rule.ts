/**
 * The errand of the day after a world's finale (the customer's words of 2026-12-20: «по играм после получения амулета -
 * ребенок возвращается в мир просто походить или можно делать еще мини квесты (у кого-то что-то взять, принести,
 * собрать и т.д.)?», then «да - делаем все» to the table of 24 errands, 48 lines): the rule of it, without a world - as
 * Chirika's letter (src/worlds/sky/letter-rule.ts), made general. Each world lists its four errands as data in its
 * index.ts (who asks, what, where, to whom); the play is ./errand-play.ts.
 *
 * Three kinds: `carry` - the asker gives her a thing to take to another resident (the one who gets it thanks her);
 * `collect` - three things lie by a named place, she picks them up and brings them back to the asker; `bring` - one
 * thing lies at a place, she brings it back to the asker. A free game: no timer, no mistake, nothing taken away.
 *
 * What is kept: a mark of the world for each errand (`ws.marks`, src/game/marks.ts): `errand_<id>`, `v` 'done', `day`
 * - the day it was last done. Only once the world's finale is done; one errand a day in a world; the one never done
 * first, else the one done longest ago (by the list's order when equal). An errand taken and not finished is not kept:
 * the next visit it is asked again.
 */

export type ErrandKind = 'carry' | 'collect' | 'bring';

/** A place of a world, m. */
export interface ErrandPlace { readonly x: number; readonly z: number }

export interface ErrandDef<Key extends string = string> {
  /** Unique in its world: the mark's name `errand_<id>` (and the thing's name in the walkthrough). */
  readonly id: string;
  readonly kind: ErrandKind;
  /** The resident who asks (its id in the world's npcs). */
  readonly from: string;
  /** `carry`: the resident it is taken to. */
  readonly to?: string;
  /** `collect` and `bring`: where the things lie. */
  readonly place?: ErrandPlace;
  /** The thing's figure (./errand-things.ts). */
  readonly thing: string;
  /** The asker's line (said as it starts), and the line of who gets it (the thanks). */
  readonly ask: Key;
  readonly thanks: Key;
}

/** How many things a `collect` errand lays out; a `bring` errand lays out one. */
export const COLLECT_COUNT = 3;
/** The stars of an errand done (src/game/no-penalties.test.ts: a positive number, nothing depends on anything). */
export const ERRAND_STARS = 10;

export const errandMark = (id: string) => `errand_${id}`;
export const DONE = 'done';

/** A mark as the save keeps it (src/game/marks.ts). */
export interface ErrandMark { readonly v: string; readonly day: string }
export type MarkOf = (key: string) => ErrandMark | null;

/** The day the errand was last done, null - never (or a damaged mark). */
export function lastDone(markOf: MarkOf, id: string): string | null {
  const m = markOf(errandMark(id));
  return m && m.v === DONE && typeof m.day === 'string' && m.day !== '' ? m.day : null;
}

/** Who thanks her: the one it is taken to, or the asker. */
export const thanker = (e: Pick<ErrandDef, 'kind' | 'from' | 'to'>): string => (e.kind === 'carry' && e.to ? e.to : e.from);

/** How many things lie at the place: three to collect, one to bring, none to carry. */
export const thingsOf = (kind: ErrandKind): number => (kind === 'collect' ? COLLECT_COUNT : kind === 'bring' ? 1 : 0);

/**
 * Today's errand of a world: null - none (its finale not done, the list empty, or one done today). The one never done
 * first, else the one done longest ago; equal - by the list's order.
 */
export function errandDue<E extends Pick<ErrandDef, 'id'>>(finalDone: boolean, markOf: MarkOf, today: string, list: readonly E[]): E | null {
  if (!finalDone || list.length === 0) return null;
  const days = list.map((e) => lastDone(markOf, e.id));
  if (days.includes(today)) return null;
  let best = 0;
  for (let k = 1; k < list.length; k++) {
    const a = days[best], b = days[k];
    if (a === null) break;
    if (b === null || b < a) best = k;
  }
  return list[best];
}

/** The places of a `collect` errand's things round its place: a ring of `n`, `r` m out, the first towards +z. */
export function ringOf(at: ErrandPlace, n: number, r = 2.2): ErrandPlace[] {
  if (n <= 1) return [{ x: at.x, z: at.z }];
  return Array.from({ length: n }, (_, i) => {
    const a = (i / n) * Math.PI * 2;
    return { x: at.x + Math.sin(a) * r, z: at.z + Math.cos(a) * r };
  });
}

/** Faults of a world's list (its unit test calls this): ids unique, the kinds' fields there, the asker not the one thanked. */
export function listFaults(list: readonly ErrandDef[], residents: readonly string[]): string[] {
  const out: string[] = [];
  const ids = new Set<string>();
  for (const e of list) {
    if (ids.has(e.id)) out.push(`${e.id}: the id twice`);
    ids.add(e.id);
    if (!residents.includes(e.from)) out.push(`${e.id}: no resident ${e.from}`);
    if (e.kind === 'carry') {
      if (!e.to || !residents.includes(e.to)) out.push(`${e.id}: carried to no resident (${e.to})`);
      if (e.to === e.from) out.push(`${e.id}: carried to the asker`);
    } else if (!e.place) out.push(`${e.id}: a ${e.kind} with no place`);
    if (!e.ask.startsWith(`${e.from}_`)) out.push(`${e.id}: the ask ${e.ask} is not the asker's line`);
    if (!e.thanks.startsWith(`${thanker(e)}_`)) out.push(`${e.id}: the thanks ${e.thanks} is not ${thanker(e)}'s line`);
  }
  return out;
}
