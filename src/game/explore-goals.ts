/**
 * Two goals to pick after the final, while the next arch dozes (the recommendation of 2026-12-02 «после финала дать
 * выбрать следующую цель», the customer's word «остальные четыре в работу»; an addition to PLAY-36). The cat offers two
 * of a different kind - each a place she can walk to now - and the sparkles lead to the one she picks. A goal that
 * brings a point of the explorer's key (./explore.ts: a secret, the last find of a set, the star that makes a step)
 * comes before one that only brings her nearer (a piece of the picture, another find, another star).
 *
 * Pure: the places come in, the goals go out (./explore-lead.ts gives the places of the world played).
 */

/** The kind of a goal, which is also the cat's line of it (`goal_<kind>`). */
export type GoalKind = 'secret' | 'piece' | 'find' | 'star';
/** The order of the kinds where the points are alike. */
export const GOAL_KINDS: readonly GoalKind[] = ['secret', 'piece', 'find', 'star'];

type XZ = { x: number; z: number };
export interface Goal<P extends XZ = XZ> {
  readonly kind: GoalKind;
  readonly pos: P;
  /** Got, it is a point of the key (the arch comes nearer). */
  readonly point: boolean;
}

export interface GoalPlaces<P extends XZ> {
  /** The secrets not found (the world's glimmer). */
  secrets: readonly P[];
  /** The finds of the collections not taken, each with its kind ('piece' - of the picture). */
  finds: readonly { kind: string; pos: P }[];
  /** The kinds that make a set (a point once every find of it is taken). */
  setKinds: readonly string[];
  /** Today's stars not solved; `starStep` - one more solved makes a step of the stars (a point). */
  mysteries: readonly P[];
  starStep: boolean;
}

const far = (a: XZ, b: XZ) => Math.hypot(a.x - b.x, a.z - b.z);

/** The best goal of each kind there is: a point first, then the nearest to `hero`. */
export function goalsOf<P extends XZ>(hero: XZ, at: GoalPlaces<P>): Goal<P>[] {
  const left = new Map<string, number>();
  for (const f of at.finds) left.set(f.kind, (left.get(f.kind) ?? 0) + 1);
  const all: Goal<P>[] = [
    ...at.secrets.map((pos) => ({ kind: 'secret' as const, pos, point: true })),
    ...at.finds.map((f) => f.kind === 'piece'
      ? { kind: 'piece' as const, pos: f.pos, point: false }
      : { kind: 'find' as const, pos: f.pos, point: at.setKinds.includes(f.kind) && left.get(f.kind) === 1 }),
    ...at.mysteries.map((pos) => ({ kind: 'star' as const, pos, point: at.starStep })),
  ];
  const best = new Map<GoalKind, Goal<P>>();
  for (const g of all) {
    const b = best.get(g.kind);
    if (!b || (g.point && !b.point) || (g.point === b.point && far(g.pos, hero) < far(b.pos, hero))) best.set(g.kind, g);
  }
  return [...best.values()].sort((a, b) => Number(b.point) - Number(a.point) || GOAL_KINDS.indexOf(a.kind) - GOAL_KINDS.indexOf(b.kind));
}

/** The two goals the cat offers: the first two kinds of `goalsOf` (one, if only one kind is left; none, if nothing). */
export const twoGoals = <P extends XZ>(hero: XZ, at: GoalPlaces<P>): Goal<P>[] => goalsOf(hero, at).slice(0, 2);
