import type { WorldInfo } from '../../game/world';

/**
 * What the game knows of «Заповідник» before she enters it (src/worlds/index.ts): no place on the hub's shelf - she
 * comes in by a wicket of «Моя галявина» (docs/worlds/world-6.md «Вход»), no secrets and no finds in its grey build
 * (step 1). Data only: nothing here may import three or the world's code.
 */
export const RESERVE_INFO: WorldInfo = { id: 'reserve' };
