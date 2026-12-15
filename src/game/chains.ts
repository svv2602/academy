/**
 * The chains of a world as they were before item 1 «житель — одна задача» (the customer's plan of 2026-12-11) and the
 * move of a save begun under them: `worlds.<world>.quests[id]` counts the steps done of the old chain; once, as she
 * enters the world, it is counted again in steps of the new one (the world's flag CHAINS_FLAG, never a second time).
 *
 * The new chain keeps the old order: the resident's own story (./own-tale.ts TALE_STEP) stands where its first question
 * stood, the other questions are gone, every other step stays. A step of the new chain is done when its old step was -
 * the story when any question it took the place of was. A chain finished stays finished; a chain that the move finishes
 * (one question of three done, the story the whole of it now) owes its part: the world's flag `partOwed(id)` until the
 * next conversation gives it with its thanks (src/game/dialogue.ts). The tables are the worlds' (OLD_STEPS of each); this
 * module names no resident.
 *
 * Going back on `main` past this change spoils a chain begun (the old code reads «1 of 2» as «1 of 4»), not one
 * finished: as with the save v4, only a fix forward.
 */
import { TALE_STEP, talePaidFlag } from './own-tale';
import type { Step } from './world';

/** The world's flag of the move done. */
export const CHAINS_FLAG = 'chains1';
/** The world's flag of a part owed to resident `id` by the move. */
export const partOwed = (id: string) => `part_owed_${id}`;

/**
 * The new chain the old one becomes, each new step with the old steps it stands for: the story (TALE_STEP) for every
 * question of `asked`, where the first of them stood; every other step for itself. `asked`: the indices of the old steps
 * that were questions.
 */
export function newChain(old: readonly Step[], asked: readonly number[]): { step: Step; from: number[] }[] {
  const out: { step: Step; from: number[] }[] = [];
  old.forEach((step, i) => {
    if (!asked.includes(i)) out.push({ step, from: [i] });
    else if (i === asked[0]) out.push({ step: TALE_STEP, from: [...asked] });
  });
  return out;
}

/**
 * How many steps of the new chain are done when `done` steps of the old one were: from the start, as a chain is played
 * in its order; the story is done when any question it stands for was.
 */
export function stepsDone(old: readonly Step[], asked: readonly number[], done: number): number {
  const next = newChain(old, asked);
  if (done >= old.length) return next.length;
  let n = 0;
  while (n < next.length && next[n].from.some((i) => i < done)) n++;
  return n;
}

/** A resident's old chain: its steps, and the indices of those that were questions (the story took their place). */
export interface OldChain { readonly steps: readonly Step[]; readonly asked: readonly number[] }

/**
 * The move of a world's chains, once (CHAINS_FLAG): each resident's count of old steps becomes its count of new ones;
 * one the move finishes owes its part. False - nothing to do (moved already).
 */
export function moveChains(ws: { quests: Record<string, number>; flags: Record<string, unknown> },
  residents: readonly { id: string; steps: readonly Step[]; was?: readonly Step[] }[], old: Readonly<Record<string, OldChain>>): boolean {
  if (ws.flags[CHAINS_FLAG] === true) return false;
  for (const r of residents) {
    const was = old[r.id], done = ws.quests[r.id];
    if (!was || done === undefined || done <= 0) continue;
    // the chain this move makes is the one of the time before A3c took a story out of it (`was`): ./chains.ts `moveDropped` follows
    const len = (r.was ?? r.steps).length, now = Math.min(stepsDone(was.steps, was.asked, done), len);
    if (now >= len && done < was.steps.length) ws.flags[partOwed(r.id)] = true;
    ws.quests[r.id] = now;
  }
  ws.flags[CHAINS_FLAG] = true;
  return true;
}

/** The world's flag of the second move (A3c): the stories that left the chains of the residents with a deed of their own. */
export const DROPPED_FLAG = 'chains2';

/**
 * The second move of a world's chains, once (DROPPED_FLAG; the customer's word of 2026-12-15, fewer tasks): a resident whose
 * story left its chain (`was`, ./own-tale.ts `lighten`) counts its steps done again without it. Steps before the story's place
 * stay, those after it are one fewer, a chain finished stays finished; a chain the move finishes (every step but the story
 * done) owes its part, as the first move's do: the world's flag `partOwed(id)` until the next conversation gives it with its
 * thanks - never given twice (the flag is taken as the part is given), never lost. The first move (`moveChains`) runs before
 * it, so a save from before both comes through both. False - nothing to do (moved already).
 */
export function moveDropped(ws: { quests: Record<string, number>; flags: Record<string, unknown> },
  residents: readonly { id: string; steps: readonly Step[]; was?: readonly Step[] }[]): boolean {
  if (ws.flags[DROPPED_FLAG] === true) return false;
  for (const r of residents) {
    const done = ws.quests[r.id];
    if (!r.was || done === undefined || done <= 0) continue;
    const at = r.was.indexOf(TALE_STEP);
    const now = done >= r.was.length ? r.steps.length : Math.min(done > at ? done - 1 : done, r.steps.length);
    if (now >= r.steps.length && done < r.was.length) ws.flags[partOwed(r.id)] = true;
    // the story done and paid before it left: the first deed that is still to come does not pay its stars again
    if (done > at && now < r.steps.length) ws.flags[talePaidFlag(r.id)] = true;
    ws.quests[r.id] = now;
  }
  ws.flags[DROPPED_FLAG] = true;
  return true;
}

/**
 * Both moves of a world's chains as she enters it: `moveChains` (before «житель — одна задача»; `old` - the world's
 * OLD_STEPS, none for a world made after it), then `moveDropped`. True - the save changed, persist it.
 */
export function moveAll(ws: { quests: Record<string, number>; flags: Record<string, unknown> },
  residents: readonly { id: string; steps: readonly Step[]; was?: readonly Step[] }[], old: Readonly<Record<string, OldChain>> = {}): boolean {
  const a = moveChains(ws, residents, old), b = moveDropped(ws, residents);
  return a || b;
}
