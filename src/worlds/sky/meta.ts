import type { WorldInfo } from '../../game/world';

/**
 * What the game knows of the Sky Islands before she enters them (src/worlds/index.ts): their place on the shelf,
 * their secrets and the kinds of their finds - the hub's arches, its keepsakes and the shelf of the book read them while their own code (./index.ts)
 * is not loaded yet. Data only: nothing here may import three or the world's code.
 */
export const SKY_INFO: WorldInfo = {
  // each resident with the steps of his chain, for the book's crystals of the world (src/worlds/meta.test.ts holds it equal to the characters)
  folk: { lazur: 1, gromykhalo: 1, mertsal: 2, veterok: 2, chirika: 1 },
  id: 'sky', shelf: 4, secrets: ['sky_chest', 'rainbow_slide', 'cloud_shapes', 'dragon_nest'],   // ./secrets.ts SKY_SECRETS
  // ./collect.ts COLLECT: its kinds and how many (src/worlds/meta.test.ts holds them equal)
  collect: { items: [...Array(6).fill({ kind: 'cloudlet' }), ...Array(6).fill({ kind: 'balloon' }), ...Array(6).fill({ kind: 'piece' })],
    picture: { image: 'story/sky/w5_intro_3', cols: 3, rows: 2 } },
};
