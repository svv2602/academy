/**
 * The picture of a kind of find wherever it is shown (the book's collections, the cauldron): its emoji, gilded for a
 * golden kind (the feather of the Great Tree is a feather like the fairy world's, but golden - one picture a child knows,
 * not a sparkle she cannot read).
 */
import { COLLECT_KINDS, tierOf, type CollectKind } from '../game/collections';
import type { WordId } from '../s2/types';
import { WORD_FIND } from '../s2/pictures';
import { PEBBLE, WORD_COLOUR, WORD_COUNT, WORD_EMOJI } from '../s2/word-pictures';
import './finds.css';

/**
 * The drawn pictures of the kinds that have no emoji (COLLECT_KINDS `svg`): an em high, as an emoji beside them.
 * A spruce cone: its scales in rows, darker at their edges, a short stalk. A jelly sweet: a green dome sugared with
 * white grains, a yellow one peeping from behind it.
 */
const DRAWN: Record<string, string> = {
  cone: '<svg viewBox="0 0 20 28" width="0.72em" height="1em" aria-hidden="true">'
    + '<path d="M10 1 L12 3.5 L8 3.5 Z" fill="#6b4122"/>'
    + '<ellipse cx="10" cy="15" rx="7.5" ry="12" fill="#a8683a"/>'
    + [6, 10, 14, 18, 22].map((y, i) => `<path d="M${3.5 + (i % 2)} ${y} Q10 ${y + 4} ${16.5 - (i % 2)} ${y}" fill="none" stroke="#6b4122" stroke-width="1.4"/>`).join('')
    + '<path d="M10 4 V26" stroke="#6b4122" stroke-width="0.8" opacity="0.5"/></svg>',
  marmalade: '<svg viewBox="0 0 28 24" width="1.15em" height="1em" aria-hidden="true">'
    + '<path d="M13 20 Q13 6 20.5 6 Q28 6 28 20 Z" fill="#ffd84a"/>'
    + '<path d="M1 22 Q1 4 11 4 Q21 4 21 22 Z" fill="#7bd36a"/>'
    + '<path d="M4 20 Q4.5 8 10 7" fill="none" stroke="#c8f2bd" stroke-width="1.6" stroke-linecap="round"/>'
    + [[8, 12], [13, 9], [15, 15], [9, 18], [17, 19]].map(([x, y]) => `<rect x="${x}" y="${y}" width="1.4" height="1.4" fill="#ffffff" opacity="0.9"/>`).join('')
    + '</svg>',
  // the fern flower (PLAY-41, the forest's special find): five pink petals round a golden heart over two green fronds
  fernflower: '<svg viewBox="0 0 28 28" width="1em" height="1em" aria-hidden="true">'
    + '<path d="M14 27 Q4 24 2 15 Q9 19 14 27 Z" fill="#3f9a4a"/><path d="M14 27 Q24 24 26 15 Q19 19 14 27 Z" fill="#3f9a4a"/>'
    + [0, 72, 144, 216, 288].map((a) => `<ellipse cx="14" cy="6.5" rx="3.6" ry="5.5" fill="#ff6fd0" transform="rotate(${a} 14 12)"/>`).join('')
    + '<circle cx="14" cy="12" r="3" fill="#ffe066"/></svg>',
  // amber (the reserve's special find): a honey-coloured lump with flat faces, a light on it, a seed caught inside
  amber: '<svg viewBox="0 0 26 24" width="1.08em" height="1em" aria-hidden="true">'
    + '<path d="M8 2 L19 3 L25 12 L20 21 L8 22 L1 13 Z" fill="#ffab1f"/>'
    + '<path d="M8 2 L19 3 L14 9 Z" fill="#ffd36b"/><path d="M8 22 L20 21 L14 16 Z" fill="#d97a06"/>'
    + '<path d="M6 11 Q6 7 10 5" fill="none" stroke="#fff3c4" stroke-width="1.8" stroke-linecap="round"/>'
    + '<ellipse cx="14.5" cy="13" rx="2" ry="3" fill="#8a4a05" transform="rotate(35 14.5 13)"/></svg>',
  // the apple of the Sweet Land's page (wordbook §1, the one word with no picture in the game): red, a leaf, a stalk
  apple: '<svg viewBox="0 0 24 26" width="0.92em" height="1em" aria-hidden="true">'
    + '<path d="M12 7 Q6 3 3 8 Q0 14 4 20 Q7 25 12 23 Q17 25 20 20 Q24 14 21 8 Q18 3 12 7 Z" fill="#e8413a"/>'
    + '<path d="M6 10 Q5 13 6 16" fill="none" stroke="#ff9a8f" stroke-width="1.6" stroke-linecap="round"/>'
    + '<path d="M12 7 Q12 3 14 1" fill="none" stroke="#6b4122" stroke-width="1.6" stroke-linecap="round"/>'
    + '<path d="M13 4 Q17 0 21 3 Q17 6 13 4 Z" fill="#5cbf4a"/></svg>',
};

/**
 * The markup of the picture of `kind`, framed by its tier (PLAY-41): a rare one with a silvery-blue ring, a special one
 * with a golden ring and a glow - wherever a find is shown (the book, the cauldron, a trade, the board, the shop). The ring
 * is a shadow: it takes no room, so no row grows; it does not move (a walkthrough waits for the animations to end).
 * `framed` false: the picture alone (a word of the English book is a word, not a find to trade).
 */
export function findIcon(kind: CollectKind, framed = true): string {
  const k = COLLECT_KINDS[kind] as { icon: string; svg?: string; gold?: boolean }, tier = framed ? tierOf(kind) : 'common';
  return `<span class="find-ic${k.gold ? ' gold' : ''}${tier === 'common' ? '' : ` t-${tier}`}"${framed ? ` data-tier="${tier}"` : ''}>${k.svg ? DRAWN[k.svg] ?? '' : k.icon}</span>`;
}

/** The markup of the picture of the word `id` of the book. */
export function wordIcon(id: WordId): string {
  const find = (WORD_FIND as Partial<Record<WordId, CollectKind>>)[id];
  if (find) return `<span class="word-ic">${findIcon(find, false)}</span>`;     // a special find (PLAY-41): its own picture, a word unframed
  if (id === 'apple') return `<span class="word-ic">${DRAWN.apple}</span>`;
  const colour = WORD_COLOUR[id];
  if (colour) return `<span class="word-ic patch" style="--c:${colour}"></span>`;
  const n = WORD_COUNT[id];
  if (n) return `<span class="word-ic many" data-n="${n}">${(n <= 3 ? PEBBLE : DRAWN.cone.replace('0.72em', '0.36em').replace('height="1em"', 'height="0.5em"')).repeat(n)}</span>`;
  return `<span class="word-ic">${WORD_EMOJI[id] ?? '❔'}</span>`;
}
