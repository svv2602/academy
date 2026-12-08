import type { WorldInfo } from '../../game/world';

/**
 * What the game knows of «Моя галявина» before she enters it (WORLD-29): a place of her own, not a world of chains - no
 * shelf, no secrets, no sets of finds - only the three rainbow drops up high (./high.ts). Data only, as every next world's.
 */
export const GLADE_INFO: WorldInfo = { id: 'glade', place: true, collect: { items: Array(3).fill({ kind: 'rainbow' }) } };   // the kinds of ./high.ts GLADE_COLLECT (src/worlds/meta.test.ts holds them equal)
