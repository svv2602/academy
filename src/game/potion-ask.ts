/**
 * The residents' asks of a potion (part C2 of the cauldron, the customer's words of 2026-11-28 and 2026-11-29 «Оставить
 * намёки»): one resident of each world 2-5 wants a potion of a world it has only heard of - the next one (the sky, the
 * last, a potion of the world before it). While the potion's recipe is not shown (its world not open) the resident only
 * hints at it, no task: the hint is a promise, a silhouette on the book's page «Рецепти». Once the world opens, the cat
 * reminds her as she first comes into the resident's world (`remember_<who>`), and the resident asks. A potion of her
 * stock given - 15 stars, its thanks, and a point of the resident's world (src/game/explore.ts `ask`: of the whole only,
 * never of the half that wakes the next arch). Once given, never asked again.
 *
 * The state is the resident's world's flags: `potion_hint_<who>` (hinted: the promise), `potion_told_<who>` (the cat
 * reminded), `potion_given_<who>` (given). The potions of the worlds wait for their places: while WORLD_POTIONS is off
 * no resident hints or asks.
 */
import type { Save, WorldState } from '../core/save';
import { WORLD_POTIONS, shownRecipes } from './cauldron';
import { stock, type WorldPotionId } from './shop';

export interface PotionAsk {
  /** The resident (its id in its world's characters, its lines `<who>_potion_{hint,ask,thanks}`). */
  readonly who: string;
  /** Its world. */
  readonly world: string;
  /** The potion it wants. */
  readonly potion: WorldPotionId;
  /** Its picture (its world's voices.ts): the book's promise shows it, the world's code not loaded. */
  readonly emoji: string;
  /**
   * false - no hint of its own (the sky's: its potion's world comes before it, open on the way - but not with the free
   * pass of the arches, «Керування»): while it cannot be brewed it says nothing of it, no promise.
   */
  readonly hint?: false;
}

export const POTION_ASKS: readonly PotionAsk[] = [
  { who: 'mudrena', world: 'forest', potion: 'bubbles', emoji: '🦉' },
  { who: 'kleshnya', world: 'sea', potion: 'light', emoji: '🦀' },
  { who: 'pastila', world: 'sweet', potion: 'cloud', emoji: '🧁' },
  { who: 'veterok', world: 'sky', potion: 'light', emoji: '🧭', hint: false },
];

/** Stars of a potion given (a literal at `addStars`, as src/game/no-penalties.test.ts reads the rewards). */
export const POTION_ASK_STARS = 15;

/** The ask of a world's resident, if it has one. */
export const askOf = (world: string): PotionAsk | undefined => POTION_ASKS.find((a) => a.world === world);
/** The ask of `who`, if it makes one. */
export const askBy = (who: string): PotionAsk | undefined => POTION_ASKS.find((a) => a.who === who);

const flagsOf = (s: Pick<Save, 'worlds'>, world: string): Record<string, unknown> => {
  const w = s.worlds?.[world] as Partial<WorldState> | undefined;
  return (w?.flags ?? {}) as Record<string, unknown>;
};

/** Whether the potion can be brewed in this save: its recipe shown (every world of its finds open, the potions on). */
const brewableKind = (s: Pick<Save, 'worlds'>, a: PotionAsk) => shownRecipes(s).some((r) => r.gives === a.potion);

/** Where the ask stands: off (the potions wait), a hint (its world not open), the ask itself, or given. */
export type AskStage = 'off' | 'hint' | 'ask' | 'given';

export function askStage(s: Pick<Save, 'worlds'>, a: PotionAsk): AskStage {
  if (!WORLD_POTIONS.on) return 'off';
  if (flagsOf(s, a.world)[`potion_given_${a.who}`] === true) return 'given';
  return brewableKind(s, a) ? 'ask' : 'hint';
}

/** The resident hinted: the promise kept (the book's «Рецепти»). */
export function markHint(ws: Pick<WorldState, 'flags'>, a: PotionAsk): void { ws.flags[`potion_hint_${a.who}`] = true; }

/**
 * As she comes into the resident's world (`ws` its part): the cat's reminder is due - the resident hinted, the potion
 * can be brewed now, not reminded yet. Marks it reminded: said once.
 */
export function remindDue(s: Pick<Save, 'worlds'>, ws: Pick<WorldState, 'flags'>, a: PotionAsk): boolean {
  return ws.flags[`potion_hint_${a.who}`] === true && ws.flags[`potion_told_${a.who}`] !== true && askStage(s, a) === 'ask';
}

export function remindNow(s: Pick<Save, 'worlds'>, ws: Pick<WorldState, 'flags'>, a: PotionAsk): boolean {
  if (ws.flags[`potion_hint_${a.who}`] !== true || ws.flags[`potion_told_${a.who}`] === true || askStage(s, a) !== 'ask') return false;
  ws.flags[`potion_told_${a.who}`] = true;
  return true;
}

/** Whether she has the potion to give. */
export const canGive = (s: Save, a: PotionAsk): boolean => askStage(s, a) === 'ask' && stock(s, a.potion) > 0;

/** The potion given: one from her stock, the ask marked given. The caller adds POTION_ASK_STARS and stores the save. */
export function givePotion(s: Save, ws: Pick<WorldState, 'flags'>, a: PotionAsk): boolean {
  if (!canGive(s, a)) return false;
  s.supplies![a.potion] = stock(s, a.potion) - 1;
  if (s.supplies![a.potion] === 0) delete s.supplies![a.potion];
  ws.flags[`potion_given_${a.who}`] = true;
  return true;
}

/** Whether the ask of `a` is given (a point of its world, src/game/explore.ts). */
export const askGiven = (flags: Record<string, unknown>, a: PotionAsk): boolean => flags[`potion_given_${a.who}`] === true;

/** The promises of the book's «Рецепти»: the residents that hinted at a potion she cannot brew yet. */
export function promises(s: Pick<Save, 'worlds'>): PotionAsk[] {
  return POTION_ASKS.filter((a) => flagsOf(s, a.world)[`potion_hint_${a.who}`] === true && askStage(s, a) === 'hint');
}
