/**
 * What the shows of the logic tasks share (LEARN-33): each show draws a task's description on the panel and wires its
 * touches, as the shows of src/game/taskviews do, and draws no random numbers of its own.
 */
import type { SpokenKey } from '../ui/strings';
import type { PanelCtx } from '../game/taskviews/panel';
import type { ShownHint } from '../game/taskviews/flow';
import type { LogicHint, LogicStep } from './types';

/** The show of one kind: draws the description on the panel and wires its touches. */
export type LogicShow<S> = (spec: S, c: PanelCtx) => void;

const rungOf = (hint: LogicHint, round: number) => hint.rungs[Math.min(Math.max(round, 1), 3) - 1];
/**
 * The hint of a shown task (as `hintOf` of src/game/taskviews/flow.ts): the line of the rung of mistake `round`, and
 * the steps of that rung carried out once the line has ended. `pulse` lights the answer; `act` is what every other
 * step does in the show. The keys are the lines `lh1_*`, `lh2_*` of the pack - spoken keys once its texts are joined.
 */
export function shownHint(hint: LogicHint, pulse: (() => void) | null, act: Partial<Record<LogicStep['do'], () => void>>): ShownHint {
  return {
    key: (round) => rungOf(hint, round).key as SpokenKey,
    show: (round) => { for (const step of rungOf(hint, round).steps) { if (step.do === 'pulseAnswer') pulse?.(); else act[step.do]?.(); } },
  };
}
/** Whether the round of mistake that started a show of the hint is still the last one, and the task open. */
export const stillOn = (c: PanelCtx) => { const round = c.wrongs; return () => c.alive && c.wrongs === round; };
/** ms between two things a hint shows one after the other, as the counts of the panel. */
export const BEAT_MS = 750;
