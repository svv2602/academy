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
