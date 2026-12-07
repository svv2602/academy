/**
 * The unicorn and the fifth butterfly (a story of a deed, the customer's word of 2026-12-07 ≈14:42 «давай делаем все по
 * очереди», its texts ≈15:0x «тексты - ок»; the scene: ./caterpillar-play.ts): the places and the days, pure.
 *
 * The unicorn made five flowers for the butterflies; four came, on the fifth a caterpillar chews a petal («I showed her
 * twice how to flap her wings»). She holds out a leaf, the caterpillar crawls onto it, and she carries it in her hands to
 * a branch she picks - by the pond or by the gazebo. On a later day a chrysalis hangs there; on a day after that a
 * motley butterfly flies out of it to the unicorn and sits on his nose. A step comes on the first visit of a day later
 * than the day of the step before (the rule of the beds and the flowerbeds); the branch she picked is kept.
 * The world's mark `caterpillar` (src/game/marks.ts): `<branch>:<stage>` - pond or gazebo; leaf, cocoon, flown.
 */
import { POND, UNICORN } from './layout';
import { SHRINE } from './quests';

export interface Spot { x: number; z: number }
/** The world's mark and its stages. */
export const CATERPILLAR_MARK = 'caterpillar';
export type Branch = 'pond' | 'gazebo';
export type Stage = 'leaf' | 'cocoon' | 'flown';
export const BRANCHES: readonly Branch[] = ['pond', 'gazebo'];
export const STAGES: readonly Stage[] = ['leaf', 'cocoon', 'flown'];

/**
 * The unicorn's five flowers on his north-east side (the pond lies south-east, his crystal north-west): four in a little arc
 * 2.6-3 m off him, the fifth - the caterpillar's - a step apart, 4.3 m off, so that its action button lies outside his
 * talk (a character's talk spot reaches 3 m, src/game/talk-spot.ts; where two spots overlap the later one wins, and
 * every walkthrough's talk to him after his chain would get «Підстав листочок» instead).
 */
export const FLOWERS: readonly Spot[] = [
  ...[-0.8, -0.4, 0, 0.4].map((a, i) => ({ dir: 0.6 + a, r: 2.6 + (i % 2) * 0.35 })),
  { dir: 1.1, r: 4.3 },
].map(({ dir, r }) => ({ x: UNICORN.x + Math.sin(dir) * r, z: UNICORN.z + Math.cos(dir) * r }));   // dir: atan2(dx, dz)
/** The fifth flower, the caterpillar's; where she stands for its action button. */
export const FIFTH = FLOWERS[4];
/**
 * The two branches she may pick: on the pond's west shore, and by the gazebo on its east side (its west side is where she
 * comes in, the bed round it at 2.7-3.2 m: ./bed.ts). A low branch of our own, the chrysalis hangs under its tip.
 */
export const BRANCH_AT: Readonly<Record<Branch, Spot & { facing: number }>> = {
  pond: { x: POND.x - POND.r - 1.4, z: POND.z + 1.5, facing: Math.PI / 2 },
  gazebo: { x: SHRINE.x + 4.4, z: SHRINE.z + 1.6, facing: -Math.PI / 2 },
};
/** m: the reach of the button by the fifth flower, by a branch; how far from the unicorn the butterfly's flight starts. */
export const FLOWER_R = 1.2, BRANCH_R = 2.2, HATCH_R = 10;
/** m: the reach of a character's talk spot (src/game/talk-spot.ts `talkSpot`): no button of the scene overlaps it. */
export const TALK_R = 3.0;
/** m from the unicorn's middle: further than this with the leaf in her hands, it goes back to its flower (as far as either branch and a margin). */
export const CARRY_MAX = 32;

export interface State { branch: Branch; stage: Stage; day: string }
/** The mark read: null - not begun (or a value of another kind: read as not begun). */
export function readState(m: { v: string; day: string } | null): State | null {
  if (!m) return null;
  const parts = m.v.split(':'), [b, s] = parts;
  return parts.length === 2 && BRANCHES.includes(b as Branch) && STAGES.includes(s as Stage) ? { branch: b as Branch, stage: s as Stage, day: m.day } : null;
}
export const valueOf = (branch: Branch, stage: Stage) => `${branch}:${stage}`;

/**
 * What a visit on `today` brings: the leaf a day later - the chrysalis; the chrysalis a day later - the butterfly ready
 * to fly out (it flies once she comes to the unicorn: `hatch`). A day not later (the clock back) brings nothing.
 */
export function dayStep(st: State | null, today: string): 'cocoon' | 'hatch' | null {
  if (!st || !(today > st.day)) return null;
  return st.stage === 'leaf' ? 'cocoon' : st.stage === 'cocoon' ? 'hatch' : null;
}

/** The day before `day` (YYYY-MM-DD): the walkthrough's lever moves the step's day back, so today is a later one. */
export function dayBefore(day: string): string {
  const d = new Date(`${day}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() - 1);
  return d.toISOString().slice(0, 10);
}
