import type { WorldInfo } from '../../game/world';

/**
 * What the game knows of «Заповідник» before she enters it (src/worlds/index.ts): no place on the hub's shelf - she
 * comes in by a wicket of «Моя галявина» (docs/worlds/world-6.md «Вход»), its secrets (the hub's keepsakes and the book
 * read them), the kinds
 * of its finds (./collect.ts). Data only: nothing here may import three or the world's code.
 */
export const RESERVE_INFO: WorldInfo = {
  id: 'reserve', secrets: ['reserve_chest', 'aurora', 'nest_cam', 'oasis_mirage'],   // ./secrets.ts RESERVE_SECRETS
  // the kinds of the finds of ./collect.ts COLLECT, in its order (src/worlds/meta.test.ts holds them equal)
  collect: { items: [...Array(6).fill({ kind: 'pebble' }), ...Array(6).fill({ kind: 'eggshell' }), ...Array(3).fill({ kind: 'rainbow' }), ...Array(6).fill({ kind: 'piece' })] },
};
