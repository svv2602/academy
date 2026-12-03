/**
 * The card of Chirika's envelope and the chip of the picture she carries (PLAY-51, src/worlds/sky/letter.ts) - the DOM of
 * the letter, here because a world's file starts no handler of its own (src/game/scope.test.ts).
 *
 * The card is drawn as the cards of a choice (the dare's place, ./trade.css): who asks, one button with the picture of the
 * island and «Віднесу!», and ✕. TODO PLAY-46: once src/ui/choice-card.ts is in dev, this is its `chooseOne` (the lead's
 * word of 2026-12-03: through the shared card and its `cardsBusy` - not over a trade, not with the cat's card of goals).
 */
import { t } from './strings';
import './trade.css';

/** Shows the card of the envelope for `island` (its picture `url`): resolves 0 - she takes it, -1 - ✕. */
export function letterCard(who: string, island: string, url: string): Promise<number> {
  let root = document.getElementById('trade');
  if (!root) { root = document.createElement('div'); root.id = 'trade'; document.body.appendChild(root); }
  const place = root;
  place.className = ''; place.innerHTML = '';
  const box = document.createElement('div'), row = document.createElement('div'), face = document.createElement('div');
  box.className = 'tr-card tr-choice letter-card'; box.id = 'letterCard';
  row.className = 'tr-row'; face.className = 'tr-who'; face.textContent = who;
  box.append(face, row);
  place.appendChild(box);
  return new Promise((done) => {
    const end = (i: number) => { place.className = 'hidden'; place.innerHTML = ''; done(i); };
    const take = document.createElement('button');
    take.className = 'big tr-play'; take.id = 'letterTake'; take.dataset.island = island;
    const img = document.createElement('img');
    img.src = url; img.alt = ''; img.width = 72; img.height = 72; img.style.verticalAlign = 'middle';
    take.append(img, ` ${t('sky_letter_take')}`);
    take.addEventListener('click', () => end(0));
    const x = document.createElement('button');
    x.className = 'big tr-bye'; x.id = 'letterClose'; x.textContent = '✕'; x.setAttribute('aria-label', t('close'));
    x.addEventListener('click', () => end(-1));
    row.append(take, x);
  });
}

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
