/**
 * The pictures of the pieces for the strip of the building (the customer 2026-12-09 11:20: «ок, делаем сразу все пункты по
 * максимуму…», the report's point 2 - the strip shows the pieces themselves, not an emoji): each kind of piece she can put,
 * seen three quarters from above, so that both its top and its face are seen - a window and a plain wall told apart. Frames
 * of our own shapes (./pieces.ts), drawn with the game's material and light by `node tools/build-icons.mjs` into
 * public/build-icons/<kind>.webp (128², a transparent ground); taken again when a shape or a tint changes. The strip of
 * ./mode.ts puts `iconOf(kind)` on a button of a kind in ICON_KINDS.
 */
import { GIFTS } from '../gifts';
import { DOMINO_SHAPES, PEN_SHAPES, PLOT_KINDS, RARE_SHAPES } from './pieces';
import { YARD_SHAPES } from './yard';
import { SEASON_SHAPES } from './season-gifts';
import { RESERVE_SHAPES } from './reserve-gifts';

/** The folder of the pictures, under public/ (the start screen's portraits lie in looks/ the same way). */
export const ICON_DIR = 'build-icons';

/** Every kind with a picture: the plain kinds of the plot, every gift of the worlds (their colours and forms), the rare ones of the board and the yard's. */
export const ICON_KINDS: readonly string[] = [...new Set([...PLOT_KINDS, ...Object.values(GIFTS).flat(), ...RARE_SHAPES, ...PEN_SHAPES, ...YARD_SHAPES, ...SEASON_SHAPES, ...DOMINO_SHAPES, ...RESERVE_SHAPES])];

/** The picture of a kind, relative to the page (as `looks/<look>.webp` is). */
export const iconOf = (kind: string): string => `${ICON_DIR}/${kind}.webp`;
