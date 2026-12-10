/**
 * The mushroom king's own look (the review of the residents' looks, 2026-12-10; the customer's word of that day «если это
 * улучшает восприятие ребенком игры - однозначно да, и не только для королевы, но и для других персонажей»): a chestnut
 * cap over a cream body - a mushroom one knows from the wood - and the queen's crown of five points on his cap, smaller
 * than hers; the mushroom in his hand is gone (a skinned mesh of two draw calls; the crown costs one).
 */
import type { Regalia } from '../../game/regalia';

/** The colours of the kit's materials (core/assets `tint`). */
export const KING_TINT = { MushroomKing_Main: '#f5e3c8', MushroomKing_Secondary: '#a8643c', Orc_Main: '#ffe2c4', Eye_White: '#ffffff' };
/** The node of the model he no longer holds. */
export const KING_HIDDEN = 'Mushroom';
/** His crown: no mantle, no hair; on the top of his cap, well above his head bone. */
export const KING_REGALIA: Regalia = { hem: '#ffd24a', crown: 1.3, gem: '#e0508a', crownLift: 0.45 };
