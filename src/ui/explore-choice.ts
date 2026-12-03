/**
 * The cat's card of two goals after the final, while the next arch dozes (src/game/explore-goals.ts, an addition to
 * PLAY-36): the cat, two buttons - a goal each, its sign and its words - and ✕. Nothing is lost by ✕: the sparkles lead
 * to the nearest thing not found, as before. A card of a choice (./choice-card.ts): when it may come and when it goes.
 */
import type { GoalKind } from '../game/explore-goals';
import { chooseOne, withdrawCard } from './choice-card';
import { t, type SpokenKey } from './strings';

export { actionShown, actionsNow, cardsBusy } from './choice-card';

/** The sign of each kind of goal on its button. */
const SIGN: Record<GoalKind, string> = { secret: '🗝️', piece: '🧩', find: '🍄', star: '⭐' };
/** The words of a goal: on its button and said by the cat. */
export const goalKey = (kind: GoalKind): SpokenKey => `goal_${kind}`;

/** The words of the goal picked while the arch dozes (src/game/explore-lead.ts keeps it): a tap on the cat says them. */
export const goalNow: { key: SpokenKey | null } = { key: null };

/** Whether the card is up, and its goals: what the walkthrough reads (?debug). */
export const choiceState: { open: boolean; kinds: GoalKind[] } = { open: false, kinds: [] };

const CARD = { id: 'exploreChoice', who: '🐱', cls: 'goal-card', closeId: 'goalClose' } as const;

/** Takes the card away with nothing picked (the screen is no longer the heroine's): `chooseGoal` resolves -2. */
export function withdrawGoal(): void { withdrawCard(CARD.id); }

/** Shows the card of the goals `kinds`; resolves the index of the one picked, -1 on ✕, -2 if withdrawn. */
export function chooseGoal(kinds: readonly GoalKind[]): Promise<number> {
  Object.assign(choiceState, { open: true, kinds: [...kinds] });
  return chooseOne(CARD, kinds.map((kind, i) => ({ id: `goal_${i}`, icon: SIGN[kind], text: t(goalKey(kind)), data: { kind } })))
    .then((i) => { Object.assign(choiceState, { open: false, kinds: [] }); return i; });
}
