/**
 * The chip of the picture she carries (PLAY-51, src/worlds/sky/letter.ts): the DOM of the letter besides its card (the
 * shared card of a choice, ./choice-card.ts).
 */

/** px: the chip's top when nothing is over it, and its gap under the cat's bubble (as the signpost's card). */
const CHIP_TOP = 64, CHIP_GAP = 8;
/** The chip under the bubble when the two would meet (as the signpost's card makes room): the bubble keeps its place. */
export function placeChip(chip: HTMLElement): void {
  const bubble = document.getElementById('bubble');
  chip.style.top = `${CHIP_TOP}px`;
  if (!bubble || bubble.classList.contains('hidden')) return;
  const b = bubble.getBoundingClientRect(), c = chip.getBoundingClientRect();
  if (c.left < b.right && b.left < c.right && c.top < b.bottom && b.top < c.bottom) chip.style.top = `${Math.round(b.bottom + CHIP_GAP)}px`;
}

/** The chip of the picture she carries: at the top of the screen, where the signpost's card is (never both at once). */
export function letterChip(): HTMLImageElement {
  const img = document.createElement('img');
  img.id = 'letterChip'; img.alt = ''; img.width = 56; img.height = 56; img.className = 'hidden';
  Object.assign(img.style, {
    position: 'fixed', top: `${CHIP_TOP}px`, left: '50%', transform: 'translateX(-50%)', zIndex: '6', pointerEvents: 'none',
    border: '3px solid #c99a5b', borderRadius: '12px', background: '#fff8ec',
  } satisfies Partial<CSSStyleDeclaration>);
  document.body.append(img);
  return img;
}
