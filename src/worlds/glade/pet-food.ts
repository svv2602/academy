import { WORLD_PLANT, type Plant } from '../../game/build/plants';
import { petSpecies } from '../../game/pets';

/**
 * What a pet of a world eats on «Моя галявина» (the customer's «а - кормим питомцев миров», 2026-12-07): its world's own
 * plant (src/game/build/plants.ts WORLD_PLANT) - the fawn raspberries, the owlet blueberries, and so on. Pure.
 */
export const plantOfPet = (id: string): Plant | null => { const w = petSpecies(id)?.world; return (w && WORLD_PLANT[w]) || null; };
