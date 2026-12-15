import type { Game } from './context';
import { calmScreen } from './say-later';
import { progressOf } from './guide-rule';
import { drawHand, freshHand, handStep } from '../ui/ghost-hand';

/**
 * The frame's part of the hand that shows how to walk (src/ui/ghost-hand.ts): only on a touch screen, only until a finger has
 * touched the free screen once or the hand has been shown twice (`Save.tipHand`). Off under ?debug (src/game/debug.ts, as
 * the nudge): a walkthrough stands still on purpose.
 */
export const handHint = { on: true };

export function createHandHint(g: Game): (dt: number, canMove: boolean) => void {
  const s = freshHand();
  let touched = false;
  addEventListener('pointerdown', () => { touched = true; }, true);
  return (dt, canMove) => {
    const calm = g.started() && calmScreen(g, canMove);
    // a touch counts only on the screen that is hers: a tap on a story frame or a card is not a step
    const touch = touched && calm; touched = false;
    // the first entry only: the first world, nothing done in it yet
    if (g.save.tipHand || !handHint.on || g.worldId !== 'fairy' || progressOf(g.save, g.ws) > 0 || !document.body.classList.contains('touch')) { drawHand(false); return; }
    drawHand(handStep(s, dt, calm, touch));
    if (s.phase === 'done') { g.save.tipHand = true; g.persist(); drawHand(false); }
  };
}
