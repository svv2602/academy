import type { LaneDef } from '../../game/star-lanes';

/** The five lanes of the fairy kingdom: the path to the unicorn, from him to the king of mushrooms, to the fox, to the queen, to the deer. */
export const LANES: readonly LaneDef[] = [
  { id: 'unicorn', points: [[0, 12], [1, 5], [3.5, -5], [4.5, -9]] },
  { id: 'mushking', points: [[1, -14], [-8, -17], [-16, -20]] },
  { id: 'fox', points: [[-3, 12], [-9, 11], [-12, 10.5]] },
  { id: 'queen', points: [[-4, -27], [-6, -35], [-8, -42], [-8, -50]] },
  { id: 'deer', points: [[9, -9], [16, -3], [23, 2], [27, 6]] },
];
