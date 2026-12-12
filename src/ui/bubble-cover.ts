/**
 * The cat's bubble under a card that lies over it (the book, the parents' section, the living picture): put out of
 * sight, not ended - its line, its timer and its text go on as they would, so a line still said when the last such card
 * closes is back in its bubble, and one that ended meanwhile is not. Lying under them it was half or wholly covered
 * (2026-12-02). Each card covers by its own name: the picture opened from the book, closed, leaves it covered by the book.
 */
const by = new Set<string>();
export function coverBubble(who: string, v: boolean): void {
  if (v) by.add(who); else by.delete(who);
  // a page without the bubble (a unit test of the parents' section builds only its own ids): nothing to cover
  const b = document.getElementById('bubble');
  if (b) b.style.display = by.size ? 'none' : '';
}

/** px the bubble keeps over what it would cover. */
export const BUBBLE_GAP = 4;
interface Box { left: number; right: number; top: number; bottom: number; width: number; height: number }
/** Whether the bubble's box lies over the top of `under`'s (both drawn, across one another, its bottom past their top less BUBBLE_GAP). */
export function bubbleOver(b: Box, under: Box): boolean {
  if (!b.width || !b.height || !under.width || !under.height) return false;
  return Math.min(b.right, under.right) - Math.max(b.left, under.left) > 0 && b.bottom > under.top - BUBBLE_GAP && b.top < under.bottom;
}

/**
 * The bubble kept off what a panel shows at its top (`top()`: the element, null - none now): on a low window a hint of
 * a high rung of the task (two, three lines of the bubble) reached down over the line of the condition (the runner,
 * 2026-12-12: 70 px at 832x384, its bottom at 84, the condition at 80.6) - however long the line, and whatever the
 * font of the machine, it is put out of sight while it would lie over it (`visibility`: still measured as it grows,
 * shrinks and moves), its line said on. Looked at before every frame is drawn (the bubble moves as well as grows: the
 * sizes alone did not see it, the walkthrough of 2026-12-12) and at once on a change of its text or of the window.
 * Returns the stop: the bubble as it was.
 */
export function keepBubbleOff(top: () => Element | null): () => void {
  const b = document.getElementById('bubble');
  if (!b) return () => {};
  let on = true, frame = 0;
  const check = () => {
    if (!on) return;
    const t = top();
    b.style.visibility = t && bubbleOver(b.getBoundingClientRect(), t.getBoundingClientRect()) ? 'hidden' : '';
  };
  const loop = () => { check(); if (on && typeof requestAnimationFrame === 'function') frame = requestAnimationFrame(loop); };
  const text = typeof MutationObserver === 'function' ? new MutationObserver(check) : null;
  text?.observe(b, { attributes: true, attributeFilter: ['class'], childList: true, subtree: true, characterData: true });   // not its style: it writes that
  addEventListener('resize', check);
  loop();
  return () => {
    on = false; text?.disconnect(); removeEventListener('resize', check);
    if (frame && typeof cancelAnimationFrame === 'function') cancelAnimationFrame(frame);
    b.style.visibility = '';
  };
}
