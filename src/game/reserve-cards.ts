import type { Save, WorldState } from '../core/save';
import type { NatureCard } from './school';
import { SCHOOL_CARDS } from './school';

/**
 * The cards of nature of «Заповідник» (the customer's «Фотоловушка по дням» of 2026-12-14, through the lead; docs/worlds/
 * world-6.md «Карточки кругозора»): six animals a land, 30 in all. The trail camera gives them (src/worlds/reserve/
 * camera.ts): its pictures laid out and the question answered, the next card of that land not had yet. The book shows
 * them on a page of its shelf (src/ui/book-reserve.ts): given ones in colour, the others as silhouettes.
 *
 * What the reserve and the book share, in the core: the book is open in every world. Each card is a picture and two
 * lines of src/ui/strings.ts (`card_<id>`, `card_<id>_fact`, the facts of docs/worlds/world-6-facts.md). The coast's six are
 * the school of the sea's own (src/game/school.ts SCHOOL_CARDS.sea, the bank of pictures); the other 24 are the world's
 * own files (worlds-data/reserve/story/reserve/card-<id>.webp, in the build story/reserve/ - downloaded with the world,
 * not in the core): their names in the bank are `reserve:card-<id>` (src/core/art.ts).
 *
 * Kept in the reserve's optional field `cards` (src/core/save.ts WorldState): ids in the order given.
 */
export const CARD_WORLD = 'reserve';
/** The lands of the cards, in the camera's order (src/worlds/reserve/camera-rules.ts CAMERA_LANDS). */
export const CARD_LANDS = ['forest', 'steppe', 'shore', 'desert', 'polar'] as const;
export type CardLand = (typeof CARD_LANDS)[number];
/** The badge of a land's row in the book: its first animal of the camera's pictures. */
export const LAND_BADGE: Readonly<Record<CardLand, string>> = { forest: '🦔', steppe: '🐹', shore: '🦀', desert: '🦎', polar: '🐧' };

/** The name in the bank of pictures of a card of the world's own files. */
export const reserveArt = (id: string): string => `reserve:card-${id}`;
const own = (id: string, emoji: string): NatureCard => ({ id, picture: reserveArt(id), emoji });

export const RESERVE_CARDS: Readonly<Record<CardLand, readonly NatureCard[]>> = {
  forest: [own('bear', '🐻'), own('boar', '🐗'), own('vulpes', '🦊'), own('hedgehog', '🦔'), own('squirrel', '🐿️'), own('woodpecker', '🐦')],
  steppe: [own('bustard', '🐦'), own('hare', '🐇'), own('jerboa', '🐭'), own('marmot', '🐹'), own('skylark', '🐦'), own('souslik', '🐹')],
  shore: SCHOOL_CARDS.sea,
  desert: [own('camel', '🐪'), own('fennec', '🦊'), own('meerkat', '🦦'), own('moloch', '🦎'), own('tortoise', '🐢'), own('viper', '🐍')],
  polar: [own('lagopus', '🦊'), own('narwhal', '🐋'), own('polarbear', '🐻'), own('caribou', '🦌'), own('snowyowl', '🦉'), own('walrus', '🦭')],
};
const ALL = new Set(CARD_LANDS.flatMap((l) => RESERVE_CARDS[l].map((c) => c.id)));

/** The cards given, as stored: strings only, each once (an unknown id - a later build's - kept). */
export function cardsOf(ws: Pick<WorldState, 'cards'> | undefined): string[] {
  const r = ws?.cards as unknown;
  return Array.isArray(r) ? [...new Set(r.filter((x): x is string => typeof x === 'string' && x !== ''))] : [];
}
/** The cards of a save this build knows, read without creating the reserve's state. */
export const reserveCardsOf = (save: Pick<Save, 'worlds'>): string[] =>
  cardsOf(save.worlds[CARD_WORLD] as WorldState | undefined).filter((id) => ALL.has(id));

/** Whether the book's page is there: a card given. */
export const reserveCardsShown = (save: Pick<Save, 'worlds'>): boolean => reserveCardsOf(save).length > 0;

/**
 * The pictures of `land` laid out: its next card not had yet, written to `ws` (the reserve's state); null when every
 * card of the land is had (nothing written).
 */
export function giveCard(ws: Pick<WorldState, 'cards'>, land: CardLand): NatureCard | null {
  const had = cardsOf(ws), next = RESERVE_CARDS[land].find((c) => !had.includes(c.id)) ?? null;
  if (next) ws.cards = [...had, next.id];
  return next;
}
